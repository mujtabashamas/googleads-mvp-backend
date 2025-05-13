const { getGoogleAdsData } = require("../modules/gettingGoogleAds");

// Example usage
async function main() {
  try {
    const data = await getGoogleAdsData();
    console.log(data);
  } catch (error) {
    console.error("Error:", error);
  }
}

main();
