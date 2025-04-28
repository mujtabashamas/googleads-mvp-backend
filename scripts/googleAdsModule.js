const { GoogleAdsApi } = require("google-ads-api");
const CONFIG = require("../config");
const axios = require("axios");

const GOOGLE_REFRESH_TOKEN =
  "REDACTED";

let accessToken = null;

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

    accessToken = response.data.access_token;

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

// Initialize Google Ads API client
const client = new GoogleAdsApi({
  client_id: CONFIG.GOOGLE_CLIENT_ID,
  client_secret: CONFIG.GOOGLE_CLIENT_SECRET,
  developer_token: CONFIG.GOOGLE_ADS_DEVELOPER_TOKEN,
});

// Main function
const gettingGoogleAds = async () => {
  try {
    const userId = "000000000000000000000000"; // Your user id

    if (!userId) {
      console.log("Unauthorized");
      return;
    }

    accessToken = await refreshAccessToken();

    // Step 1: Fetch accessible customer IDs
    const client = new GoogleAdsApi({
      client_id: CONFIG.GOOGLE_CLIENT_ID,
      client_secret: CONFIG.GOOGLE_CLIENT_SECRET,
      developer_token: CONFIG.GOOGLE_ADS_DEVELOPER_TOKEN,
    });

    const refreshToken = GOOGLE_REFRESH_TOKEN;

    const customers = await client.listAccessibleCustomers(refreshToken);

    const customerIds = customers.resource_names.map(
      (name) => name.split("/")[1]
    );

    console.log("customerIds", customerIds);

    // Step 2: For each customer, fetch campaigns, ad groups, placements
    for (const customerId of customerIds) {
      const customer = client.Customer({
        customer_id: customerId,
        refresh_token: refreshToken,
      });

      try {
        console.log(`\nCustomer ID: ${customerId}`);

        // Fetch Campaigns
        const campaigns = await customer.query(`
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
        `);
        console.log("Campaigns:", campaigns);

        // Fetch Ad Groups
        const adGroups = await customer.query(`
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
        `);
        console.log("Ad Groups:", adGroups);

        // Fetch Placements
        try {
          const placements = await customer.query(`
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
          `);
          console.log("Placements:", placements);
        } catch (error) {
          console.warn(
            `⚠️ No placements or invalid query for Customer ID: ${customerId}`
          );
        }

        console.log("-----------------------------------------------------");
      } catch (error) {
        console.error(`Skipping Customer ID ${customerId}:`, error.message);
      }
    }
  } catch (err) {
    console.error("Error fetching Google Ads accounts:", err.message);
  }
};

gettingGoogleAds();
