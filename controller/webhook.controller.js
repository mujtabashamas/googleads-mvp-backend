const CONFIG = require('../config');
const stripe = require("stripe")(CONFIG.STRIPE_SECRET_KEY);

const userModel = require("../models/user.model");
const stripeSubscriptionModel = require("../models/stripe/subscription.model");
const stripeCustomerModel = require("../models/stripe/customer.model");
const stripeInvoiceModel = require("../models/stripe/invoice.model");
const stripePaymentMethodModel = require("../models/stripe/paymentMethod.model");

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
    "product.created",
    "product.updated",
    "product.deleted",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.paid",
    "invoice.payment_failed",
    "invoice.upcoming",
    "invoice.marked_uncollectible",
    "invoice.payment_action_required",
    "payment_intent.processing",
    "payment_intent.succeeded",
    "payment_intent.canceled",
    "payment_intent.payment_failed",
    "payment_method.attached",
    "payment_method.detached",
    "checkout.session.completed",
  ]);
  

  if (relevantEvents.has(event.type)) {
    try {
      switch (event.type) {
        // case 'product.created':
        // case 'product.updated':
        //   await createProductRecord(event.data.object);
        //   break;
        // case 'product.deleted':
        //   await deleteProductOrPrice(event.data.object);
        //   break;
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

const manageSubscriptionRecord = async (subscription) => {
  if (subscription) {
    const customerId = subscription.customer;

    let stripeCustomer = await stripeCustomerModel.findOne({ customerId });
    if (!stripeCustomer) {
      return false;
    }

    let stripeSubscription = await stripeSubscriptionModel.findOne({
      subscriptionId: subscription.id,
    });

    console.log("subscription : ",subscription);
    

    if (subscription.status === "active") {
      const stripeSubscription = await stripeSubscriptionModel.findOneAndUpdate(
        { subscriptionId: subscription.id },
        {
          $set: {
            subscriptionData: subscription,
            status: subscription.status,
          }
        },
        { upsert: true, new: true }
      );
    
    } else {
      stripeSubscription = new stripeSubscriptionModel({
        subscriptionId: subscription.id,
        subscriptionData: subscription,
        status: subscription.status,
        customerId,
        stripeCustomerId: stripeCustomer._id,
        userId: stripeCustomer.userId,
      });
      stripeSubscription = await stripeSubscription.save();
    }

    if (subscription.status === "active") {
      let user = await userModel.findById(stripeCustomer.userId);
      if (user) {
        let priceId = subscription.plan.id;
        let package = packages.find(plan => plan.price_id === priceId);
        let stripeSubscription = await stripeSubscriptionModel.findOne({
          subscriptionId: subscription.id,
        });
      
        await userModel.findByIdAndUpdate(user.id, {
          $set: {
            isSubscribed: true,
            subscriptionId: stripeSubscription._id,
            package: package ? package : null,
            customerId: stripeCustomer._id,
          }
        });

        if (!user.isSubscribed) {
          // let template = accountSubscriptionTemplate("Account Subscribed");
          // await sendMail(user.email, "Account Subscribed", template);
        }
      }
    }

    if (subscription.status === "canceled" || subscription.status === "unpaid") {
      let user = await userModel.findById(stripeCustomer.userId);
      if (user) {
        if (user.isSubscribed) {
          // let template = accountUnsubscriptionTemplate("Account Unsubscribed");
          // await sendMail(user.email, "Account Unsubscribed", template);
        }

        await userModel.findByIdAndUpdate(user._id, {
          $set: {
            isSubscribed: false,
            subscriptionId: null,
            package: null
          }
        });
      }
    }
  }

  return true;
};

const attachCustomerPaymentMethod = async (paymentMethod) => {
  try {
    const customerId = paymentMethod.customer;

    let stripeCustomer = await stripeCustomerModel.findOne({ customerId });
    if (!stripeCustomer) {
      return false;
    }

    let user = await userModel.findById(stripeCustomer.userId);
    if (!user) {
      return false;
    }

    paymentMethod.name = user.firstName + " " + user.lastName;

    await stripePaymentMethodModel.updateMany({ userId: user._id }, { current: false });
    let stripePaymentMethod = await stripePaymentMethodModel.findOne({
      paymentMethodId: paymentMethod.id,
    });
    if (!stripePaymentMethod) {
      stripePaymentMethod = new stripePaymentMethodModel({
        paymentMethodId: paymentMethod.id,
        paymentMethodData: paymentMethod,
        current: true,
        customerId,
        stripeCustomerId: stripeCustomer._id,
        userId: stripeCustomer.userId,
      });
      stripePaymentMethod = await stripePaymentMethod.save();
    } else {
      stripePaymentMethod = await stripePaymentMethodModel.findByIdAndUpdate(
        stripePaymentMethod._id,
        {
          $set: {
            paymentMethodData: paymentMethod,
            current: true,
          }
        }
      );
    }

    let updatedCustomer = await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: paymentMethod.id },
    });

    stripeCustomer = await stripeCustomerModel.findByIdAndUpdate(
      stripeCustomer._id,
      {
        $set: {
          customerData: updatedCustomer,
          defaultPaymentMethod: paymentMethod.id,
        }
      }
    );

    await userModel.findByIdAndUpdate(stripeCustomer.userId, {
      $set: { isPaymentMethodAdded: true }
    });

    console.log("Payment method stored successfully for customer:", customerId);
    return true;
  } catch (error) {
    console.error("Error storing payment method:", error);
    return false;
  }
};

