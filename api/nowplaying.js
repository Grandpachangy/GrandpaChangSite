// Reads the "now playing" track from Last.fm. Scrobblers report the current
// track there, so this covers Spotify (native scrobbling) and YouTube /
// YouTube Music (via a scrobbler extension) through one endpoint.
// Reading public scrobbles needs only an API key -- no OAuth.
//
// Last.fm answers "what" well and "is it still playing" badly: an announced
// track cannot be retracted, so a paused one keeps reading as playing until the
// entry expires by itself. Web Scrobbler's webhook covers that where it is set
// up (api/scrobbler-hook.js), and where it is not this behaves exactly as it
// always has.

const { readPlayState } = require("./_playstate");
const { proxiedImage } = require("./_img");

// Everything echoed back to a caller goes through this first.
//
// Last.fm's own error messages do not quote the key, but a network-level
// failure can carry the request URL, and the key is a query parameter in it.
// One substitution is cheaper and safer than deciding case by case whether a
// given error string happens to be safe to repeat.
function redact(text, secret) {
  if (typeof text !== "string") return null;
  if (!secret) return text;
  return text.split(secret).join("[redacted]");
}

// Turns Last.fm's error number into the thing to actually do about it, because
// "error 10" and "error 6" look equally like a server problem from outside and
// only one of them is a thing on this end to fix.
function lastfmHint(status, code) {
  // The one that actually happened, on 2026-12-01. Last.fm put API reads
  // behind a Pro subscription and kept only scrobbling and auth free --
  // track.scrobble, track.updateNowPlaying, track.removeNowPlaying,
  // auth.getSession, auth.getToken, auth.getMobileSession. user.getrecenttracks
  // is not among them, so this endpoint stopped being answerable for free.
  //
  // Worth naming precisely, because every outward sign points the wrong way:
  // scrobbling keeps working, the key is still valid, the username is still
  // right, and nothing in the repo or in Vercel changed. Without this line the
  // hint fell through to "unrecognised" and the cause took a web search to
  // establish.
  if (code === 33) return "Last.fm requires an active Pro subscription on the account that owns LASTFM_API_KEY for this method (their API change of 1 December 2026). The key and username are fine; reading recent tracks is simply no longer free. Nothing to fix in Vercel -- either subscribe, or move the card to another source.";
  if (code === 10) return "LASTFM_API_KEY is not a valid key -- create a new one at last.fm/api/accounts and replace it in Vercel.";
  if (code === 26) return "LASTFM_API_KEY has been suspended by Last.fm -- replace it in Vercel.";
  if (code === 4 || code === 9) return "Last.fm rejected the credentials -- check LASTFM_API_KEY in Vercel.";
  if (code === 6 || code === 7) return "LASTFM_USER does not name a Last.fm account -- check it in Vercel.";
  if (code === 29) return "Rate limited by Last.fm. Nothing to change; it clears by itself.";
  if (code === 11 || code === 16 || code === 8) return "Last.fm reports a problem on its own side. Nothing to change here.";
  if (status >= 500) return "Last.fm returned a server error. Nothing to change here.";
  return "Unrecognised Last.fm response. The status and error number above are the whole of what it said.";
}

