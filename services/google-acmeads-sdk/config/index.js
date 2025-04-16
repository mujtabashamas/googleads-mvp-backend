require("dotenv").config();
const YOUTUBE_API = "https://www.googleapis.com/youtube/v3";
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

module.exports = {
  YOUTUBE_API,
  YOUTUBE_API_KEY,
};
