const userModel = require('../models/user.model');

const CONFIG = require('../config');
const packages = require('../config/packages.json');
const stripe = require('stripe')(CONFIG.STRIPE_SECRET_KEY);
const stripeSubscriptionModel = require("../models/stripe/subscription.model");
const stripeCustomerModel = require("../models/stripe/customer.model");
const stripeInvoiceModel = require("../models/stripe/invoice.model");
const stripePaymentMethodModel = require("../models/stripe/paymentMethod.model");

const getUserSubscriptions = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id);

    let stripeSubscriptions = await stripeSubscriptionModel
      .find({ 
        userId: user._id,
        status: { $ne: 'incomplete' } // Filter out incomplete subscriptions
      })
      .sort({ createdAt: -1 });

    stripeSubscriptions = stripeSubscriptions.map((stripeSubscription) => {
      const subscriptionData = stripeSubscription.subscriptionData;
      return {
        _id: stripeSubscription._id,
        subscriptionId: stripeSubscription.subscriptionId,
        status: stripeSubscription.status,
        plan: {
          id: subscriptionData.items.data[0].price.id,
          name: subscriptionData.items.data[0].price.nickname || 'Default Plan',
          amount: subscriptionData.items.data[0].price.unit_amount / 100,
          currency: subscriptionData.items.data[0].price.currency,
          interval: subscriptionData.items.data[0].price.recurring.interval
        },
        currentPeriod: {
          start: new Date(subscriptionData.current_period_start * 1000),
          end: new Date(subscriptionData.current_period_end * 1000)
        },
        cancelAtPeriodEnd: subscriptionData.cancel_at_period_end,
        canceledAt: subscriptionData.canceled_at ? new Date(subscriptionData.canceled_at * 1000) : null,
        createdAt: stripeSubscription.createdAt,
        updatedAt: stripeSubscription.updatedAt
      }
    });

    return res.status(200).json({
      message: 'Subscriptions retrieved successfully',
      data: stripeSubscriptions,
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Failed to retrieve subscriptions',
      data: null,
      error: error.message
    });
  }
};

