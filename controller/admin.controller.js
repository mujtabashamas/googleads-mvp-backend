const CONFIG = require("../config");

const userModel = require("../models/user.model");
const stripeSubscriptionModel = require("../models/stripe/subscription.model");
const stripeInvoiceModel = require("../models/stripe/invoice.model");
const stripe = require("stripe")(CONFIG.STRIPE_SECRET_KEY);
const bcrypt = require("bcryptjs");

const getAnalytics = async (req, res) => {
  try {
    // Exclude admins from total users
    const totalUsers = await userModel.countDocuments({
      isAdmin: { $eq: false },
    });

    console.log(`Found ${totalUsers} users`);

    // Exclude admins from recent users
    const recentUsers = await userModel
      .find({ isAdmin: { $eq: false } })
      .select("-password -resetCode -resetCodeExpiry")
      .sort({ createdAt: -1 })
      .limit(10);

    // Subscriptions summary
    const totalSubscriptions = await stripeSubscriptionModel.countDocuments();
    const activeSubscriptions = await stripeSubscriptionModel.countDocuments({
      status: "active",
    });
    const cancelledSubscriptions = await stripeSubscriptionModel.countDocuments(
      { status: "canceled" }
    );

    // Calculate total revenue from paid invoices
    const invoices = await stripeInvoiceModel.find();

    console.log(`Found ${invoices.length} paid invoices`);

    invoices.forEach((inv, index) => {
      console.log(`[Invoice ${index + 1}]`, {
        id: inv._id,
        amount_paid: inv.invoiceData?.amount_paid,
        rawData: inv.invoiceData,
      });
    });

    const totalRevenue = invoices.reduce((sum, invoice) => {
      const amountPaid = invoice?.invoiceData?.amount_paid || 0;
      return sum + amountPaid / 100; // cents to dollars
    }, 0);

    // Get recent subscriptions
    const recentSubscriptions = await stripeSubscriptionModel
      .find()
      .sort({ createdAt: -1 })
      .limit(10)
      .populate("userId", "username email firstName lastName");

    // Format subscriptions
    const formattedRecentSubscriptions = recentSubscriptions.map(
      (subscription) => {
        const subscriptionData = subscription.subscriptionData;
        const priceData = subscriptionData?.items?.data?.[0]?.price;

        return {
          _id: subscription._id,
          subscriptionId: subscription.subscriptionId,
          status: subscription.status,
          user: subscription.userId
            ? {
              _id: subscription.userId._id,
              username: subscription.userId.username,
              email: subscription.userId.email,
              name: `${subscription.userId.firstName} ${subscription.userId.lastName}`.trim(),
            }
            : null,
          plan: priceData
            ? {
              id: priceData.id,
              name: priceData.product.name || "Default Plan",
              amount: priceData.unit_amount / 100,
              currency: priceData.currency,
              interval: priceData.recurring.interval,
            }
            : null,
          currentPeriod: subscriptionData
            ? {
              start: subscriptionData.current_period_start
                ? new Date(subscriptionData.current_period_start * 1000)
                : null,
              end: subscriptionData.current_period_end
                ? new Date(subscriptionData.current_period_end * 1000)
                : null,
            }
            : null,
          cancelAtPeriodEnd: subscriptionData?.cancel_at_period_end || false,
          canceledAt: subscriptionData?.canceled_at
            ? new Date(subscriptionData.canceled_at * 1000)
            : null,
          createdAt: subscription.createdAt,
          updatedAt: subscription.updatedAt,
        };
      }
    );

    // Response
    res.status(200).json({
      message: "Analytics data fetched successfully",
      data: {
        users: {
          total: totalUsers,
          recent: recentUsers,
        },
        subscriptions: {
          total: totalSubscriptions,
          active: activeSubscriptions,
          cancelled: cancelledSubscriptions,
          recent: formattedRecentSubscriptions,
        },
        revenue: {
          total: Number(totalRevenue.toFixed(2)),
          currency: "USD",
        },
      },
      error: null,
    });
  } catch (error) {
    console.error("Error fetching analytics data:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch analytics data",
      error: error.message,
    });
  }
};

const getUsers = async (req, res) => {
  try {
    const users = await userModel
      .find({ isAdmin: false })
      .select(
        "username email firstName lastName phone image address zipcode city country lastLogin isSubscribed isPaymentMethodAdded isBlocked package createdAt updatedAt"
      );

    res.status(200).json({
      message: "Users fetched successfully",
      data: users,
      error: null,
    });
  } catch (error) {
    console.error("Error fetching users:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch users",
      error: error.message,
    });
  }
};

