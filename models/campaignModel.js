const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
 
 user_id: {
    type: String,
    required: true,
    trim: true

 },
 
  campaign_id: {
    type: String,
    required: true,
  },
  campaign_name: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    required: true,
    enum: ['Display', 'Search', 'Video', 'Shopping']
  },
  
  impressions: {
    type: Number,
    required: true
  },
  clicks: {
    type: Number,
    required: true
    

    
  },
  ctr: {
    type: Number,
    required: true
    
  },
  cost_micros: {
    type: Number,
    required: true
   
  }
}, {
  timestamps: true
  
});

const Campaign = mongoose.model('Campaign', campaignSchema);
module.exports = Campaign;