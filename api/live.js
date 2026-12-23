const { CHANNEL_LOGIN, twitchFetch } = require("./_twitch");
const { proxiedImage } = require("./_img");

// The public badge JSON needs no ITZon credentials or client-side requests.
async function itzonStatus() {
  const response = await fetch(
    `https://itzon.tv/api/public/v1/badge/${encodeURIComponent(CHANNEL_LOGIN)}.json`,
    { signal: AbortSignal.timeout(4000) }
  );
  if (!response.ok) throw new Error("Badge unavailable");
  const badge = await response.json();
  if (typeof badge.live !== "boolean") throw new Error("Invalid badge");
  return badge.live;
}

module.exports = async (req, res) => {
  try {
    const [it, tw] = await Promise.allSettled([
      itzonStatus(), twitchFetch(`/streams?user_login=${CHANNEL_LOGIN}`)
    ]);
    const itzon = it.status === "fulfilled" ? it.value : null;
    const streams = tw.status === "fulfilled" ? tw.value?.data : null;
    const twitch = Array.isArray(streams) ? streams.length > 0 : null;
    if (itzon === null && twitch === null) throw new Error("Both providers unavailable");
    const stream = twitch ? streams[0] : null;

    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=30");
    res.status(200).json({
      live: itzon === true || twitch === true,
      sources: { itzon, twitch },
      title: stream ? stream.title : null,
      game: stream ? stream.game_name : null,
      viewers: stream ? stream.viewer_count : null,
      startedAt: stream ? stream.started_at : null,
      thumbnailUrl: stream
        ? proxiedImage(
            stream.thumbnail_url.replace("{width}", "640").replace("{height}", "360")
          )
        : null,
    });
  } catch (err) {
    // Log the detail server-side; don't echo upstream error bodies to clients.
    console.error("live endpoint failed:", err);
    res.status(500).json({ error: "Unable to fetch live status" });
  }
};
