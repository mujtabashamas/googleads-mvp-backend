const mongoose = require('mongoose');

const negativePlacementSchema = new mongoose.Schema({
  
  
  user_id: {
    type: String,
    required: true,
    trim: true
  },


  negative_id: {
    type: String,
    required: true,
    unique: true
  },
  placement: {
    type: String,
    required: true,
    trim: true
  },
  
  date_added: {
    type: Date,
    required: true
  },
  reason: {
    type: String,
    required: true
  },
  confirmed_by_user: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

const NegativePlacement = mongoose.model('NegativePlacement', negativePlacementSchema);
module.exports = NegativePlacement;