const createCheckoutSession = async (req, res) => {
  const { priceId } = req.body;

  try {
    const user = await userModel.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        data: null,
        message: "User not found",
        error: "User not found"
      });
    }

    if (user.isSubscribed) {
      return res.status(400).json({
        data: null,
        message: "User already subscribed",
        error: "User already subscribed"
      });
    }

    let stripeCustomer = await stripeCustomerModel.findOne({ userId: user._id });
    // chek if no stripe customer then create
    if (!stripeCustomer) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.firstName + " " + user.lastName,
        address: user.address,
        phone: user.phone,
      });
      stripeCustomer = await stripeCustomerModel.create({
        customerId: customer.id,
        customerData: customer,
        email: user.email,
        userId: user.id
      });

      user.stripeCustomerId = stripeCustomer.id;
      await user.save();
    }

    console.log(user);

    // Create Stripe Checkout session for subscription
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "subscription",
      customer: stripeCustomer.customerId,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${CONFIG.APP_URL}/success`,
      cancel_url: `${CONFIG.APP_URL}/cancel`,
      metadata: {
        userId: user._id.toString(),
        planId: priceId.toString(),
      },
    });

    return res.status(200).json({
      data: { checkoutUrl: session.url },
      message: "Checkout session created successfully",
      error: null
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      data: null,
      message: "Failed to create checkout session",
      error: error.message
    });
  }
};

const updateSubscription = async (req, res) => {
  const { priceId } = req.body;

  try {
    const user = await userModel.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        data: null,
        message: "User not found",
        error: "User not found"
      });
    }

    // const newPlan = await Plan.findById(planId);
    // if (!newPlan) {
    //     return res.status(404).send({ error: "Plan not found" });
    // }

    const currentSubscription = await stripeSubscriptionModel.findOne({
      userId: user._id,
      status: "active"
    });
    if (!currentSubscription) {
      return res.status(404).json({
        data: null,
        message: "No active subscription found",
        error: "No active subscription found"
      });
    }

    console.log("currentSubscription : ",currentSubscription);
    
    // Fetch Stripe subscription
    const stripeSubscription = await stripe.subscriptions.retrieve(
      currentSubscription.subscriptionId
    );

    if (!stripeSubscription) {
      return res
        .status(404)
        .json({
          data: null,
          message: "Subscription not found on Stripe",
          error: "Subscription not found on Stripe"
        });
    }
    console.log("stripeSubscription : ",stripeSubscription);

    // Update subscription in Stripe
    const updatedSubscription = await stripe.subscriptions.update(
      currentSubscription.subscriptionId,
      {
        items: [
          {
            id: stripeSubscription.items.data[0].id,
            price: priceId,
          },
        ],
        proration_behavior: "create_prorations", // Handles price difference
      }
    );

    return res.status(200).json({
      data: { status: updatedSubscription.status },
      message: "Subscription updated successfully",
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to update subscription",
      error: error.message
    });
  }
};

const cancelSubscription = async (req, res) => {
  try {

    const user = await userModel.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        data: null,
        message: "User not found",
        error: "User not found"
      });
    }

    const currentSubscription = await stripeSubscriptionModel.findOne({
      userId: user._id,
      status: "active"
    });
    if (!currentSubscription) {
      return res.status(404).json({
        data: null,
        message: "No active subscription found",
        error: "No active subscription found"
      });
    }

    const subscription = await stripe.subscriptions.retrieve(currentSubscription.subscriptionId);
    if (!subscription) {
      return res.status(404).json({
        data: null,
        message: "Subscription not found",
        error: "Subscription not found"
      });
    }

    const deleted = await stripe.subscriptions.cancel(
      subscription.id
    );
    if (!deleted) {
      return res
        .status(422)
        .json({ message: "Subscription not deleted", result: false });
    }

    await stripeSubscriptionModel.findByIdAndUpdate(currentSubscription._id, {
      $set: {
        subscriptionData: deleted,
        status: deleted.status,
      }
    });

    await userModel.findByIdAndUpdate(user._id, {
      $set: {
        isSubscribed: false,
        stripeSubscriptionId: null,
        package: null,
      }
    });

    return res.status(200).json({
      data: true,
      message: "Subscription cancellation scheduled at period end",
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to cancel subscription",
      error: error.message
    });
  }
};

const getUserInvoices = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id);
    if (!user || !user.customerId) {
      return res.status(200).json({
        data: [],
        message: "User or Stripe customer not found",
        error: null
      });
    }

    let stripeInvoices = await stripeInvoiceModel.find({ userId: user._id }).sort({ createdAt: -1 });
    stripeInvoices = stripeInvoices.map((stripeInvoice) => {
      return {
        _id: stripeInvoice._id,
        invoiceId: stripeInvoice.invoiceId,
        amountDue: stripeInvoice.invoiceData.amount_due,
        amountPaid: stripeInvoice.invoiceData.amount_paid,
        amountRemaining: stripeInvoice.invoiceData.amount_remaining,
        currency: stripeInvoice.invoiceData.currency,
        status: stripeInvoice.invoiceData.status,
        url: stripeInvoice.invoiceData.hosted_invoice_url,
        pdf: stripeInvoice.invoiceData.invoice_pdf,
        createdAt: stripeInvoice.createdAt
      }
    });

    return res.status(200).json({
      data: stripeInvoices,
      message: "Invoices retrieved successfully",
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to retrieve invoices",
      error: error.message
    });
  }
};

const addPaymentMethod = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id);
    if (!user || !user.customerId) {
      return res.status(404).json({
        data: null,
        message: "User or Stripe customer not found",
        error: "User or Stripe customer not found"
      });
    }

    let customer = await stripeCustomerModel.findById(user.customerId);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found', result: false })
    }

    const setupIntent = await stripe.setupIntents.create({
      customer: customer.customerId,
      payment_method_types: ["card"]
    });

    return res.status(200).json({
      data: { 
        secret: setupIntent.client_secret,
       },
      message: "Payment method added successfully",
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to add payment method",
      error: error.message
    });
  }
};

const getPaymentMethods = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id);
    if (!user || !user.customerId) {
      return res.status(200).json({
        data: [],
        message: "User or Stripe customer not found",
        error: null
      });
    }

    let stripePaymentMethods = await stripePaymentMethodModel.find({ userId: user._id }).sort({ createdAt: -1 });

    stripePaymentMethods = stripePaymentMethods.map((stripePaymentMethod) => {
      return {
        _id: stripePaymentMethod._id,
        paymentMethodId: stripePaymentMethod.paymentMethodId,
        name: stripePaymentMethod.paymentMethodData.name,
        brand: stripePaymentMethod.paymentMethodData.card.brand,
        last4: stripePaymentMethod.paymentMethodData.card.last4,
        expMonth: stripePaymentMethod.paymentMethodData.card.exp_month,
        expYear: stripePaymentMethod.paymentMethodData.card.exp_year,
        current: stripePaymentMethod.current
      }
    });

    return res.status(200).json({
      data: stripePaymentMethods,
      message: "Payment methods retrieved successfully",
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to retrieve payment methods",
      error: error.message
    });
  }
};

const updatePaymentMethod = async (req, res) => {
  const { id } = req.body;

  try {
    let user = await userModel.findById(req.user._id);
    if (!user || !user.customerId) {
      return res.status(404).json({
        data: null,
        message: "User or Stripe customer not found",
        error: "User or Stripe customer not found"
      });
    }

    let stripeCustomer = await stripeCustomerModel.findById(user.customerId);
    if (!stripeCustomer) {
      return res.status(404).json({ message: 'Customer not found', result: false })
    }

    let stripePaymentMethod = await stripePaymentMethodModel.findById(id);
    if (!stripePaymentMethod) {
      return res.status(404).json({ message: 'Payment method not found', result: false })
    }

    const customer = await stripe.customers.update(
      stripeCustomer.customerId,
      { invoice_settings: { default_payment_method: stripePaymentMethod.paymentMethodId } }
    );

    stripeCustomer = await stripeCustomerModel.findByIdAndUpdate(stripeCustomer._id, {
      customerData: customer,
      defaultPaymentMethod: stripePaymentMethod.paymentMethodId
    });

    await stripePaymentMethodModel.updateMany({ userId: user._id }, { current: false });
    await stripePaymentMethodModel.findByIdAndUpdate(id, { $set: { current: true } });

    return res.status(200).json({
      data: true,
      message: "Payment method updated successfully",
      error: null
    });

  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to update payment method",
      error: error.message
    });
  }
}

const removePaymentMethod = async (req, res) => {
  const { id } = req.params;

  try {
    const user = await userModel.findById(req.user._id);
    if (!user || !user.customerId) {
      return res.status(404).json({
        data: null,
        message: "User or Stripe customer not found",
        error: "User or Stripe customer not found"
      });
    }

    let stripeCustomer = await stripeCustomerModel.findById(user.customerId);
    if (!stripeCustomer) {
      return res.status(404).json({ message: 'Customer not found', result: false })
    }

    let stripePaymentMethod = await stripePaymentMethodModel.findById(id);
    if (!stripePaymentMethod) {
      return res.status(404).json({ message: 'Payment method not found', result: false })
    }

    if (stripeCustomer.defaultPaymentMethod === stripePaymentMethod.paymentMethodId) {
      return res.status(422).json({ message: 'Cannot delete default payment method', result: false })
    }

    let stripePaymentMethods = await stripePaymentMethodModel.find({ userId: user._id });
    if (stripePaymentMethods.length === 1) {
      return res.status(422).json({ message: 'Cannot delete only payment method', result: false })
    }

    const deleted = await stripe.paymentMethods.detach(stripePaymentMethod.paymentMethodId);
    if (deleted) {
      await stripePaymentMethodModel.findByIdAndDelete(id);
    }

    return res.status(200).json({
      data: true,
      message: "Payment method removed successfully",
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to remove payment method",
      error: error.message
    });
  }
}

const getCustomerDetails = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id);
    if (!user) {
      return res.status(200).json({
        data: null,
        message: "User not found",
        error: "User not found"
      });
    }

    let customer = null;
    let stripeCustomer = null;
    if (!user.customerId) {
      customer = await stripe.customers.create({
        email: user.email,
        name: user.firstName + " " + user.lastName,
        address: user.address,
        phone: user.phone,
      });

      stripeCustomer = await stripeCustomerModel.create({
        customerId: customer.id,
        customerData: customer,
        email: user.email,
        userId: user.id
      });

      user.stripeCustomerId = stripeCustomer._id;
      await user.save();
    } else {
      stripeCustomer = await stripeCustomerModel.findById(user.customerId);
    }

    // Get active subscription to determine next payment date
    const activeSubscription = await stripeSubscriptionModel.findOne({
      userId: user._id,
      status: "active",
     
    }) .sort({ createdAt: -1 });

    let nextPaymentDate = null;
    let remainingDays = null;

    if (  
    activeSubscription &&
    activeSubscription.subscriptionData &&
    activeSubscription.subscriptionData.items &&
    activeSubscription.subscriptionData.items.data &&
    activeSubscription.subscriptionData.items.data.length > 0
    ) {
    const subscriptionItem = activeSubscription.subscriptionData.items.data[0];
    const currentPeriodEnd = subscriptionItem.current_period_end;

    nextPaymentDate = new Date(currentPeriodEnd * 1000);

    const now = new Date();
    const diffTime = nextPaymentDate - now;
    remainingDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }


    // Get last invoices
    const lastInvoices = await stripeInvoiceModel
      .find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(1);

    const formattedInvoices = lastInvoices.map(invoice => {
      return {
        _id: invoice._id,
        invoiceId: invoice.invoiceId,
        amountDue: invoice.invoiceData.amount_due,
        amountPaid: invoice.invoiceData.amount_paid,
        amountRemaining: invoice.invoiceData.amount_remaining,
        currency: invoice.invoiceData.currency,
        status: invoice.invoiceData.status,
        url: invoice.invoiceData.hosted_invoice_url,
        pdf: invoice.invoiceData.invoice_pdf,
        createdAt: invoice.createdAt
      };
    });

    // Get current payment method
    const currentPaymentMethod = await stripePaymentMethodModel.findOne({
      userId: user._id,
      current: true
    });

    let formattedPaymentMethod = null;
    if (currentPaymentMethod) {
      formattedPaymentMethod = {
        _id: currentPaymentMethod._id,
        paymentMethodId: currentPaymentMethod.paymentMethodId,
        name: currentPaymentMethod.paymentMethodData.name,
        brand: currentPaymentMethod.paymentMethodData.card.brand,
        last4: currentPaymentMethod.paymentMethodData.card.last4,
        expMonth: currentPaymentMethod.paymentMethodData.card.exp_month,
        expYear: currentPaymentMethod.paymentMethodData.card.exp_year,
        current: currentPaymentMethod.current
      };
    }

    return res.status(200).json({
      data: {
        user,
        nextPaymentDate,
        remainingDays,
        lastInvoices: formattedInvoices,
        currentPaymentMethod: formattedPaymentMethod
      },
      message: "Customer details retrieved successfully",
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to retrieve customer details",
      error: error.message
    });
  }
};

const updateCustomerDetails = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id);
    if (!user || !user.customerId) {
      return res.status(404).json({
        data: null,
        message: "User or Stripe customer not found",
        error: "User or Stripe customer not found"
      });
    }

    const { address, zipcode, city, country } = req.body;

    const stripeCustomer = await stripeCustomerModel.findById(user.customerId);
    if (!stripeCustomer) {
      return res.status(404).json({ message: 'Customer not found', result: false })
    }

    // Update Stripe customer with address details
    // only add what is provided
    const customerAddress = {}
    if (address) customerAddress.line1 = address;
    if (zipcode) customerAddress.postal_code = zipcode;
    if (city) customerAddress.city = city;
    if (country) customerAddress.country = country;

    console.log(customerAddress);
    const updatedStripeCustomer = await stripe.customers.update(stripeCustomer.customerId, {
      address: customerAddress
    });

    // Update user model with company details
    await userModel.findByIdAndUpdate(user._id, {
      address: customerAddress.line1,
      zipcode,
      city,
      country
    });

    // Update local stripe customer model
    await stripeCustomerModel.findByIdAndUpdate(user.customerId, {
      customerData: updatedStripeCustomer
    });

    return res.status(200).json({
      data: updatedStripeCustomer,
      message: "Customer details updated successfully",
      error: null
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      data: null,
      message: "Failed to update customer details",
      error: error.message
    });
  }
};

const getPackages = async (req, res) => {
  return res.status(200).json({
    data: packages,
    message: "Packages retrieved successfully",
    error: null
  });
}

// Update the exports
module.exports = {
  getUserSubscriptions,
  createCheckoutSession,
  updateSubscription,
  cancelSubscription,
  getUserInvoices,
  addPaymentMethod,
  getPaymentMethods,
  updatePaymentMethod,
  removePaymentMethod,
  getCustomerDetails,
  updateCustomerDetails,
  getPackages
};