const axios = require("axios");

const GOOGLE_CLIENT_ID =
  "REDACTED";
const GOOGLE_CLIENT_SECRET = "REDACTED";
const GOOGLE_CALLBACK_URL =
  "https://example.com/api/auth/google/callback";

const GOOGLE_REFRESH_TOKEN =
  "REDACTED";
const refreshAccessToken = async () => {
  try {
    const response = await axios.post(
      "https://oauth2.googleapis.com/token",
      null,
      {
        params: {
          client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET,
          refresh_token: GOOGLE_REFRESH_TOKEN,
          grant_type: "refresh_token",
        },
      }
    );

    console.log("✅ New Access Token fetched.");
    return response.data.access_token;
  } catch (error) {
    console.error(
      "❌ Failed to refresh access token:",
      error.response?.data || error.message
    );
    throw new Error("Unable to refresh access token");
  }
};

module.exports = { refreshAccessToken };
