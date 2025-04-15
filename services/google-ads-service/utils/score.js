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
  
  module.exports = { scoreChannel };
  