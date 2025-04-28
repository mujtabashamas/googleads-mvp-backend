const axios = require("axios");
const fs = require("fs");

const RAPIDAPI_KEY = "REDACTED"; // Replace with your actual RapidAPI key

const domains = ["cnn.com"];

const fetchTrafficData = async (domain) => {
  const options = {
    method: "GET",
    url: "https://similarweb-traffic.p.rapidapi.com/traffic",
    params: { domain },
    headers: {
      "X-RapidAPI-Key": RAPIDAPI_KEY,
      "X-RapidAPI-Host": "similarweb-traffic.p.rapidapi.com",
    },
  };

  try {
    const response = await axios.request(options);
    return {
      domain,
      data: response.data,
    };
  } catch (err) {
    console.error(
      `Error fetching ${domain}:`,
      err.response?.data || err.message
    );
    return { domain, error: true };
  }
};

(async () => {
  const results = [];

  for (let domain of domains) {
    const data = await fetchTrafficData(domain);
    results.push(data);
  }

  fs.writeFileSync(
    "similarweb-rapidapi-test.json",
    JSON.stringify(results, null, 2)
  );
  console.log("✅ Data saved to similarweb-rapidapi-test.json");
})();
