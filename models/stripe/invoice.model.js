const mongoose = require('mongoose');

const stripeInvoiceSchema = new mongoose.Schema({
  invoiceId: {
    type: String,
  },
  invoiceData: {
    type: Object,
  },
  customerId: {
    type: String,
  },
  stripeCustomerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "StripeCustomer"
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('StripeInvoice', stripeInvoiceSchema);