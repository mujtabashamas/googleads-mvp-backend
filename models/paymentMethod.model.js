const mongoose = require("mongoose");

const stripePaymentMethodSchema = mongoose.Schema({
  paymentMethodId: {
    type: String,
  },
  paymentMethodData: {
    type: Object,
  },
  current: {
    type: Boolean,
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
});

module.exports = mongoose.model('StripePaymentMethod', stripePaymentMethodSchema);