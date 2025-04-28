const axios = require("axios");
const fs = require("fs");

const domain = "bbc.com"; // Replace with your test domain
const RAPIDAPI_KEY = "REDACTED";

const fetchTrafficData = async () => {
  const options = {
    method: "GET",
    url: "https://similarweb-traffic.p.rapidapi.com/traffic",
    params: { domain },
    headers: {
      "x-rapidapi-key": RAPIDAPI_KEY,
      "x-rapidapi-host": "similarweb-traffic.p.rapidapi.com",
    },
  };

  try {
    const response = await axios.request(options);
    const result = {
      domain,
      data: response.data,
    };

    fs.writeFileSync(
      "similarweb-one-site.json",
      JSON.stringify(result, null, 2)
    );
    console.log("✅ Data saved to similarweb-one-site.json");
  } catch (err) {
    console.error("❌ Error:", err.response?.data || err.message);
  }
};

fetchTrafficData();