// Add a new user
const addUser = async (req, res) => {
  try {
    const {
      username,
      email,
      password,
      firstName,
      lastName,
      phone,
      address,
      zipcode,
      city,
      country,
    } = req.body;

    // Check if user already exists
    const existingUser = await userModel.findOne({
      $or: [{ email }, { username }],
    });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User with this email or username already exists",
        error: "Duplicate user",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user
    const newUser = new userModel({
      username,
      email,
      password: hashedPassword,
      firstName: firstName || "",
      lastName: lastName || "",
      phone: phone || "",
      address: address || "",
      zipcode: zipcode || "",
      city: city || "",
      country: country || "",
    });

    await newUser.save();

    // Return user without password
    const userResponse = { ...newUser.toObject() };
    delete userResponse.password;

    res.status(201).json({
      message: "User created successfully",
      data: userResponse,
      error: null,
    });
  } catch (error) {
    console.error("Error creating user:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to create user",
      error: error.message,
    });
  }
};

// Block or unblock a user
const blockUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { isBlocked } = req.body;

    if (typeof isBlocked !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isBlocked must be a boolean value",
        error: "Invalid input",
      });
    }

    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
        error: "User not found",
      });
    }

    // Don't allow blocking admin users
    if (user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Cannot block admin users",
        error: "Permission denied",
      });
    }

    user.isBlocked = isBlocked;
    await user.save();

    res.status(200).json({
      message: `User ${isBlocked ? "blocked" : "unblocked"} successfully`,
      data: { isBlocked },
      error: null,
    });
  } catch (error) {
    console.error("Error blocking user:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to block user",
      error: error.message,
    });
  }
};

// Update user details
const updateUser = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
        error: "Missing userId",
      });
    }

    const user = await userModel.findById(userId);

    // Only allow updating these fields
    const allowedFields = [
      "username",
      "email",
      "firstName",
      "lastName",
      "phone",
      "address",
      "zipcode",
      "city",
      "country",
      "image",
    ];

    allowedFields.forEach((field) => {
      if (field in req.body) {
        user[field] = req.body[field];
      }
    });

    await user.save();

    const userResponse = { ...user.toObject() };
    delete userResponse.password;

    res.status(200).json({
      message: "User updated successfully",
      data: userResponse,
      error: null,
    });
  } catch (error) {
    console.error("Error updating user:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update user",
      error: error.message,
    });
  }
};

// // Get a single user by ID
// const getUserById = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     const user = await userModel.findById(userId).select('-password -resetCode -resetCodeExpiry');
//     if (!user) {
//       return res.status(404).json({
//         success: false,
//         message: 'User not found',
//         error: 'User not found'
//       });
//     }

//     res.status(200).json({
//       success: true,
//       message: 'User fetched successfully',
//       data: user,
//       error: null
//     });
//   } catch (error) {
//     console.error('Error fetching user:', error.message);
//     res.status(500).json({
//       success: false,
//       message: 'Failed to fetch user',
//       error: error.message
//     });
//   }
// };

// Billing Management Functions

// Get Subscriptions
const getSubscriptions = async (req, res) => {
  try {
    const { status, limit = 50, page = 1 } = req.query;
    const parsedLimit = parseInt(limit);
    const parsedPage = parseInt(page);
    const skip = (parsedPage - 1) * parsedLimit;

    // Build base query
    const query = {
      status: { $in: ["active", "canceled"] }, // Only show complete subscriptions
    };

    if (status) {
      query.status = status; // Optional filter
    }

    const [subscriptions, totalCount] = await Promise.all([
      stripeSubscriptionModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .populate("userId", "username email firstName lastName"),

      stripeSubscriptionModel.countDocuments(query),
    ]);

    const formatted = subscriptions.map((subscription) => {
      const subData = subscription.subscriptionData;
      const price = subData?.items?.data?.[0]?.price;

      return {
        _id: subscription._id,
        subscriptionId: subscription.subscriptionId,
        status: subscription.status,
        user: subscription.userId && {
          _id: subscription.userId._id,
          username: subscription.userId.username,
          email: subscription.userId.email,
          name: `${subscription.userId.firstName} ${subscription.userId.lastName}`.trim(),
        },
        plan: price && {
          id: price.id,
          name: price.product.name || "Default Plan",
          amount: price.unit_amount / 100,
          currency: price.currency,
          interval: price.recurring.interval,
        },
        currentPeriod: subData && {
          start: subData.current_period_start
            ? new Date(subData.current_period_start * 1000)
            : null,
          end: subData.current_period_end
            ? new Date(subData.current_period_end * 1000)
            : null,
        },
        cancelAtPeriodEnd: subData?.cancel_at_period_end || false,
        canceledAt: subData?.canceled_at
          ? new Date(subData.canceled_at * 1000)
          : null,
        createdAt: subscription.createdAt,
        updatedAt: subscription.updatedAt,
      };
    });

    res.status(200).json({
      message: "Subscriptions fetched successfully",
      data: {
        subscriptions: formatted,
        pagination: {
          total: totalCount,
          page: parsedPage,
          limit: parsedLimit,
          pages: Math.ceil(totalCount / parsedLimit),
        },
      },
      error: null,
    });
  } catch (error) {
    console.error("Error fetching subscriptions:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch subscriptions",
      error: error.message,
    });
  }
};

