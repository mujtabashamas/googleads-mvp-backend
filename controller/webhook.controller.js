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

  }

  return true;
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
