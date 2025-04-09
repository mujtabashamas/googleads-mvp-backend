const mongoose = require('mongoose');

const stripeCustomerSchema = new mongoose.Schema({
  customerId: {
    type: String,
  },
  customerData: {
    type: Object,
  },
  defaultPaymentMethod: {
    type: String,
    default: ""
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('StripeCustomer', stripeCustomerSchema);