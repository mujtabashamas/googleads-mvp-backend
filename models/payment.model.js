const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  
  user_id: {
    type: String,
    required: true,
    trim: true
  },
  
  
  payment_id: {
    type: String,
    required: true
  },
  
  status: {
    type: String,
    required: true,
    enum: ['pending', 'active', 'failed', 'cancelled'],
  },
  plan: {
    type: String,
    required: true,
    enum: ['Free', 'Pro', 'Enterprise']
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    required: true,
    enum: ['USD', 'EUR', 'GBP']
  },
  payment_date: {
    type: Date,
    required: true
  },
  renewal_date: {
    type: Date,
    required: true
  }
}, {
  timestamps: true
});

const Payment = mongoose.model('Payment', paymentSchema);
module.exports = Payment;