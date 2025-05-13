const apiClient = require("../utils/apiClient");

const fetchAdGroups = async (customerId, accessToken) => {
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

  return response.data;
};

module.exports = { fetchAdGroups };
