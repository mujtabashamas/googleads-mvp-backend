const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  firstName: {
    type: String,
    default: ''
  },
  lastName: {
    type: String,
    default: ''
  },
  phone: {
    type: String,
    default: ''
  },
  image: {
    type: String,
    default: ''
  },
  address: {
    type: String,
    default: ''
  },
  zipcode: {
    type: String,
    default: ''
  },
  city: {
    type: String,
    default: ''
  },
  country: {
    type: String,
    default: ''
  },
  lastLogin: {
    type: Date,
    default: null
  },
  resetCode: {
    type: String,
    default: null
  },
  resetCodeExpiry: {
    type: Date
  },
  isSubscribed: {
    type: Boolean,
    default: false
  },
  isPaymentMethodAdded: {
    type: Boolean,
    default: false
  },
  isAdmin: {
    type: Boolean,
    default: false
  },
  isBlocked: {
    type: Boolean,
    default: false
  },
  package: {
    type: Object,
    default: null
  },
  subscriptionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "StripeSubscription"
  },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "StripeCustomer"
  },
  googleAccountIds: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GoogleAccount'
    }
  ]
}, {
  timestamps: true
});

module.exports = mongoose.model('User', UserSchema);
