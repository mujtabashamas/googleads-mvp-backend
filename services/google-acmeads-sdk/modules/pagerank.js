const axios = require("axios");
const { OPEN_PAGE_URL, OPEN_PAGE_RANK_API_KEY } = require("../config");
const { buildQuery } = require("../utils/queryBuilder");

const getPageRank = async (domains = []) => {
  try {
    const query = buildQuery(domains);
    const response = await axios.get(`${OPEN_PAGE_URL}/getPageRank?${query}`, {
      headers: { "API-OPR": OPEN_PAGE_RANK_API_KEY },
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || error.message;
  }
};

module.exports = { getPageRank };
