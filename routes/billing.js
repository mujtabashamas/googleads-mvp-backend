const express = require("express");
const router = express.Router();
const {
  createCheckoutSession,
  getUserSubscriptions,
  updateSubscription,
  cancelSubscription,
  addPaymentMethod,
  getPaymentMethods,
  updatePaymentMethod,
  removePaymentMethod,
  getCustomerDetails,
  updateCustomerDetails,
  getUserInvoices,
  getPackages,
} = require("../controller/billing.controller");
const { authorize } = require("../middlewares/authorization");

router.post("/checkout", authorize, createCheckoutSession);
router.get("/subscriptions", authorize, getUserSubscriptions);
router.post("/update-subscription", authorize, updateSubscription);
router.delete("/cancel-subscription", authorize, cancelSubscription);

// Payment Method Routes
router.post("/payment-methods", authorize, addPaymentMethod);
router.get("/payment-methods", authorize, getPaymentMethods);
router.put("/payment-methods", authorize, updatePaymentMethod);
router.delete("/payment-methods/:id", authorize, removePaymentMethod);

router.get("/invoices", authorize, getUserInvoices);

// Customer Routes
router.get("/customer", authorize, getCustomerDetails);
router.put("/customer", authorize, updateCustomerDetails);

// Packages Routes
router.get("/packages", authorize, getPackages);

module.exports = router;
