const { getBroadcasterId, twitchFetch } = require("./_twitch");
const { proxiedImage } = require("./_img");

// The three windows the page offers. The range arrives from the query string,
// so it selects a row from this table rather than being turned into a date --
// nothing a caller sends ever reaches the Twitch URL except by matching a key
// here. Anything else is a 400 rather than a guess.
const RANGES = {
  "7d": 7,
  "30d": 30,
  all: null,
};

const DAY_MS = 86400000;

module.exports = async (req, res) => {
  const key = (req.query && req.query.range) || "30d";
  if (!Object.prototype.hasOwnProperty.call(RANGES, key)) {
    res.status(400).json({ error: "Bad request" });
    return;
  }

  try {
    const broadcasterId = await getBroadcasterId();

    // Twitch returns clips for a broadcaster ordered by view count, so the
    // first twelve are the top twelve for the window.
    let path = `/clips?broadcaster_id=${broadcasterId}&first=12`;

    const days = RANGES[key];
    if (days !== null) {
      const now = Date.now();
      const startedAt = new Date(now - days * DAY_MS).toISOString();
      const endedAt = new Date(now).toISOString();
      // ended_at is not optional in practice: given started_at alone, Twitch
      // ends the window one week later, which would quietly turn the 30-day
      // view into the seven-day one.
      path +=
        `&started_at=${encodeURIComponent(startedAt)}` +
        `&ended_at=${encodeURIComponent(endedAt)}`;
    }

    const data = await twitchFetch(path);

    const clips = (data.data || []).map((c) => ({
      id: c.id,
      title: c.title,
      createdAt: c.created_at,
      // Seconds, and fractional -- not the "1h2m3s" string the VOD endpoint
      // returns, so the page formats the two separately.
      duration: c.duration,
      viewCount: c.view_count,
      creator: c.creator_name,
      // Null when Twitch serves a thumbnail host the proxy does not know, in
      // which case the card draws its placeholder instead of a broken image.
      thumbnailUrl: proxiedImage(c.thumbnail_url),
      url: c.url,
    }));

    // Shorter than the VOD window: view counts move while a clip is being
    // passed around, and the ordering depends on them.
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=120");
    res.status(200).json({ clips });
  } catch (err) {
    // Log the detail server-side; don't echo upstream error bodies to clients.
    console.error("clips endpoint failed:", err);
    res.status(500).json({ error: "Unable to fetch clips" });
  }
};
