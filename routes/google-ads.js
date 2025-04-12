const express = require('express');
const axios = require('axios');
const GoogleAccount = require('../models/googleAccount.model'); // adjust path if needed
const CONFIG = require('../config');

const router = express.Router();

const authorize = require('../middlewares/authorization');

router.get('/accounts', authorize, async (req, res) => {
  try {
    const userId = req.user._id; // depending on your auth setup

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    // Find the linked Google Account from DB
    const googleAccount = await GoogleAccount.findOne({ userId });

    console.log("googleAccount", googleAccount);
    

    if (!googleAccount || !googleAccount.accessToken) {
      return res.status(404).json({ message: 'Google account not linked' });
    }

    const url = 'https://googleads.googleapis.com/v16/customers:listAccessibleCustomers';

    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${googleAccount.accessToken}`,
        'developer-token': CONFIG.GOOGLE_ADS_DEVELOPER_TOKEN,
      },
    });

    const customerIds = response.data.resourceNames.map(name => name.split('/')[1]);

    res.json({ customerIds });
  } catch (err) {
    console.error('Error fetching Google Ads accounts:', err.response?.data || err.message);
    res.status(500).json({ message: 'Failed to fetch Google Ads accounts' });
  }
});

module.exports = router;
