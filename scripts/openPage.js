const axios = require("axios");

const getPageRank = async () => {
  try {
    const domains = ["information.com", "google.com"];
    const query = domains.map((domain) => `domains[]=${domain}`).join("&");

    const response = await axios.get(
      `https://openpagerank.com/api/v1.0/getPageRank?${query}`,
      {
        headers: {
          "API-OPR": "REDACTED",
        },
      }
    );

    console.log(JSON.stringify(response.data, null, 2));
  } catch (error) {
    console.error(
      "Error fetching page rank:",
      error.response?.data || error.message
    );
  }
};

getPageRank();
