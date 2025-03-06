const CONFIG = require('../config');
const stripe = require("stripe")(CONFIG.STRIPE_SECRET_KEY);

const userModel = require("../models/user.model");
const stripeSubscriptionModel = require("../models/subscription.model");
const stripeCustomerModel = require("../models/customer.model");
const stripeInvoiceModel = require("../models/invoice.model");
const stripePaymentMethodModel = require("../models/paymentMethod.model");

const packages = require("../config/packages.json");

const handleStripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      CONFIG.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).json({ received: false });
  }

  const relevantEvents = new Set([
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.paid",
    "invoice.payment_failed",
    "invoice.upcoming",
    "invoice.marked_uncollectible",
    "invoice.payment_action_required",
    "payment_method.attached",
    "payment_method.detached",
    "checkout.session.completed",
  ]);

  if (relevantEvents.has(event.type)) {
    try {
      switch (event.type) {
        case "customer.subscription.created":
        case "customer.subscription.updated":
        case "customer.subscription.deleted":
          await manageSubscriptionRecord(event.data.object);
          break;
        case "invoice.paid":
        case "invoice.payment_succeeded":
        case "invoice.payment_failed":
        case "invoice.upcoming":
        case "invoice.marked_uncollectible":
        case "invoice.payment_action_required":
          await manageInvoiceRecord(event.data.object);
          break;
        case "payment_method.attached":
          await attachCustomerPaymentMethod(event.data.object);
          break;
        case "payment_method.detached":
          await detachCustomerPaymentMethod(event.data.object);
          break;
        case "checkout.session.completed":
          await handleCheckoutSessionCompleted(event.data.object);
          break;
        default:
          break;
      }
    } catch (err) {
      console.error(err);
      return res.status(200).json({
        error: "Webhook handler failed. View function logs in Firebase.",
      });
    }
  }

  return res.status(200).json({ received: true });
};

const attachCustomerPaymentMethod = async (paymentMethod) => {
  try {
    const customerId = paymentMethod.customer;

    const stripeCustomer = await stripeCustomerModel.findOne({ customerId });
    if (!stripeCustomer) {
      console.error("Stripe customer not found in the database.");
      return false;
    }

    const user = await userModel.findById(stripeCustomer.userId);
    if (!user) {
      console.error("User not found in the database.");
      return false;
    }

    await stripePaymentMethodModel.updateMany(
      { customerId },
      { $set: { current: false } }
    );

    // Critical Fix: Check paymentMethodId AND customerId
    let paymentMethodExist = await stripePaymentMethodModel.findOne({
      paymentMethodId: paymentMethod.id,
      customerId: customerId,
    });

    if (!paymentMethodExist) {
      paymentMethodExist = await stripePaymentMethodModel.create({
        paymentMethodId: paymentMethod.id,
        paymentMethodData: paymentMethod,
        current: true,
        customerId: customerId,
        userId: user._id,
      });
    } else {
      await stripePaymentMethodModel.updateOne(
        { paymentMethodId: paymentMethod.id, customerId: customerId }, // Ensure correct customer
        { $set: { current: true } }
      );
    }

    await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: paymentMethod.id },
    });

    await stripeCustomerModel.updateOne(
      { customerId },
      { $set: { defaultPaymentMethodId: paymentMethod.id } }
    );

    console.log("Payment method stored and set as default for customer:", customerId);
    return true;
  } catch (error) {
    console.error("Error storing and updating payment method:", error);
    return false;
  }
};




const detachCustomerPaymentMethod = async (paymentMethod) => {
  try {
    // Step 1: Extract customer ID from payment method
    const customerId = paymentMethod.customer;

    // Step 2: Find payment method in database
    const existingPaymentMethod = await stripePaymentMethodModel.findOne({
      paymentMethodId: paymentMethod.id,
      customerId: customerId,
    });
    if (!existingPaymentMethod) {
      console.error("Payment method not found in database");
      return false;
    }

    // NEW CRUCIAL STEP: Detach payment method from Stripe customer
    await stripe.paymentMethods.detach(paymentMethod.id);

    // Step 3: Delete from database (with customerId for safety)
    await stripePaymentMethodModel.deleteOne({
      paymentMethodId: paymentMethod.id,
      customerId: customerId // Added for safety
    });

    // Step 4: Retrieve updated payment methods from Stripe
    const paymentMethods = await stripe.paymentMethods.list({
      customer: customerId,
      type: "card",
    });

    // Step 5: Determine new default
    let newDefaultPaymentMethod = null;
    if (paymentMethods.data.length > 0) {
      // Optional: Sort by most recent or preferred order
      newDefaultPaymentMethod = paymentMethods.data[0].id;
    }

    // Step 6: Update Stripe customer
    await stripe.customers.update(customerId, {
      invoice_settings: {
        default_payment_method: newDefaultPaymentMethod
      }
    });

    // Step 7: Update local customer record
    const updateOperation = newDefaultPaymentMethod
      ? { $set: { defaultPaymentMethodId: newDefaultPaymentMethod } }
      : { $unset: { defaultPaymentMethodId: "" } };

    await stripeCustomerModel.updateOne(
      { customerId },
      updateOperation
    );

    console.log("Payment method removed successfully for:", customerId);
    return true;
  } catch (error) {
    console.error("Error removing payment method:", error);
    return false;
  }
};



const manageInvoiceRecord = async (invoice) => {
  try {
    // Step 1: Validate the input invoice
    if (!invoice?.customer) {
      console.error("Invalid invoice data.");
      return false;
    }

    const customerId = invoice.customer;
    const invoiceId = invoice.id;

    // Step 2: Try to update existing invoice
    const updateResult = await stripeInvoiceModel.updateOne(
      { customerId, "invoices.id": invoiceId },
      { $set: { "invoices.$": invoice } }
    );

    // Step 3: Handle missing invoice cases
    if (updateResult.matchedCount === 0) {
      // Invoice not found - try to push or create document
      try {
        const pushResult = await stripeInvoiceModel.updateOne(
          { customerId },
          { $push: { invoices: invoice } },
          { upsert: true }
        );

        console.log(pushResult.upsertedId
          ? `Created new invoice record for customer ${customerId}`
          : `Appended new invoice for customer ${customerId}`);
      } catch (pushError) {
        if (pushError.code === 11000) { // Duplicate key error
          // Retry the update operation if invoice was added by another process
          await stripeInvoiceModel.updateOne(
            { customerId, "invoices.id": invoiceId },
            { $set: { "invoices.$": invoice } }
          );
          console.log(`Updated invoice ${invoiceId} after retry`);
        } else {
          throw pushError;
        }
      }
    } else {
      console.log(`Updated invoice ${invoiceId} for customer ${customerId}`);
    }

    console.log("Invoice record managed successfully for customer:", customerId);
    return true;
  } catch (error) {
    console.error("Error managing invoice record:", error);
    return false;
  }
};

const manageSubscriptionRecord = async (subscription) => {
  if (subscription) {
    const customerId = subscription.customer;

  }

  return true;
};

const handleCheckoutSessionCompleted = async (checkoutSession) => {
  try {
    // Extract relevant data from the checkoutSession object and save it to your database
    const customerId = checkoutSession.customer;
    // Add your logic here to store relevant data in your database
    const subscription = checkoutSession.subscription;

    console.log("Checkout session completed:", checkoutSession.id);
    return true;
  } catch (error) {
    console.error("Error handling checkout session completion:", error);
    return false;
  }
};

module.exports = {
  handleStripeWebhook
};
