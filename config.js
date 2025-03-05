module.exports = {
  MONGO_URI: process.env.MONGO_URI || "mongodb://localhost:27017/yourdb",
  JWT_SECRET: process.env.JWT_SECRET || "REDACTED", // Add this line
  // ... keep other existing configs
};