// Get Invoices
const getInvoices = async (req, res) => {
  try {
    const { status, limit = 50, page = 1 } = req.query;
    const parsedLimit = parseInt(limit);
    const parsedPage = parseInt(page);
    const skip = (parsedPage - 1) * parsedLimit;

    const query = {};
    if (status) {
      query.status = status;
    }

    const [invoices, totalCount] = await Promise.all([
      stripeInvoiceModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .populate("userId", "username email firstName lastName"),

      stripeInvoiceModel.countDocuments(query),
    ]);

    const formatted = invoices.map((invoice) => {
      const data = invoice.invoiceData;

      return {
        _id: invoice._id,
        invoiceId: invoice.invoiceId,
        status: invoice.status,
        user: invoice.userId && {
          _id: invoice.userId._id,
          username: invoice.userId.username,
          email: invoice.userId.email,
          name: `${invoice.userId.firstName} ${invoice.userId.lastName}`.trim(),
        },
        amount: data?.amount_paid ? data.amount_paid / 100 : 0,
        amountDue: data?.amount_due ? data.amount_due / 100 : 0,
        billingReason: data?.billing_reason || null,
        created: data?.created,
        currency: data?.currency || "usd",
        paymentStatus: data?.status || "unknown",
        paid: data?.paid || false,
        paymentIntent: data?.payment_intent || null,
        subscription: data?.subscription || null,
        createdAt: invoice.createdAt,
        updatedAt: invoice.updatedAt,
      };
    });

    res.status(200).json({
      message: "Invoices fetched successfully",
      data: {
        invoices: formatted,
        pagination: {
          total: totalCount,
          page: parsedPage,
          limit: parsedLimit,
          pages: Math.ceil(totalCount / parsedLimit),
        },
      },
      error: null,
    });
  } catch (error) {
    console.error("Error fetching invoices:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch invoices",
      error: error.message,
    });
  }
};

//Cancel Subscription
const cancelSubscription = async (req, res) => {
  try {
    const { subscriptionId } = req.params;
    const { cancelAtPeriodEnd = true } = req.body;

    // 1. Find the active subscription in your DB (for reference only)
    const localSubscription = await stripeSubscriptionModel.findOne({
      subscriptionId,
      status: "active",
    });

    if (!localSubscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found",
        error: "Subscription not found",
      });
    }

    const stripeSubId = localSubscription.subscriptionId;

    let stripeResponse;

    // 2. Cancel on Stripe
    if (cancelAtPeriodEnd) {
      stripeResponse = await stripe.subscriptions.update(stripeSubId, {
        cancel_at_period_end: true,
      });
    } else {
      stripeResponse = await stripe.subscriptions.cancel(stripeSubId);
    }

    console.log("Stripe cancellation response:", stripeResponse);

    // 3. No local DB save — handled by webhook

    // 4. Respond with cancellation info
    res.status(200).json({
      message: cancelAtPeriodEnd
        ? "Subscription scheduled for cancellation at period end"
        : "Subscription cancelled immediately",
      data: {
        subscriptionId: localSubscription._id,
        status: stripeResponse.status,
        cancelAtPeriodEnd: stripeResponse.cancel_at_period_end,
        canceledAt: stripeResponse.canceled_at,
      },
      error: null,
    });
  } catch (error) {
    console.error("Error cancelling subscription:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to cancel subscription",
      error: error.message,
    });
  }
};

module.exports = {
  getAnalytics,
  getUsers,
  addUser,
  blockUser,
  updateUser,
  // getUserById,
  getSubscriptions,
  getInvoices,
  cancelSubscription,
};
