const mongoose = require('mongoose');
const stripeSubscriptionSchema = mongoose.Schema({
  subscriptionId: {
    type: String,
  },
  subscriptionData: {
    type: Object,
  },
  status: {
    type: String,
    default: "inactive"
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

module.exports = mongoose.model('StripeSubscription', stripeSubscriptionSchema);