const mongoose = require('mongoose');

const placementSchema = new mongoose.Schema({
 
 user_id: {
    type: String,
    required: true,
    trim: true
  },
 
  placement_id: {
    type: String,
    required: true,
   
  },
  url: {
    type: String,
    required: true,
    trim: true
  },
  source: {
    type: String,
    required: true,
    enum: ['Google Ads', 'Facebook Ads', 'Other']
  },
  category: {
    type: String,
    required: true
  },
  quality_score: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    required: true
  },
  impressions: {
    type: Number,
    required: true
 
  },
  clicks: {
    type: Number,
   
  },
  ctr: {
    type: Number,
    },
  conversions: {
    type: Number,

    
  },
  excluded: {
    type: Boolean
  
   
  },
 
}, {
  timestamps: true
});

const Placement = mongoose.model('Placement', placementSchema);
module.exports = Placement;