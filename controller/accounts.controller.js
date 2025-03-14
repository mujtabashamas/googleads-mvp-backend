const CONFIG = require('../config');
const axios = require('axios');
const googleAccountModel = require('../models/googleAccount.model');
const userModel = require('../models/user.model');

const getUserGoogleAccounts = async (req, res) => {
  try {
    const user = req.user;
    const { limit, page } = req.query;

    const count = await googleAccountModel.countDocuments({ userId: user._id });
    const pages = Math.ceil(count / limit);

    const googleAccounts = await googleAccountModel.find({ userId: user._id });


    return res.status(200).json({
      message: "Google accounts fetched successfully",
      data: {
        accounts: googleAccounts,
        pages,
        currentPage: page,
        count
      },
      error: null
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      message: "Error fetching google accounts",
      error: error.message,
      data: null
    });
  }
}

const removeGoogleAccount = async (req, res) => {
  try {
    const user = req.user;
    const googleAccountId = req.params.id;

    const googleAccount = await googleAccountModel.findById(googleAccountId);
    if (!googleAccount) {
      return res.status(404).json({
        message: "Google account not found",
        error: "Google account not found",
        data: null
      });
    }

    await googleAccountModel.findByIdAndDelete(googleAccountId);
    user.googleAccountIds = user.googleAccountIds.filter(id => id.toString() !== googleAccountId.toString());
    await user.save();
    return res.status(200).json({
      message: "Google account removed successfully",
      error: null,
      data: null
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error removing google account",
      error: error.message,
      data: null
    });
  }
}

const getNewAccessToken = async (req, res) => {
  try {
    const googleAccountId = req.params.id;
    const googleAccount = await googleAccountModel.findById(googleAccountId);
    if (!googleAccount) {
      return res.status(404).json({
        message: "Google account not found",
        error: "Google account not found",
        data: null
      });
    }

    const response = await axios.post('https://oauth2.googleapis.com/token', null, {
      params: {
        client_id: CONFIG.GOOGLE_CLIENT_ID,
        client_secret: CONFIG.GOOGLE_CLIENT_SECRET,
        refresh_token: googleAccount.refreshToken,
        grant_type: 'refresh_token',
      },
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });

    console.log('New Access Token:', response.data.access_token);

    googleAccount.accessToken = response.data.access_token;
    await googleAccount.save();

    return res.status(200).json({
      message: "New access token fetched successfully",
      data: googleAccount,
      error: null
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Error fetching new access token",
      error: error.message,
      data: null
    });
  }
}

module.exports = {
  getUserGoogleAccounts,
  removeGoogleAccount,
  getNewAccessToken
}