const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  user_id: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    trim: true,
   
  },
  

    password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  google_ads_customer_id: {
    type: String,
    required: true,
    
  },
  access_token: String,
  refresh_token: String,
  
  subscription_status: {
    type: String,
    enum: ['FREE', 'PRO', 'PREMIUM']
  },
  created_at: {
    type: Date,
    

  }
  
}, {
  timestamps: true
});

const User = mongoose.model('User', userSchema);
module.exports = User;