const GoogleAccount = require("../models/googleAccount.model");
const CONFIG = require("../config");
const axios = require("axios");

const GOOGLE_REFRESH_TOKEN =
  "REDACTED";

// Function to refresh Access Token using Refresh Token
const refreshAccessToken = async () => {
  try {
    const response = await axios.post(
      "https://oauth2.googleapis.com/token",
      null,
      {
        params: {
          client_id: CONFIG.GOOGLE_CLIENT_ID, // Your Google OAuth Client ID
          client_secret: CONFIG.GOOGLE_CLIENT_SECRET, // Your Google OAuth Client Secret
          refresh_token: GOOGLE_REFRESH_TOKEN, // Your saved Refresh Token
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

// Main function
const gettingGoogleAds = async () => {
  try {
    const userId = "000000000000000000000000"; // Your user id

    if (!userId) {
      console.log("Unauthorized");
      return;
    }

    // Step 1: Get fresh access token
    const accessToken = await refreshAccessToken();

    // Step 2: Fetch accessible customer IDs
    const url =
      "https://googleads.googleapis.com/v19/customers:listAccessibleCustomers";
    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": CONFIG.GOOGLE_ADS_DEVELOPER_TOKEN,
      },
    });

    const customerIds = response.data.resourceNames.map(
      (name) => name.split("/")[1]
    );
    console.log("customerIds", customerIds);

    // Step 3: For each customer ID, fetch campaigns, ad groups, placements
    for (const customerId of customerIds) {
      try {
        console.log(`Customer ID: ${customerId}`);

        const campaigns = await fetchCampaigns(customerId, accessToken);
        console.log(`Campaigns:`, campaigns[0].results);

        const adGroups = await fetchAdGroups(customerId, accessToken);
        console.log(`Ad Groups:`, adGroups[0].results);

        const placements = await fetchPlacements(customerId, accessToken);
        console.log(`Placements:`, placements);
        console.log("-----------------------------------------------------");
      } catch (error) {
        console.error(
          `Skipping Customer ID ${customerId}:`,
          error.response?.data?.error?.message || error.message
        );
      }
    }
  } catch (err) {
    console.error(
      "Error fetching Google Ads accounts:",
      err.response?.data || err.message
    );
    console.log("Failed to fetch Google Ads accounts");
  }
};

// Fetch Campaigns
const fetchCampaigns = async (customerId, accessToken) => {
  const url = `https://googleads.googleapis.com/v19/customers/${customerId}/googleAds:searchStream`;

  const query = `
    SELECT
  campaign.id,
  campaign.name,
  campaign.status,
  campaign.start_date,
  campaign.end_date,
  campaign.advertising_channel_type,
  campaign.bidding_strategy_type,
  campaign.serving_status,
  campaign.optimization_score,
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros,
  metrics.conversions,
  metrics.conversions_value
FROM campaign
WHERE campaign.status = 'ENABLED'
LIMIT 50
  `;

  const response = await axios.post(
    url,
    { query },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": CONFIG.GOOGLE_ADS_DEVELOPER_TOKEN,
        "login-customer-id": customerId,
      },
    }
  );

  return response.data;
};

// Fetch Ad Groups
const fetchAdGroups = async (customerId, accessToken) => {
  const url = `https://googleads.googleapis.com/v19/customers/${customerId}/googleAds:searchStream`;

  const query = `
    SELECT
  campaign.id,
  campaign.name,
  ad_group.id,
  ad_group.name,
  ad_group.status,
  ad_group.type,
  ad_group.cpc_bid_micros,
  ad_group.cpm_bid_micros,
  ad_group.cpv_bid_micros,
  ad_group.target_cpa_micros,
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros,
  metrics.conversions,
  metrics.conversions_value
FROM ad_group
WHERE ad_group.status = 'ENABLED'
LIMIT 50
  `;

  const response = await axios.post(
    url,
    { query },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": CONFIG.GOOGLE_ADS_DEVELOPER_TOKEN,
        "login-customer-id": customerId,
      },
    }
  );

  return response.data;
};

// Fetch Placements
const fetchPlacements = async (customerId, accessToken) => {
  const url = `https://googleads.googleapis.com/v19/customers/${customerId}/googleAds:searchStream`;

  const query = `
      SELECT
  campaign.id,
  campaign.name,
  ad_group.id,
  ad_group.name,
  ad_group_criterion.criterion_id,
  ad_group_criterion.status,
  ad_group_criterion.placement.url,
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros,
  metrics.conversions,
  metrics.conversions_value
FROM ad_group_criterion
WHERE ad_group_criterion.type = 'PLACEMENT'
AND ad_group_criterion.status = 'ENABLED'
LIMIT 50
    `;

  try {
    const response = await axios.post(
      url,
      { query },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "developer-token": CONFIG.GOOGLE_ADS_DEVELOPER_TOKEN,
          "login-customer-id": customerId,
        },
      }
    );

    return response.data;
  } catch (error) {
    if (error.response?.status === 400) {
      console.warn(
        `⚠️ No placements or invalid query for Customer ID: ${customerId}`
      );
      return []; // Return empty placements instead of throwing
    }
    throw error; // rethrow for other errors
  }
};

gettingGoogleAds();
