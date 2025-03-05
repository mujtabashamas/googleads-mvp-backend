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

    // 1: Find Stripe customer from the model
    const stripeCustomer = await stripeCustomerModel.findOne({ customerId });
    if (!stripeCustomer) {
      console.error("Stripe customer not found in the database.");
      return false;
    }

    // 2: Find user from the user model
    const user = await userModel.findById(stripeCustomer.userId);
    if (!user) {
      console.error("User not found in the database.");
      return false;
    }

    // 3: Update stripe payment model with updateMany query, setting `current` to false for the default customer
    await stripePaymentMethodModel.updateMany(
      { customerId: stripeCustomer.customerId },
      { $set: { current: true } }
    );

    // 4: Check if stripe payment method already exists
    let paymentMethodExist = await stripePaymentMethodModel.findOne({
      paymentMethodId: paymentMethod.id,
    });

    if (!paymentMethodExist) {
      // If it doesn't exist, create a new payment method record
      paymentMethodExist = await stripePaymentMethodModel.create({
        paymentMethodId: paymentMethod.id,
        paymentMethodData: paymentMethod,
        current: false, // Mark as the default
        customerId: stripeCustomer.customerId,
        userId: user._id,
      });
    } else {
      // If it exists, update the existing record
      await stripePaymentMethodModel.updateOne(
        { paymentMethodId: paymentMethod.id },
        { $set: { current: true } }
      );
    }

    // 5: Using Stripe library, update the default payment method
    await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: paymentMethod.id },
    });

    // 6: In the Stripe model, update the default payment method ID for the customer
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
    const customerId = paymentMethod.customer;

    // 1: Find customer in Stripe payment method model
    const existingPaymentMethod = await stripePaymentMethodModel.findOne({
      paymentMethodId: paymentMethod.id,
      customerId: customerId,
    });

    if (!existingPaymentMethod) {
      console.error("Payment method not found in the database.");
      return false;
    }

    // 2: Delete the payment method record from the payment method model
    await stripePaymentMethodModel.deleteOne({
      paymentMethodId: paymentMethod.id,
    });

    // 3: Retrieve updated payment methods from Stripe (get the list of payment methods)
    const paymentMethods = await stripe.paymentMethods.list({
      customer: customerId,
      type: "card", // Can be adjusted based on the payment method type
    });

    let newDefaultPaymentMethod = null;



    // 4: Update Stripe customer with the new default payment method
    await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: newDefaultPaymentMethod },
    });

    // Also update in the database
    await stripeCustomerModel.updateOne(
      { customerId },
      { $set: { defaultPaymentMethodId: newDefaultPaymentMethod } }
    );
  } 
  else {
  // If no payment methods are left, remove the default payment method in Stripe
  await stripe.customers.update(customerId, {
    invoice_settings: { default_payment_method: null },
  });

  // Update in the database as well
  await stripeCustomerModel.updateOne(
    { customerId },
    { $unset: { defaultPaymentMethodId: "" } } // Removes the field
  );
}

console.log(
  "Payment method removed successfully for customer:",
  customerId
);
return true;
} catch (error) {
  console.error("Error removing payment method:", error);
  return false;
}
};



const manageInvoiceRecord = async (invoice) => {
  try {
    if (!invoice || !invoice.customer) {
      console.error("Invalid invoice data.");
      return false;
    }

    const customerId = invoice.customer;

    // 1: Find existing invoice record linked to the customer in stripeInvoiceModel
    let existingInvoice = await stripeInvoiceModel.findOne({ customerId });

    if (!existingInvoice) {
      // If no invoice record exists, create a new one
      existingInvoice = await stripeInvoiceModel.create({
        customerId: customerId,
        invoiceId: invoiceId,
        stripeCustomerId
      });
    } else {
      // If an invoice record exists, update it by appending the new invoice
      await stripeInvoiceModel.updateOne(
        { customerId },
        { stripeCustomerId },
        { invoice: id }
      );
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