const detachCustomerPaymentMethod = async (paymentMethod) => {
  try {
    const customerId = paymentMethod.customer;
    if (customerId) {
      let stripeCustomer = await stripeCustomerModel.findOne({ customerId });
      if (!stripeCustomer) {
        return false;
      }

      await stripePaymentMethodModel.findOneAndDelete({
        paymentMethodId: paymentMethod.id,
      });

      let updatedCustomer = await stripe.customers.retrieve(customerId);

      if (
        updatedCustomer.invoice_settings.default_payment_method ===
        paymentMethod.id
      ) {
        const remainingPaymentMethods = await stripe.paymentMethods.list({
          customer: customerId,
        });

        let newDefaultPaymentMethod = null;
        if (remainingPaymentMethods.data.length > 0) {
          newDefaultPaymentMethod = remainingPaymentMethods.data[0].id;
          updatedCustomer = await stripe.customers.update(customerId, {
            invoice_settings: {
              default_payment_method: newDefaultPaymentMethod,
            },
          });

          stripeCustomer = await stripeCustomerModel.findByIdAndUpdate(
            stripeCustomer._id,
            {
              $set: {
                customerData: updatedCustomer,
                defaultPaymentMethod: paymentMethod.id,
              }
            }
          );
        }
      }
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
  if (invoice) {
    const customerId = invoice.customer;

    let stripeCustomer = await stripeCustomerModel.findOne({ customerId });
    if (!stripeCustomer) {
      return false;
    }

    let stripeInvoice = await stripeInvoiceModel.findOne({
      invoiceId: invoice.id,
    });
    if (!stripeInvoice) {
      stripeInvoice = new stripeInvoiceModel({
        invoiceId: invoice.id,
        invoiceData: invoice,
        customerId,
        stripeCustomerId: stripeCustomer._id,
        userId: stripeCustomer.userId,
      });
      stripeInvoice = await stripeInvoice.save();
    } else {
      stripeInvoice = await stripeInvoiceModel.findByIdAndUpdate(
        stripeInvoice._id,
        {
          $set: { invoiceData: invoice },
        }
      );
    }
  }

  return true;
};

const handleCheckoutSessionCompleted = async (checkoutSession) => {
  try {
    // Extract relevant data from the checkoutSession object and save it to your database
    const customerId = checkoutSession.customer;
    // Add your logic here to store relevant data in your database
    const subscription = checkoutSession.subscription;

    return true;
  } catch (error) {
    console.error("Error handling checkout session completion:", error);
    return false;
  }
};
module.exports = {
  handleStripeWebhook,
};
