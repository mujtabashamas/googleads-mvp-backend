const buildQuery = (domains = []) => {
  return domains.map((domain) => `domains[]=${domain}`).join("&");
};

module.exports = { buildQuery };
