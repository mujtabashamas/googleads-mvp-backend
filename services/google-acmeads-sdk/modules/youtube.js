const axios = require("axios");
const { scoreChannel } = require("../utils/score");
const { YOUTUBE_API, YOUTUBE_API_KEY } = require("../config");


async function getChannelInfo(channelId) {
  try {
    const res = await axios.get(`${YOUTUBE_API}/channels`, {
      params: {
        part: "snippet,statistics,contentDetails",
        id: channelId,
        key: YOUTUBE_API_KEY,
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
  } catch (error) {
    console.error(error);
    return null;
  }
}

async function getRecentVideos(playlistId, max = 5) {
  const res = await axios.get(`${YOUTUBE_API}/playlistItems`, {
    params: {
      part: "snippet,contentDetails",
      playlistId,
      maxResults: max,
      key: YOUTUBE_API_KEY,
    },
  });

  return res.data.items.map((item) => ({
    videoId: item.contentDetails.videoId,
    title: item.snippet.title,
    publishedAt: item.contentDetails.videoPublishedAt,
  }));
}

async function getVideoStats(videoIds) {
  const res = await axios.get(`${YOUTUBE_API}/videos`, {
    params: {
      part: "statistics",
      id: videoIds.join(","),
      key: YOUTUBE_API_KEY,
    },
  });

  return res.data.items.map((item) => ({
    id: item.id,
    viewCount: parseInt(item.statistics.viewCount),
    likeCount: parseInt(item.statistics.likeCount || 0),
    commentCount: parseInt(item.statistics.commentCount || 0),
  }));
}

async function analyzeChannel(channelId) {
  const channel = await getChannelInfo(channelId);
  const recentVideos = await getRecentVideos(channel.uploadsPlaylistId);
  const videoStats = await getVideoStats(recentVideos.map((v) => v.videoId));

  const score = scoreChannel(channel, videoStats);

  return {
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
}

module.exports = {
  analyzeChannel,
};
