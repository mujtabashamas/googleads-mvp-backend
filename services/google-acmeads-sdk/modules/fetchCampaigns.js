const apiClient = require("../utils/apiClient");

const fetchCampaigns = async (customerId, accessToken) => {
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
  try {
    const response = await apiClient.post(
      `customers/${customerId}/googleAds:searchStream`,
      { query },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "login-customer-id": 1000000000,
        },
      }
    );

    console.log("response", response.data);

    return response.data;
  } catch (error) {
    console.error(error.response.data[0].error.details[0].errors);
    throw error;
  }
};

module.exports = { fetchCampaigns };
