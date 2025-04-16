const googleAcmeadsSDK = require("../index");

const TEST_CHANNEL_ID = "UC0000000000000000000000";

(async () => {
  try {
    const report = await googleAcmeadsSDK.youtube.analyzeChannel(TEST_CHANNEL_ID);
    console.log("\n✅ Full Channel Report:\n");
    console.log(JSON.stringify(report, null, 2));
  } catch (err) {
    console.error("❌ Error:", err.response?.data || err.message);
  }

  process.exit(0);
})();