module.exports = async (req, res) => {
  const user = process.env.LASTFM_USER;
  const apiKey = process.env.LASTFM_API_KEY;
  const wantsDiag = Boolean(req.query && req.query.diag);

  // Not configured yet: report it plainly so the widget stays hidden rather
  // than surfacing an error to visitors.
  if (!user || !apiKey) {
    if (wantsDiag) {
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        configured: false,
        playing: false,
        // Which one is missing, rather than only "something is". Booleans, so
        // the answer says nothing about the values themselves.
        diag: { hasUser: Boolean(user), hasApiKey: Boolean(apiKey) },
      });
      return;
    }
    res.setHeader("Cache-Control", "s-maxage=60");
    res.status(200).json({ configured: false, playing: false });
    return;
  }

  // One shape for every way Last.fm can refuse, so a failure reported from the
  // status code and one reported from the body read identically.
  const sendFailureDiag = (status, code, message) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      configured: true,
      diag: {
        lastfmStatus: status,
        lastfmError: typeof code === "number" ? code : null,
        lastfmMessage: redact(message, apiKey),
        hint: lastfmHint(status, typeof code === "number" ? code : null),
      },
    });
  };

  try {
    const url =
      "https://ws.audioscrobbler.com/2.0/" +
      "?method=user.getrecenttracks" +
      `&user=${encodeURIComponent(user)}` +
      `&api_key=${encodeURIComponent(apiKey)}` +
      // Three, so that when a pause overrides a still-live now-playing entry
      // there is a real, dated scrobble behind it to show instead.
      "&format=json&limit=3";

    const response = await fetch(url);
    if (!response.ok) {
      // A rejected request used to throw straight into the catch, which
      // answered every cause with the same opaque 500 -- diag included. So the
      // one tool for working out what was wrong was disabled by the fault it
      // existed to diagnose, and the only way to tell a revoked key from a
      // wrong username was to guess.
      //
      // Last.fm names the reason in the body: error 10 for an invalid key, 6
      // for an unknown user, 29 for rate limiting. Reading it costs one parse
      // and only on the diag path.
      if (wantsDiag) {
        let lastfmError = null;
        let lastfmMessage = null;
        try {
          const body = await response.json();
          if (body && typeof body === "object") {
            lastfmError = typeof body.error === "number" ? body.error : null;
            lastfmMessage = body.message;
          }
        } catch (parseErr) {
          // A non-JSON body (an HTML error page from a proxy, say). The status
          // code is still the answer, so report that and say nothing more.
        }
        sendFailureDiag(response.status, lastfmError, lastfmMessage);
        return;
      }
      throw new Error(`Last.fm request failed: ${response.status}`);
    }

    const data = await response.json();

    // Last.fm does not always put a refusal in the status code. The Pro paywall
    // in particular has been reported arriving as HTTP 200 with the error in
    // the body, and checking only response.ok let that variant through to the
    // "nothing scrobbled" branch below: the card was hidden, nothing was
    // logged, and diag cheerfully reported a healthy 200. A failure that
    // presents as success is the worst shape of all -- and it is the shape this
    // endpoint would have taken had Last.fm chosen a different status code.
    if (data && typeof data.error === "number") {
      if (wantsDiag) {
        sendFailureDiag(response.status, data.error, data.message);
        return;
      }
      throw new Error(
        `Last.fm returned error ${data.error} with HTTP ${response.status}`
      );
    }

    const tracks =
      data && data.recenttracks && data.recenttracks.track
        ? [].concat(data.recenttracks.track)
        : [];

    res.setHeader("Cache-Control", "s-maxage=5, stale-while-revalidate=10");

    const nowPlaying = tracks.find(
      (t) => t["@attr"] && t["@attr"].nowplaying === "true"
    );
    const lastScrobble = tracks.find((t) => t.date && t.date.uts);

    // Skipped when there is plainly nothing going on, because a lookup on every
    // revalidation around the clock would run past the free tier's command
    // budget. "Plainly nothing" has to mean more than "Last.fm reports nothing
    // playing", though: after a pause Last.fm's entry expires and is never
    // re-announced, so a resumed track has no entry at all -- and gating on one
    // meant the signal that could have switched the card back on was never
    // read. A recent scrobble is the wider net.
    //
    // Three hours, not one. An hour was still too tight for long content: a
    // mix scrobbles once a few minutes in and then says nothing, so pausing and
    // resuming seventy minutes later left the last scrobble outside the window,
    // the signal unread, and the card stuck on "last played" for the rest of
    // it. Three hours clears any plausible single track while still making no
    // reads at all on a site nobody has listened to in a while, which is what
    // the budget actually depends on.
    const SESSION_WINDOW_MS = 3 * 60 * 60 * 1000;
    const scrobbleAgeMs = lastScrobble
      ? Date.now() - Number(lastScrobble.date.uts) * 1000
      : null;
    const maybeListening =
      Boolean(nowPlaying) ||
      (scrobbleAgeMs !== null && scrobbleAgeMs < SESSION_WINDOW_MS);
    const live = maybeListening || wantsDiag ? await readPlayState() : null;

    // The same track either way -- pausing changes the label, not the subject.
    // Falling back to the previous scrobble when paused named the wrong song:
    // the track just paused has not been scrobbled yet, since Last.fm only
    // records one partway through, so the card announced whatever came before
    // it. Last.fm's now-playing entry is the track that was actually paused,
    // and it carries the artwork and link that the webhook's plain text does
    // not.
    const track = nowPlaying || lastScrobble;

    // Does the signal refer to the track being shown? Both directions need this
    // and for the same reason: an event is about one track and says nothing
    // about a different one.
    const sameTrack = Boolean(
      live &&
        live.title &&
        track &&
        track.name &&
        live.title.trim().toLowerCase() === track.name.trim().toLowerCase()
    );

    // A pause silences only the track it was about. Without this it silenced
    // everything for the twelve hours of STATE_TTL_SEC: pause YouTube at night,
    // put music on from a phone or a browser without the extension the next
    // morning, and the card insisted it was still paused and dated itself from
    // the old pause. The playing direction already had this guard; the pause
    // direction is where it was actually load-bearing.
    const paused = Boolean(live && live.state === "paused" && sameTrack);

    if (wantsDiag) {
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        configured: true,
        diag: {
          lastfmStatus: response.status,
          lastfmSaysPlaying: Boolean(nowPlaying),
          webhookSignal: live ? live.state : null,
          webhookEvent: live ? live.event : null,
          webhookAgeSec: live ? Math.round((Date.now() - live.at) / 1000) : null,
          overrodeToPaused: paused && Boolean(nowPlaying),
          webhookTitle: live ? live.title : null,
          webhookArtist: live ? live.artist : null,
          lastfmTitle: (nowPlaying || lastScrobble || {}).name || null,
        },
      });
      return;
    }

    // Nothing scrobbled at all: nothing to show either way.
    if (!track) {
      res.status(200).json({ configured: true, playing: false, track: null });
      return;
    }

    // Switching the card on from the signal, not only off.
    //
    // The original rule was off-only, on the grounds that naming a track before
    // Last.fm knew about it meant naming the previous one. That turned out to
    // strand a resumed track: Last.fm's entry expires during the pause and Web
    // Scrobbler never re-announces it, so nothing could put the card back.
    //
    // Naming is not the problem it was, because the event carries the title.
    // The card is only switched on when that title matches the track about to
    // be shown -- Last.fm is still the one naming it, and the signal only
    // confirms that this is what is running. A mismatch falls through to off,
    // which is the safe direction.
    //
    // Five minutes, measured rather than picked. Closing the tab sends no event
    // at all -- twenty-four samples across a close, every one still the
    // `nowplaying` from when the track started -- so the only thing bounding a
    // closed browser is how long this stays believable. At thirty minutes it
    // would have out-lived Last.fm's own entry, which expires in about the
    // length of the track, and made the card worse than before any of this.
    //
    // Five is enough for what switching on is actually for: a track resumed
    // after a pause, where Last.fm's entry expired during the pause and the
    // remaining play time is minutes. It is not needed for long content, where
    // Last.fm's entry lasts the length of the track and covers it anyway.
    //
    // The cost is a long track resumed near its start reverting to "last
    // played" while it is still running. That is the direction to fail in:
    // claiming music is playing when it stopped is the complaint this exists
    // to answer.
    const SIGNAL_FRESH_MS = 5 * 60 * 1000;
    const signalSaysPlaying =
      live &&
      live.state === "playing" &&
      Date.now() - live.at < SIGNAL_FRESH_MS &&
      sameTrack;

    const isNowPlaying =
      !paused &&
      (Boolean(track["@attr"] && track["@attr"].nowplaying === "true") ||
        Boolean(signalSaysPlaying));

    const images = Array.isArray(track.image) ? track.image : [];
    const preferred =
      images.find((i) => i.size === "large") ||
      images.find((i) => i.size === "medium") ||
      images[images.length - 1] ||
      {};
    const art = typeof preferred["#text"] === "string" ? preferred["#text"] : "";

    // A scrobble carries its own timestamp. A now-playing entry does not -- so
    // when one is being shown as paused, the moment the pause was reported is
    // the honest answer for "when", and it is the one the viewer means anyway.
    const playedAt =
      track.date && track.date.uts
        ? Number(track.date.uts)
        : paused && live && live.at
          ? Math.floor(live.at / 1000)
          : null;

    // The most recent track is returned either way; `playing` says whether it
    // is live right now or the last thing scrobbled.
    res.status(200).json({
      configured: true,
      playing: isNowPlaying,
      title: track.name || "",
      artist: (track.artist && track.artist["#text"]) || "",
      album: (track.album && track.album["#text"]) || "",
      // Only pass through http(s) art URLs.
      // Proxied, so album art does not reach out to Last.fm's CDN from the
      // visitor's browser. An unrecognised host yields null and no image.
      art: proxiedImage(art),
      url: /^https?:\/\//i.test(track.url || "") ? track.url : null,
      playedAt: isNowPlaying ? null : playedAt,
    });
  } catch (err) {
    console.error("nowplaying endpoint failed:", err);
    // Nothing to send if the reply already went out -- setting a header or a
    // status over the top of one the caller has had throws, and would turn a
    // served response into a failed one.
    if (res.headersSent) return;
    // The other half of the same gap: a request that never gets a response at
    // all -- DNS, a timeout, a malformed body -- also landed here and also came
    // back as a bare 500. Diag reports it instead, redacted, so "the key is
    // wrong" and "Last.fm was unreachable" stop looking identical from outside.
    if (wantsDiag) {
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({
        configured: true,
        diag: {
          lastfmStatus: null,
          failure: redact(err && err.message ? err.message : String(err), apiKey),
          hint: "The request to Last.fm did not complete. Not a key problem -- a key problem answers with a status code.",
        },
      });
      return;
    }
    res.status(500).json({ error: "Unable to fetch now playing" });
  }
};
