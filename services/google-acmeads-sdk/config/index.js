require("dotenv").config();
const YOUTUBE_API = "https://www.googleapis.com/youtube/v3";
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

const OPEN_PAGE_URL = "https://openpagerank.com/api/v1.0";
const OPEN_PAGE_RANK_API_KEY = process.env.OPEN_PAGE_RANK_API_KEY;
module.exports = {
  YOUTUBE_API,
  YOUTUBE_API_KEY,
  OPEN_PAGE_URL,
  OPEN_PAGE_RANK_API_KEY,
};
