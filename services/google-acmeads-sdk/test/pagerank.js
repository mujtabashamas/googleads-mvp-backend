const googleAcmeadsSDK = require("../index");

googleAcmeadsSDK.pagerank
  .getPageRank(["github.com", "example.com"])
  .then((res) => console.log("Test Passed:\n", JSON.stringify(res, null, 2)))
  .catch((err) => console.error("Test Failed:\n", err));
