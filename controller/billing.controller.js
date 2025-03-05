const userModel = require('../models/user.model');
const stripeCustomerModel = require('../models/customer.model');

const CONFIG = require('../config');
const packages = require('../config/packages.json');
const stripe = require('stripe')(CONFIG.STRIPE_SECRET_KEY);

const createCheckoutSession = async (req, res) => {
  const { priceId } = req.body;

  try {
    // Fix the package variable name (package is a reserved word)
    const selectedPackage = packages.find(p => p.price_id === priceId);
    if (!selectedPackage) {
      return res.status(400).json({
        data: null,
        message: "Invalid price ID",
        error: "Invalid price ID"
      });
    }

    // Get user and check existence
    const user = await userModel.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Find or create Stripe customer
    let stripeCustomer = await stripeCustomerModel.findOne({ userId: user._id });
    if (!stripeCustomer) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: `${user.firstName} ${user.lastName}`,
      });

      stripeCustomer = await stripeCustomerModel.create({
        customerId: customer.id,
        customerData: customer,
        userId: user._id
      });

      user.customerId = stripeCustomer._id;
      await user.save();
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "subscription",
      customer: stripeCustomer.customerId,
      line_items: [{
        price: priceId,
        quantity: 1,
      }],
      success_url: `${CONFIG.APP_URL}/success`,
      cancel_url: `${CONFIG.APP_URL}/cancel`,
      metadata: {
        userId: user._id.toString(),
        productId: selectedPackage.product_id,
      },
    });

    return res.status(200).json({
      data: { checkoutUrl: session.url },
      message: "Checkout session created successfully",
      error: null
    });

  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to create checkout session",
      error: error.message
    });
  }
};

// Add this function to get packages
const getPackages = async (req, res) => {
  try {
    return res.status(200).json({
      data: { packages },
      message: "Packages retrieved successfully",
      error: null
    });
  } catch (error) {
    return res.status(500).json({
      data: null,
      message: "Failed to retrieve packages",
      error: error.message
    });
  }
};

// Update the exports
module.exports = {
  createCheckoutSession,
  getPackages
};