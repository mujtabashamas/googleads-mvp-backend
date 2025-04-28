const { refreshAccessToken } = require("./refreshToken");
const { fetchCampaigns } = require("./fetchCampaigns");
const { fetchAdGroups } = require("./fetchAdGroups");
const { fetchPlacements } = require("./fetchPlacements");
const apiClient = require("../utils/apiClient");

const getGoogleAdsData = async () => {
  try {
    const accessToken = await refreshAccessToken();

    // Fetch accessible customer IDs
    const response = await apiClient.get("customers:listAccessibleCustomers", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const customerIds = response.data.resourceNames.map(
      (name) => name.split("/")[1]
    );
    console.log("customerIds", customerIds);

    for (const customerId of customerIds) {
      try {
        console.log(`Customer ID: ${customerId}`);

        const campaigns = await fetchCampaigns(customerId, accessToken);
        console.log("Campaigns:", campaigns[0]?.results || []);

        const adGroups = await fetchAdGroups(customerId, accessToken);
        console.log("Ad Groups:", adGroups[0]?.results || []);

        const placements = await fetchPlacements(customerId, accessToken);
        console.log("Placements:", placements);

        console.log("-----------------------------------------------------");
      } catch (error) {
        console.error(
          `Skipping Customer ID ${customerId}:`,
          error.response?.data?.error?.message || error.message
        );
      }
    }
  } catch (error) {
    console.error("Failed to fetch Google Ads data:", error.message);
  }
};

module.exports = { getGoogleAdsData };
