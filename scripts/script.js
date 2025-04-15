require("dotenv").config();
const axios = require("axios");

const YT_API = "https://www.googleapis.com/youtube/v3";
const API_KEY = process.env.YOUTUBE_API_KEY;
const TEST_CHANNEL_ID = "UC0000000000000000000000";

async function getChannelInfo(channelId) {
  const res = await axios.get(`${YT_API}/channels`, {
    params: {
      part: "snippet,statistics,contentDetails,brandingSettings",
      id: channelId,
      key: API_KEY,
    },
  });

  const item = res.data.items[0];
  return {
    channelId: item.id,
    title: item.snippet.title,
    description: item.snippet.description,
    publishedAt: item.snippet.publishedAt,
    defaultLanguage: item.snippet.defaultLanguage || "N/A",
    country: item.snippet.country || "N/A",
    subscriberCount: parseInt(item.statistics.subscriberCount),
    viewCount: parseInt(item.statistics.viewCount),
    videoCount: parseInt(item.statistics.videoCount),
    uploadsPlaylistId: item.contentDetails.relatedPlaylists.uploads,
  };
}

async function getRecentVideos(playlistId, max = 5) {
  const res = await axios.get(`${YT_API}/playlistItems`, {
    params: {
      part: "snippet,contentDetails",
      playlistId,
      maxResults: max,
      key: API_KEY,
    },
  });

  return res.data.items.map((item) => ({
    videoId: item.contentDetails.videoId,
    title: item.snippet.title,
    publishedAt: item.contentDetails.videoPublishedAt,
  }));
}

async function getVideoStats(videoIds) {
  const res = await axios.get(`${YT_API}/videos`, {
    params: {
      part: "statistics",
      id: videoIds.join(","),
      key: API_KEY,
    },
  });

  return res.data.items.map((item) => ({
    id: item.id,
    viewCount: parseInt(item.statistics.viewCount),
    likeCount: parseInt(item.statistics.likeCount || 0),
    commentCount: parseInt(item.statistics.commentCount || 0),
  }));
}

function scoreChannel(channel, videoStats) {
  const avgEngagementRate = videoStats.reduce((acc, video) => {
    if (video.viewCount === 0) return acc;
    return acc + (video.likeCount + video.commentCount) / video.viewCount;
  }, 0) / videoStats.length;

  const qualityScore =
    avgEngagementRate > 0.1
      ? "High"
      : avgEngagementRate > 0.01
      ? "Medium"
      : "Low";

  return {
    engagementRate: avgEngagementRate.toFixed(4),
    qualityScore,
  };
}

async function run(channelId) {
  try {
    const channel = await getChannelInfo(channelId);
    const recentVideos = await getRecentVideos(channel.uploadsPlaylistId);
    const videoStats = await getVideoStats(recentVideos.map((v) => v.videoId));
    const score = scoreChannel(channel, videoStats);

    const output = {
      channelId: channel.channelId,
      title: channel.title,
      description: channel.description,
      subscriberCount: channel.subscriberCount,
      viewCount: channel.viewCount,
      videoCount: channel.videoCount,
      recentVideos: recentVideos.map((v) => ({
        title: v.title,
        videoId: v.videoId,
        publishedAt: v.publishedAt,
      })),
      publishedAt: channel.publishedAt,
      defaultLanguage: channel.defaultLanguage,
      country: channel.country,
      engagementRate: score.engagementRate,
      qualityScore: score.qualityScore,
    };

    console.log("\n✅ Full Channel Report:\n");
    console.log(JSON.stringify(output, null, 2));
  } catch (err) {
    console.error("❌ Error:", err.response?.data || err.message);
  }
}

run(TEST_CHANNEL_ID);
