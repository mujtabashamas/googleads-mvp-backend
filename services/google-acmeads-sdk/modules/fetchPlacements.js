const apiClient = require("../utils/apiClient");

const fetchPlacements = async (customerId, accessToken) => {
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
    const response = await apiClient.post(
      `customers/${customerId}/googleAds:searchStream`,
      { query },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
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
      return [];
    }
    throw error;
  }
};

module.exports = { fetchPlacements };
