const axios = require("axios");
const { GOOGLE_ADS_DEVELOPER_TOKEN } = require("../config");

const apiClient = axios.create({
  baseURL: "https://googleads.googleapis.com/v19/",
  headers: {
    "developer-token": GOOGLE_ADS_DEVELOPER_TOKEN,
  },
});

module.exports = apiClient;
