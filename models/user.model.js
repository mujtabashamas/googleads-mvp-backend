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
    type: String
  },
  lastName: {
    type: String
  },
  phone: {
    type: String
  },
  image: {
    type: String
  },
  address: {
    type: String
  },
  zipcode: {
    type: String
  },
  city: {
    type: String
  },
  country: {
    type: String
  },
  lastLogin: {
    type: Date
  },
  resetCode: {
    type: String
  },
  resetCodeExpiry: {
    type: Date
  },
  changePassword: {
    type: String
  },
  isSubscribed: {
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
    ref: "CustomerId"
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
