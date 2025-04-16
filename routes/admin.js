const express = require("express");
const router = express.Router();
const {
  getAnalytics,
  getUsers,
  addUser,
  blockUser,
  updateUser,
  getSubscriptions,
  getInvoices,
  cancelSubscription,
} = require("../controller/admin.controller");
const { authorizeAdmin } = require("../middlewares/authorization");

// Admin route to fetch analytics data
router.get("/analytics", authorizeAdmin, getAnalytics);

// User management routes
router.get("/users", authorizeAdmin, getUsers);
router.post("/users", authorizeAdmin, addUser);
router.put("/users", authorizeAdmin, updateUser);
router.patch("/users/:userId/block", authorizeAdmin, blockUser);

// Billing management routes
router.get("/users/subscriptions", authorizeAdmin, getSubscriptions);
router.get("/users/invoices", authorizeAdmin, getInvoices);
router.patch(
  "/users/subscriptions/:subscriptionId/cancel",
  authorizeAdmin,
  cancelSubscription
);

module.exports = router;
