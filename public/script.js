const CHANNEL = "grandpachang";
const LIVE_POLL_MS = 60 * 1000;

const parentHost = window.location.hostname || "localhost";

// ---------------------------------------------------------------------------
// Rendering tier
//
// The animated backdrop ships off. It is a live drawing -- some four thousand
// SVG elements over the plate, a dozen of its groups turning, drifting or
// twinkling at once -- and that is worth having only if you want it, so the
// still plate is simply what everyone gets and the settings panel turns the
// drawing on.
//
// `perf-lite` is the flag for "still", and the inline script in <head> has
// already put it on <html> before the first paint; this file only records what
// future visits should do and tells sky.js when the answer changes.
// ---------------------------------------------------------------------------
// An explicit choice, kept forever. Absent means "use the default".
const PERF_CHOICE_KEY = "perf:choice";
// Written by sky.js's governor, read here and by the inline head script. Not a
// preference: it is the rung this machine measured itself onto.
const PERF_TIER_KEY = "perf:rung";
// When that rung was measured. The head script probes a rung nothing has
// confirmed in a week one step back up, so clearing the rung has to clear the
// date with it -- a date left behind with no rung is read as a rung that was
// just confirmed.
const PERF_TIER_AT_KEY = "perf:rung:at";
// Two superseded keys. They are cleared by ?lite=auto and never read: the
// verdicts they hold were measured against an animation throttled to twelve
// frames a second, so they describe a page that is no longer served.
const STALE_TIER_KEYS = ["perf:flat", "perf:tier", "perf:tier:at"];

function savedTier() {
  try {
    const t = parseInt(localStorage.getItem(PERF_TIER_KEY), 10);
    if (t >= 0 && t <= 4) return t;
  } catch (err) {
    /* No storage: sky.js measures again once the overlay is up. */
  }
  return 0;
}

const perfParam = new URLSearchParams(location.search).get("lite");

function isPerfLite() {
  return document.documentElement.classList.contains("perf-lite");
}

function setPerfLite(on) {
  document.documentElement.classList.toggle("perf-lite", on);
  // perf-flat is the blur tier, and perf-lite is its floor: still has always
  // been flat. Above that floor it belongs to the machine rather than to the
  // visitor, so switching the motion back on must not switch the blur back on
  // for one that has already measured itself and said it cannot afford it.
  // Rung 1 and above drop the blur, and perf-lite is that rung's floor: still
  // has always been flat. Above the floor the rung belongs to the machine
  // rather than to the visitor, so switching the motion back on must not switch
  // the blur back on for one that has already measured itself and said no.
  const tier = on ? 0 : savedTier();
  document.documentElement.classList.toggle("perf-flat", on || tier >= 1);
  document.documentElement.classList.toggle("perf-calm", !on && tier >= 2);
  document.documentElement.classList.toggle("perf-bare", !on && tier >= 3);
  // The switch is inverted against this flag: it offers the animated
  // background, which is precisely what the still tier takes away.
  const toggle = document.getElementById("effects-toggle");
  if (toggle) toggle.checked = !on;
  // sky.js owns the overlay itself -- fetching it, or taking it out again and
  // putting the whole picture back into the plate. It reads the class, so this
  // has to come after the toggle above.
  // `true`: this function is only ever reached from the switch, so it always
  // represents the visitor asking rather than the page deciding.
  if (window.CelestialSky) window.CelestialSky.sync(true);
}

// The class itself is applied by the inline script in <head>, before anything
// paints; this only records what future visits should do. ?lite=auto clears the
// choice, which returns the visitor to the still default.
(function persistPerfChoice() {
  try {
    if (perfParam === "1" || perfParam === "0") {
      localStorage.setItem(PERF_CHOICE_KEY, perfParam);
    } else if (perfParam === "auto") {
      localStorage.removeItem(PERF_CHOICE_KEY);
      // The machine's blur verdict goes with it. It is a measurement, and
      // measurements go stale -- a new graphics driver, or simply a better
      // machine than the one that was measured. ?lite=auto is the way back.
      localStorage.removeItem(PERF_TIER_KEY);
      localStorage.removeItem(PERF_TIER_AT_KEY);
      STALE_TIER_KEYS.forEach(function (k) { localStorage.removeItem(k); });
      // Not a bare remove: perf-lite is the first rung's floor, so clearing the
      // machine's rung drops the class only if the visitor is not sitting in
      // the still tier, which has always been flat and must stay that way.
      document.documentElement.classList.toggle("perf-flat", isPerfLite());
      document.documentElement.classList.remove("perf-calm");
      document.documentElement.classList.remove("perf-bare");
    }
  } catch (err) {
    /* Without storage the choice simply lasts for this page view. */
  }
})();

function readPerfChoice() {
  try {
    return localStorage.getItem(PERF_CHOICE_KEY);
  } catch (err) {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Consent for third-party embeds
//
// The player, the chat and the side stream are iframes served by itzon.tv and
// Twitch. Loading one sends the visitor's IP to that service and lets it set
// its own cookies, and it is this page loading them that causes it -- so the
// asking has to happen first, and an unanswered question means not loading.
//
// The choice itself is kept in localStorage. Storing it is what the visitor
// asked for by answering, and it is read by nobody else.
// ---------------------------------------------------------------------------
const CONSENT_KEY = "consent:embeds";
// Embeds turned on one at a time, from the panel that stands in for each.
// Separate from the answer above on purpose: agreeing to load the chat is not
// agreeing to load the stream player, and treating it as such -- which an
// earlier version did, by writing "granted" from the per-embed button -- turns
// a narrow yes into a blanket one the visitor never gave.
const EMBED_ALLOW_KEY = "consent:embeds:allowed";
const consentBar = document.getElementById("consent");

let sessionChoice;
function consentChoice() {
  if (sessionChoice) return sessionChoice;
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch (err) {
    // Private browsing can throw. Treat it as undecided, which loads nothing.
    return null;
  }
}

function embedsAllowed() {
  return consentChoice() === "granted";
}

function rememberConsent(value) {
  sessionChoice = value;
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch (err) {
    /* The choice then lasts for this page view, which is still the choice. */
  }
}

function allowedEmbedList() {
  try {
    const raw = JSON.parse(localStorage.getItem(EMBED_ALLOW_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch (err) {
    return [];
  }
}

// One embed, not all of them. A blanket yes covers everything; otherwise only
// what has been turned on individually.
const sessionGrants = new Set();
function embedAllowed(id) {
  return sessionGrants.has(id) || embedsAllowed() || allowedEmbedList().includes(id);
}

function allowEmbed(id) {
  sessionGrants.add(id);
  const list = allowedEmbedList();
  if (!list.includes(id)) list.push(id);
  try {
    localStorage.setItem(EMBED_ALLOW_KEY, JSON.stringify(list));
  } catch (err) {
    /* Lasts for this page view, which is still what was asked for. */
  }
}

// Added only once embeds are allowed. As <link> tags in the head these fired on
// page load and reached all three services before anyone had answered, which
// would have made the gate below decorative.
let warmedUp = false;
function warmUpEmbedHosts() {
  if (warmedUp || !embedsAllowed()) return;
  warmedUp = true;
  for (const host of [
    "https://itzon.tv",
    "https://player.twitch.tv",
    "https://static-cdn.jtvnw.net",
  ]) {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = host;
    document.head.appendChild(link);
  }
}

// Swapped in wherever an embed would have gone, so a declined visitor still
// sees what is there and can change their mind for that one thing without
// accepting everything.
function embedPlaceholder(label, buttonLabel, onLoad) {
  const box = document.createElement("div");
  box.className = "embed-gate";
  const text = document.createElement("p");
  text.className = "embed-gate__text";
  text.textContent = `${label} loads from a third party that sets its own cookies.`;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "embed-gate__btn";
  // Spelled out rather than derived from the label: lower-casing that turned
  // "Twitch chat" into "twitch chat".
  btn.textContent = buttonLabel;
  btn.addEventListener("click", () => {
    // Consent for this one embed, by the click that causes it to load.
    box.remove();
    onLoad();
  });
  box.append(text, btn);
  return box;
}

const consentListeners = [];
function onConsentChange(fn) {
  consentListeners.push(fn);
}

function applyConsent(value) {
  rememberConsent(value);
  if (consentBar) consentBar.hidden = true;
  if (value === "granted") warmUpEmbedHosts();
  for (const fn of consentListeners) fn(embedsAllowed());
}

if (consentBar) {
  const accept = document.getElementById("consent-accept");
  const reject = document.getElementById("consent-reject");
  const reopen = document.getElementById("consent-reopen");
  if (accept) accept.addEventListener("click", () => applyConsent("granted"));
  if (reject) reject.addEventListener("click", () => applyConsent("denied"));
  if (reopen) {
    reopen.addEventListener("click", () => {
      consentBar.hidden = false;
      consentBar.scrollIntoView({ block: "nearest" });
    });
  }
  // Only asked when it has not been answered. Re-asking someone who declined
  // is the nagging that makes these things worthless.
  if (consentChoice() === null) consentBar.hidden = false;
  else if (embedsAllowed()) warmUpEmbedHosts();
}

// Keeping the live state in the tab title means a pinned or background tab
// shows it without being switched to.
const BASE_TITLE = document.title;
function setTitleLive(isLive) {
  const wanted = isLive ? `\u{1F534} LIVE \u00B7 ${BASE_TITLE}` : BASE_TITLE;
  if (document.title !== wanted) document.title = wanted;
}

const liveBanner = document.getElementById("live-banner");
const liveTitleEl = document.getElementById("live-title");
const liveViewersEl = document.getElementById("live-viewers");
const liveMetaEl = document.getElementById("live-meta");
const livePlayerSection = document.getElementById("live-player-section");
const offlinePanel = document.getElementById("offline-panel");
const livePlayerFrame = document.getElementById("live-player");
const liveChatFrame = document.getElementById("live-chat");

const vodsStatus = document.getElementById("vods-status");
const vodsGrid = document.getElementById("vods-grid");
const vodsPrev = document.getElementById("vods-prev");
const vodsNext = document.getElementById("vods-next");

const playerFrame = document.getElementById("player-frame");
const playerPlaceholder = document.getElementById("player-placeholder");
const popoutToggle = document.getElementById("popout-toggle");
const popoutRestore = document.getElementById("popout-restore");

let isLiveEmbedded = false;
let isPoppedOut = false;

function setPoppedOut(poppedOut) {
  isPoppedOut = poppedOut;
  playerFrame.classList.toggle("is-popped-out", poppedOut);
  playerPlaceholder.classList.toggle("is-hidden", !poppedOut);
  popoutToggle.textContent = poppedOut ? "⤡" : "⤢";
  popoutToggle.title = poppedOut ? "Return player" : "Pop out player";
}

popoutToggle.addEventListener("click", () => setPoppedOut(!isPoppedOut));
popoutRestore.addEventListener("click", () => setPoppedOut(false));

// Fullscreen, driven from here against the frame we own. The embed's native
// controls (see controls=1 in showLivePlayer) carry a fullscreen button of
// their own now, but it fullscreens the iframe alone -- this one takes the
// whole player frame, so the pop-out and side-stream buttons come with it.
const fullscreenToggle = document.getElementById("fullscreen-toggle");

function currentFullscreenEl() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function requestFullscreen(el) {
  if (el.requestFullscreen) return el.requestFullscreen();
  if (el.webkitRequestFullscreen) return Promise.resolve(el.webkitRequestFullscreen());
  return Promise.reject(new Error("Fullscreen not supported"));
}

function exitFullscreen() {
  if (document.exitFullscreen) return document.exitFullscreen();
  if (document.webkitExitFullscreen) return Promise.resolve(document.webkitExitFullscreen());
}

// iPhone Safari has no element fullscreen at all -- only a <video> can go
// fullscreen there, through webkitEnterFullscreen, and the video in question
// belongs to a cross-origin iframe we cannot reach into. The button used to be
// hidden outright in that case, so on a phone there was simply no way to
// fill the screen. It now falls back to sizing the player to the viewport
// ourselves, which is not the real thing but is the thing people wanted.
const PSEUDO_FULLSCREEN = "is-pseudo-fullscreen";

function pseudoFullscreenOn() {
  return playerFrame.classList.contains(PSEUDO_FULLSCREEN);
}

function enterPseudoFullscreen() {
  playerFrame.classList.add(PSEUDO_FULLSCREEN);
  // Marks the page as well as the player, because the fixed overlays that have
  // to get out of the way -- the League tab, the now-playing card, the scroll
  // bar -- are nowhere near the player in the document and each sits above it
  // in the stacking order. Real fullscreen hides everything else by definition;
  // this has to be told.
  document.body.classList.add("has-pseudo-fullscreen");
  // Stops the page scrolling behind a player that now covers it.
  document.body.style.overflow = "hidden";
  syncFullscreenButton();
}

function exitPseudoFullscreen() {
  playerFrame.classList.remove(PSEUDO_FULLSCREEN);
  document.body.classList.remove("has-pseudo-fullscreen");
  document.body.style.overflow = "";
  syncFullscreenButton();
}

// Either kind counts: the button, the double-click zone and Escape all have to
// agree about whether the player is currently filling the screen.
function fullscreenActive() {
  return Boolean(currentFullscreenEl()) || pseudoFullscreenOn();
}

function syncFullscreenButton() {
  const on = fullscreenActive();
  fullscreenToggle.classList.toggle("is-active", on);
  fullscreenToggle.title = on ? "Exit fullscreen" : "Fullscreen";
  fullscreenToggle.setAttribute("aria-label", fullscreenToggle.title);
}

// Browsers differ on which element they'll accept, so try the frame we own
// first and fall back to the iframe itself before reporting failure.
async function enterFullscreen() {
  const targets = [
    ["player frame", playerFrame],
    ["player iframe", livePlayerFrame],
  ];
  const failures = [];

  for (const [label, el] of targets) {
    if (!el) continue;
    try {
      await requestFullscreen(el);
      return true;
    } catch (err) {
      failures.push(`${label}: ${err.name || "Error"} — ${err.message || "no detail"}`);
    }
  }

  // Every real failure ends up here, and they are not worth telling apart: an
  // iPhone with no element fullscreen, an Android refusing the request, a
  // permissions policy, an embedded context. Reported as "blocked" it left
  // people on a phone with no way to fill the screen at all. Sizing the player
  // to the viewport ourselves works in all of those cases, because it asks the
  // browser for nothing.
  console.info("Native fullscreen unavailable, using the fallback:", failures);
  enterPseudoFullscreen();
  return true;
}

function toggleFullscreen() {
  if (fullscreenActive()) {
    if (currentFullscreenEl()) exitFullscreen();
    else exitPseudoFullscreen();
    return;
  }
  // Fullscreen always goes from the docked frame, never the floating one.
  if (isPoppedOut) setPoppedOut(false);
  enterFullscreen();
}

// Escape leaves the fallback, as it would leave the real thing. The browser
// handles that itself for native fullscreen; nothing does for ours.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && pseudoFullscreenOn()) exitPseudoFullscreen();
});

fullscreenToggle.addEventListener("click", toggleFullscreen);

// Double-click the video to toggle fullscreen, as most video players do.
document.querySelectorAll(".player-dblzone").forEach((zone) => {
  zone.addEventListener("dblclick", toggleFullscreen);
});

document.addEventListener("fullscreenchange", syncFullscreenButton);
document.addEventListener("webkitfullscreenchange", syncFullscreenButton);

// Side stream: the Twitch player in a small floating window, running
// alongside the main itzon.tv player. Muted by default so it doesn't fight
// the main player for audio; viewers can unmute it in the player itself.
const sidestream = document.getElementById("sidestream");
const sidestreamFrame = document.getElementById("sidestream-frame");
const sidestreamToggle = document.getElementById("sidestream-toggle");
const sidestreamClose = document.getElementById("sidestream-close");

let isSidestreamOpen = false;

function setSidestream(open) {
  isSidestreamOpen = open;
  sidestream.classList.toggle("is-hidden", !open);
  sidestreamToggle.classList.toggle("is-active", open);
  // Only hold a connection while it's actually on screen.
  // Opening this is a deliberate click, but it is still Twitch being contacted,
  // so it waits on the same answer as the others.
  if (open && !embedAllowed("sidestream")) {
    sidestreamFrame.src = "about:blank";
    if (!sidestreamFrame.parentElement.querySelector(".embed-gate")) {
      sidestreamFrame.parentElement.appendChild(
        embedPlaceholder("The side stream", "Load the side stream", () => {
          allowEmbed("sidestream");
          warmUpEmbedHosts();
          setSidestream(true);
        })
      );
    }
    syncDockHeight();
    return;
  }
  sidestreamFrame.parentElement.querySelector(".embed-gate")?.remove();

  sidestreamFrame.src = open
    ? `https://player.twitch.tv/?channel=${CHANNEL}&parent=${parentHost}&muted=true`
    : "about:blank";
  syncDockHeight();
}

sidestreamToggle.addEventListener("click", () => setSidestream(!isSidestreamOpen));
sidestreamClose.addEventListener("click", () => setSidestream(false));

// ?preview forces the live layout without an actual broadcast, so the player
// controls can be exercised while offline. Only active when the param is
// present, so normal visitors are unaffected.
const previewMode = new URLSearchParams(location.search).has("preview");

const switchSource = document.getElementById("source-switch");
const streamTools = document.getElementById("stream-tools");
const streamControls = playerFrame.querySelector(".player-controls");
// The optional player publishes its API only after successful initialization.
// A failed request or broken script must leave live streams and Twitch cards usable.
const recordings = window.grandpaRecordings ?? {
  active: false,
  list: () => [],
  play: () => false,
  close() {}
};
const availability = { itzon: null, twitch: null };
const lastConfirmed = { itzon: 0, twitch: 0 };
const LIVE_GRACE_MS = 3 * LIVE_POLL_MS;
let preferred = null;
let currentSource = null;
let checking = false;

function stopStreams() {
  if (isLiveEmbedded) livePlayerFrame.src = "about:blank";
  playerFrame.querySelector(".embed-gate")?.remove();
  isLiveEmbedded = false;
  currentSource = null;
  setPoppedOut(false);
  if (isSidestreamOpen) setSidestream(false);
  streamTools.replaceChildren();
  playerFrame.prepend(streamControls);
  if (pseudoFullscreenOn()) exitPseudoFullscreen();
}

switchSource.onclick = () => {
  preferred = currentSource === "itzon" ? "twitch" : "itzon";
  showLivePlayer();
};

function showLivePlayer() {
  if (recordings.active) return;
  const { itzon, twitch } = availability;
  const source = preferred && availability[preferred] ? preferred :
    itzon ? "itzon" : twitch ? "twitch" : null;
  if (currentSource !== source) stopStreams();
  offlinePanel.classList.toggle("is-hidden", !!source);
  livePlayerSection.classList.toggle("is-hidden", !source);
  if (!source) return;

  currentSource = source;
  const primary = source === "itzon";
  const name = primary ? "ITZon" : "Twitch";
  switchSource.hidden = !(itzon && twitch);
  switchSource.textContent = primary ? "Switch to Twitch" : "Switch to ITZon";
  sidestreamToggle.hidden = !primary || !twitch;
  if (sidestreamToggle.hidden && isSidestreamOpen) setSidestream(false);
  // Keep the Twitch iframe clear of our controls and double-click overlay.
  playerFrame.querySelector(".player-dblzone").hidden = !primary;
  if (!primary && streamControls.parentNode !== streamTools) streamTools.append(streamControls);
  if (isLiveEmbedded) return;

  const grant = primary ? "player" : "twitch-main";
  // A source change already removed the previous gate in stopStreams().
  // Leave this button mounted across polls so keyboard focus stays put.
  const gate = playerFrame.querySelector(".embed-gate");
  if (!embedAllowed(grant)) {
    if (gate) return;
    playerFrame.append(embedPlaceholder(name, "Load " + name, () => {
      allowEmbed(grant);
      showLivePlayer();
    }));
    return;
  }
  gate?.remove();
  livePlayerFrame.title = name + " live stream";
  livePlayerFrame.src = primary
    ? `https://itzon.tv/embed/${CHANNEL}?controls=1`
    : `https://player.twitch.tv/?channel=${CHANNEL}&parent=${parentHost}`;
  isLiveEmbedded = true;
}

// Age each provider independently, including when the entire request fails.
// Explicit offline responses take effect immediately.
function applyLiveStatus(data, now = Date.now()) {
  const sources = data.sources ?? { itzon: data.live, twitch: data.live };
  for (const key of Object.keys(availability)) {
    if (typeof sources[key] === "boolean") {
      availability[key] = sources[key];
      lastConfirmed[key] = now;
    } else if (now - lastConfirmed[key] >= LIVE_GRACE_MS) {
      availability[key] = null;
    }
  }
  if (preferred && !availability[preferred]) preferred = null;
  const live = Boolean(availability.itzon || availability.twitch);
  setTitleLive(live);
  liveBanner.classList.toggle("is-hidden", !live);
  if (live && (sources.itzon != null || sources.twitch != null)) {
    liveTitleEl.textContent = data.title || (availability.itzon ? "Live on ITZon" : "Live on Twitch");
    liveViewersEl.textContent = data.viewers ? data.viewers.toLocaleString() + " watching on Twitch" : "";
    liveMetaEl.textContent = [data.game, uptimeFrom(data.startedAt)].filter(Boolean).join(" · ");
  }
  showLivePlayer();
}

async function checkLive() {
  if (checking) return;
  if (previewMode) {
    applyLiveStatus({ sources: { itzon: true, twitch: true }, title: "Preview mode — showing the live layout, not actually live" });
    return;
  }
  checking = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  let data;
  try {
    const res = await fetch("/api/live", { signal: controller.signal });
    if (!res.ok) throw new Error("Live status unavailable");
    data = await res.json();
  } catch (err) {
    console.error("Live check failed:", err);
  } finally {
    clearTimeout(timeout);
    checking = false;
  }
  applyLiveStatus(data ?? {});
}

/* "up 2h 14m" from the stream's start time. Twitch gives an ISO timestamp and
   the visitor's clock is the only other input, so a machine running a few
   minutes fast would otherwise be told the stream has been up for -3m. */
function uptimeFrom(iso) {
  const started = Date.parse(iso || "");
  if (!Number.isFinite(started)) return "";
  const mins = Math.floor((Date.now() - started) / 60000);
  if (mins < 1) return "just started";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `up ${h}h ${m}m` : `up ${m}m`;
}

function formatDuration(iso) {
  const match = iso.match(/(\d+h)?(\d+m)?(\d+s)?/);
  if (!match) return iso;
  const [, h, m] = match;
  if (h && m) return `${h.replace("h", "h ")}${m}`;
  if (h) return h;
  if (m) return m;
  return iso;
}

function timeAgo(dateStr) {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months > 1 ? "s" : ""} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years > 1 ? "s" : ""} ago`;
}

// ---------- VODs and clips ----------
// Both feeds draw the same cards into the same carousel. Which one is showing
// is state rather than two chunks of markup, so the arrows, the scroll maths
// and the click-to-play below are written once.
let mediaMode = "vods";
let clipRange = "30d";

// Answers are kept for the page view. Switching VODs -> Clips -> VODs is a
// cheap thing to do and should not be three requests, and clip ordering is
// settled at the edge anyway.
let vodCache = null;
const clipCache = Object.create(null);

// A slow answer that arrives after the visitor has switched away must not
// paint over what they asked for instead.
let mediaToken = 0;

const mediaTitle = document.getElementById("media-title");
const mediaVodsBtn = document.getElementById("media-vods");
const mediaClipsBtn = document.getElementById("media-clips");
const clipRangeGroup = document.getElementById("clip-range");

const SKELETON_CARD = `
      <article class="vod-card vod-card--skeleton" aria-hidden="true">
        <div class="vod-card__player"></div>
        <div class="vod-card__body">
          <p class="vod-card__title">&nbsp;</p>
          <div class="vod-card__meta"><span>&nbsp;</span></div>
        </div>
      </article>`;

// Clip durations are seconds, not the "1h2m3s" string the VOD endpoint hands
// back, so they cannot share formatDuration.
function formatSeconds(total) {
  const secs = Math.max(0, Math.round(Number(total) || 0));
  const mins = Math.floor(secs / 60);
  return `${mins}:${String(secs % 60).padStart(2, "0")}`;
}

function formatCount(n) {
  const num = Number(n) || 0;
  if (num >= 1e6) return `${(num / 1e6).toFixed(num >= 1e7 ? 0 : 1)}M`;
  if (num >= 1e4) return `${Math.round(num / 1e3)}K`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
  return String(num);
}

// `attr` is the data attribute the click handler reads to decide which kind of
// embed to build. A card with no usable thumbnail keeps its placeholder rather
// than drawing a broken image.
function mediaCard({ attr, id, title, thumbnailUrl, meta, eager, share }) {
  const img = thumbnailUrl
    ? `<img
            src="${escapeHtml(thumbnailUrl)}"
            alt=""
            loading="${eager ? "eager" : "lazy"}"
            fetchpriority="${eager ? "high" : "auto"}"
          />`
    : "";
  return `
      <article class="vod-card">
        <div class="vod-card__player" ${attr}="${escapeHtml(id)}">
          ${img}
          <button type="button" class="vod-card__play" aria-label="Play ${escapeHtml(title)}">▶</button>
        </div>
        <div class="vod-card__body">
          <p class="vod-card__title">${escapeHtml(title)}</p>
          <div class="vod-card__meta">${meta}</div>
          ${share
            ? `<button type="button" class="vod-card__share" data-share-id="${escapeHtml(share)}"
                       aria-label="Copy a link to ${escapeHtml(title)}">Copy link</button>`
            : ""}
        </div>
      </article>
    `;
}

function vodCard(vod, i) {
  return mediaCard({
    attr: "data-video-id",
    id: vod.id,
    title: vod.title,
    thumbnailUrl: vod.thumbnailUrl,
    eager: i < 2,
    meta: `
            <span>${formatDuration(vod.duration)}</span>
            <span>&middot;</span>
            <span>${timeAgo(vod.publishedAt)}</span>`,
  });
}

function clipCard(clip, i) {
  // Views earn a clip its place in the row, so the number that did the ranking
  // is the one shown.
  return mediaCard({
    attr: "data-clip-id",
    id: clip.id,
    title: clip.title,
    thumbnailUrl: clip.thumbnailUrl,
    eager: i < 2,
    // Clips get a shareable page of their own at /clip/<id>; VODs do not, so
    // only these carry the button.
    share: clip.id,
    meta: `
            <span>${formatSeconds(clip.duration)}</span>
            <span>&middot;</span>
            <span>${formatCount(clip.viewCount)} views</span>
            <span>&middot;</span>
            <span>${timeAgo(clip.createdAt)}</span>`,
  });
}

async function fetchVods() {
  if (vodCache) return vodCache;
  const res = await fetch("/api/vods");
  // Without this a failed request reported "No VODs found yet", which is a
  // statement about the channel rather than about the request -- and the
  // catch below already has the right words for it.
  if (!res.ok) throw new Error(`vods endpoint returned ${res.status}`);
  const data = await res.json();
  vodCache = data.vods || [];
  return vodCache;
}

async function fetchClips(range) {
  if (clipCache[range]) return clipCache[range];
  const res = await fetch(`/api/clips?range=${encodeURIComponent(range)}`);
  if (!res.ok) throw new Error(`clips endpoint returned ${res.status}`);
  const data = await res.json();
  clipCache[range] = data.clips || [];
  return clipCache[range];
}

function emptyMessage(clips) {
  if (!clips) return "No VODs found yet.";
  return clipRange === "all"
    ? "No clips yet."
    : "No clips in this window — try a longer one.";
}

async function renderMedia() {
  const token = ++mediaToken;
  const clips = mediaMode === "clips";
  const cached = clips ? clipCache[clipRange] : vodCache;

  mediaTitle.textContent = clips ? "Top clips" : "Recent VODs";
  clipRangeGroup.hidden = !clips;
  vodsStatus.classList.add("is-hidden");

  // Only while something is actually being waited for; a cached switch should
  // not flash placeholders.
  if (!cached) {
    vodsGrid.innerHTML = SKELETON_CARD.repeat(3);
    vodsGrid.setAttribute("aria-busy", "true");
  }

  try {
    const own = recordings.list(clips, clipRange);
    let remote;
    try {
      remote = clips ? await fetchClips(clipRange) : await fetchVods();
    } catch (error) {
      if (!own.length) throw error;
      remote = [];
    }
    const items = [...own, ...remote];
    if (token !== mediaToken) return;

    if (items.length === 0) {
      vodsGrid.innerHTML = "";
      vodsStatus.textContent = emptyMessage(clips);
      vodsStatus.classList.remove("is-hidden");
      // An emptied row still has arrows, and they keep whatever state the last
      // populated row left them in. Reachable only since the two feeds began
      // sharing this carousel.
      updateVodsNav();
      return;
    }

    vodsGrid.innerHTML = items
      .map((item, i) => own.includes(item) ? mediaCard({
        attr: "data-recording", id: String(item.index), title: item.title,
        thumbnailUrl: item.poster, eager: i < 2, meta: escapeHtml(item.label || "GrandpaChang")
      }) : (clips ? clipCard(item, i) : vodCard(item, i)))
      .join("");
    // A new row starts at its beginning, whatever the last one was scrolled to.
    vodsGrid.scrollLeft = 0;
    updateVodsNav();
  } catch (err) {
    if (token !== mediaToken) return;
    vodsGrid.innerHTML = "";
    vodsStatus.textContent = clips
      ? "Couldn't load clips right now."
      : "Couldn't load VODs right now.";
    vodsStatus.classList.remove("is-hidden");
    updateVodsNav();
    console.error("media load failed:", err);
  } finally {
    if (token === mediaToken) vodsGrid.removeAttribute("aria-busy");
  }
}

// aria-pressed carries the state and the stylesheet selects on it, so there
// is no second class saying the same thing in a place that can drift.
function setPressed(btn, on) {
  btn.setAttribute("aria-pressed", on ? "true" : "false");
}

function setMediaMode(mode) {
  if (mediaMode === mode) return;
  mediaMode = mode;
  setPressed(mediaVodsBtn, mode === "vods");
  setPressed(mediaClipsBtn, mode === "clips");
  renderMedia();
}

if (mediaVodsBtn && mediaClipsBtn && clipRangeGroup) {
  mediaVodsBtn.addEventListener("click", () => setMediaMode("vods"));
  mediaClipsBtn.addEventListener("click", () => setMediaMode("clips"));

  clipRangeGroup.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-range]");
    if (!btn || btn.dataset.range === clipRange) return;
    clipRange = btn.dataset.range;
    for (const other of clipRangeGroup.querySelectorAll("[data-range]")) {
      setPressed(other, other === btn);
    }
    renderMedia();
  });
}

// Escapes quotes as well as angle brackets. The previous textContent/innerHTML
// trick left quotes intact, which let a title containing `"` break out of an
// attribute and inject event handlers.
function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* Copying a clip's own link.
   The card plays the clip in place, so there is no address to copy from the
   bar -- without this the per-clip pages exist and nobody can reach one. */
const shareResets = new WeakMap();

function flashShare(btn, text) {
  clearTimeout(shareResets.get(btn));
  btn.textContent = text;
  btn.classList.add("is-done");
  shareResets.set(btn, setTimeout(() => {
    btn.textContent = "Copy link";
    btn.classList.remove("is-done");
  }, 1600));
}

async function copyClipLink(btn) {
  const id = btn.dataset.shareId;
  if (!id) return;
  const url = `${location.origin}/clip/${encodeURIComponent(id)}`;
  try {
    await navigator.clipboard.writeText(url);
    flashShare(btn, "Copied");
  } catch (err) {
    // No clipboard, no permission, or an insecure context. Opening the page
    // is the honest fallback -- the address bar is a clipboard everyone has.
    window.open(url, "_blank", "noopener");
  }
}

vodsGrid.addEventListener("click", (e) => {
  const shareBtn = e.target.closest(".vod-card__share");
  if (shareBtn) {
    copyClipLink(shareBtn);
    return;
  }

  const playerEl = e.target.closest(".vod-card__player");
  if (!playerEl || playerEl.classList.contains("is-loaded")) return;

  // The click on a card is the consent for that one embed, the same bargain
  // the gate elsewhere offers: nothing is contacted until it is asked for.
  if (playerEl.hasAttribute("data-recording")) {
    if (!recordings.play(Number(playerEl.dataset.recording), showLivePlayer)) return;
    stopStreams();
    livePlayerSection.classList.add("is-hidden");
    offlinePanel.classList.add("is-hidden");
    return;
  }
  if (recordings.active) recordings.close();
  const { videoId, clipId } = playerEl.dataset;
  let src = "";
  if (videoId) {
    src = `https://player.twitch.tv/?video=${encodeURIComponent(videoId)}&parent=${parentHost}&autoplay=true`;
  } else if (clipId) {
    src = `https://clips.twitch.tv/embed?clip=${encodeURIComponent(clipId)}&parent=${parentHost}&autoplay=true`;
  } else {
    return;
  }

  playerEl.classList.add("is-loaded");
  playerEl.innerHTML = `
    <iframe
      src="${src}"
      allowfullscreen
      scrolling="no"
    ></iframe>
  `;
});

function updateVodsNav() {
  const maxScroll = vodsGrid.scrollWidth - vodsGrid.clientWidth;
  vodsPrev.disabled = vodsGrid.scrollLeft <= 4;
  vodsNext.disabled = vodsGrid.scrollLeft >= maxScroll - 4;
}

function scrollVods(direction) {
  vodsGrid.scrollBy({ left: direction * vodsGrid.clientWidth, behavior: "smooth" });
}

vodsPrev.addEventListener("click", () => scrollVods(-1));
vodsNext.addEventListener("click", () => scrollVods(1));
vodsGrid.addEventListener("scroll", updateVodsNav);
window.addEventListener("resize", updateVodsNav);

// Fall back to the gradient placeholder until an avatar file exists, so a
// missing public/avatar.jpg degrades quietly instead of showing a broken icon.
const aboutAvatar = document.getElementById("about-avatar");
const aboutAvatarImg = document.getElementById("about-avatar-img");
if (aboutAvatarImg) {
  const markMissing = () => aboutAvatar.classList.add("has-no-image");
  aboutAvatarImg.addEventListener("error", markMissing, { once: true });
  if (aboutAvatarImg.complete && aboutAvatarImg.naturalWidth === 0) markMissing();
}

// The now-playing card and the side stream are docked over the bottom-left
// corner, which is where the footer ends up once you scroll to the end of the
// page -- the copyright line was landing underneath them. Publishing the
// stack's height lets the footer reserve exactly that much room, and only
// while something is actually docked there.
const floatingStack = document.querySelector(".floating-stack");
function syncDockHeight() {
  if (!floatingStack) return;
  const h = floatingStack.getBoundingClientRect().height;
  document.documentElement.style.setProperty("--dock-h", `${Math.round(h)}px`);
}
// Called from the two places that dock or undock a card, plus on resize --
// the cards reflow with the viewport.
window.addEventListener("resize", syncDockHeight);
syncDockHeight();

// Now playing, via Last.fm. Falls back to the last scrobble when nothing is
// playing, and hides only when there is nothing to show at all.
//
// 10s. The endpoint caches for 5s at the edge, so the track can be up to about
// 15s behind rather than 25s. This is a Last.fm call, not a Riot one -- it has
// nothing to do with the rate budget that made the other intervals worth
// stretching, and the delay was the thing people actually noticed.
//
// The rest of the lag isn't ours: a scrobbler pushes "now playing" to Last.fm
// on its own schedule, which is where the first several seconds go.
const NOWPLAYING_POLL_MS = 10 * 1000;
const nowPlayingEl = document.getElementById("nowplaying");
const npArt = document.getElementById("np-art");
const npTitle = document.getElementById("np-title");
const npArtist = document.getElementById("np-artist");
const npLabel = document.getElementById("np-label");

// Compact relative time for the "last played" label.
function timeAgoShort(unixSeconds) {
  const mins = Math.floor((Date.now() / 1000 - unixSeconds) / 60);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
let nowPlayingTimer = null;
let nowPlayingStopped = false;

function startNowPlayingPolling() {
  if (nowPlayingStopped || nowPlayingTimer) return;
  nowPlayingTimer = setInterval(checkNowPlaying, NOWPLAYING_POLL_MS);
}

function stopNowPlayingPolling() {
  clearInterval(nowPlayingTimer);
  nowPlayingTimer = null;
}

async function checkNowPlaying() {
  try {
    const res = await fetch("/api/nowplaying");
    // A 500 body carries an `error`, no `title` -- which fell straight into the
    // "nothing ever scrobbled" branch below and hid the card. One bad poll made
    // the music disappear, and it stayed gone until a later poll happened to
    // succeed. Throwing here holds whatever is already on screen instead.
    if (!res.ok) throw new Error(`nowplaying endpoint returned ${res.status}`);
    const data = await res.json();

    // Credentials not set yet: stop polling rather than hammering the endpoint.
    if (data.configured === false) {
      nowPlayingEl.classList.add("is-hidden");
      nowPlayingStopped = true;
      stopNowPlayingPolling();
      return;
    }

    // Nothing ever scrobbled: nothing worth showing.
    if (!data.title) {
      nowPlayingEl.classList.add("is-hidden");
      return;
    }

    // textContent throughout: track and artist names are third-party data.
    npTitle.textContent = data.title;
    npArtist.textContent = data.artist || "";
    npLabel.textContent = data.playing
      ? "Now playing"
      : `Last played${data.playedAt ? " · " + timeAgoShort(data.playedAt) : ""}`;
    nowPlayingEl.classList.toggle("is-idle", !data.playing);

    if (data.art) {
      npArt.src = data.art;
      npArt.classList.remove("is-hidden");
    } else {
      npArt.removeAttribute("src");
      npArt.classList.add("is-hidden");
    }

    nowPlayingEl.classList.remove("is-hidden");
  } catch (err) {
    nowPlayingEl.classList.add("is-hidden");
    console.error("Now playing check failed:", err);
  } finally {
    syncDockHeight();
  }
}

// League of Legends live-game status. Auto-opens the card the moment a
// tracked account enters a game; the tab always lets it be toggled either
// way afterward. The whole widget stays hidden until RIOT_API_KEY is
// configured, matching the now-playing widget's degrade-quietly pattern.
// 15s rather than 10s, and kept tighter than the now-playing poll because this
// is what notices a game starting or ending. The in-game clock doesn't depend
// on it -- that runs off its own local tick -- so this only shifts how quickly
// the card appears and disappears.
const LEAGUE_POLL_MS = 15 * 1000;
const leagueWidget = document.getElementById("league-widget");
const leagueToggle = document.getElementById("league-toggle");
const leagueCard = document.getElementById("league-card");
const leagueIcon = document.getElementById("league-icon");
const leagueStatus = document.getElementById("league-status");
const leagueDetail = document.getElementById("league-detail");
const leagueTimerEl = document.getElementById("league-timer");
const leagueMain = document.getElementById("league-main");
const leagueSpells = document.getElementById("league-spells");
const leagueSide = document.getElementById("league-side");
const leagueMatchup = document.getElementById("league-matchup");
const leagueMatchupBody = document.getElementById("league-matchup-body");
const leagueAllyBody = document.getElementById("league-ally-body");
const leagueBans = document.getElementById("league-bans");
const leagueBansBody = document.getElementById("league-bans-body");

let leagueOpen = false;
// null until a poll reports something, so the first result after a page load
// isn't mistaken for a state change and used to force the card open.
let leagueLastState = null;
let leagueTimer = null;
let leagueStopped = false;

// Game clock. The API reports elapsed seconds at fetch time; this ticks it
// locally between polls so the timer moves every second rather than jumping
// a poll's worth at a time.
let gameClockBaseSec = null;
let gameClockGameId = null;
let gameClockSyncedAt = 0;
let gameClockTicker = null;

function formatClock(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function renderClock() {
  if (gameClockBaseSec === null) {
    leagueTimerEl.textContent = "";
    return;
  }
  const elapsed = gameClockBaseSec + (Date.now() - gameClockSyncedAt) / 1000;
  leagueTimerEl.textContent = formatClock(elapsed);
}

// Riot refreshes `gameLength` in coarse steps of about a minute, so between
// refreshes it reads progressively behind the real clock -- measured live it
// swung from accurate to ~66s stale and back. Re-syncing to a stale read would
// drag the timer backwards, so a sync is only accepted when it moves forward,
// and the display ticks locally in between.
//
// A new match is identified by gameId, never by how far a value jumped back.
// Edge nodes cache independently, so a poll can legitimately return a snapshot
// a minute or more older than the last one -- treating a big backwards jump as
// a new game reset the timer to that stale value mid-match.

// Riot's gameLength runs a constant ~30s behind the clock on the player's
// screen, even immediately after it refreshes. Measured against a live game:
// the in-game clock read 15:10 while a freshly refreshed gameLength gave
// 14:40. (gameStartTime sits 60s the other side of it, which is why counting
// from that ran 30s ahead.) Applied at the point of display so the API keeps
// reporting Riot's raw value.
const CLOCK_OFFSET_SEC = 30;

function startGameClock(baseSec, gameId) {
  // A different match: take the new value as-is, however far it moves.
  if (gameId != null && gameId !== gameClockGameId) {
    gameClockGameId = gameId;
    gameClockBaseSec = baseSec;
    gameClockSyncedAt = Date.now();
    renderClock();
    if (!gameClockTicker) gameClockTicker = setInterval(renderClock, 1000);
    return;
  }

  const displayed =
    gameClockBaseSec === null
      ? null
      : gameClockBaseSec + (Date.now() - gameClockSyncedAt) / 1000;

  const isStaleSync = displayed !== null && baseSec < displayed;

  if (isStaleSync) {
    // Keep ticking locally rather than rewinding to the stale value.
    if (!gameClockTicker) gameClockTicker = setInterval(renderClock, 1000);
    return;
  }

  gameClockBaseSec = baseSec;
  gameClockSyncedAt = Date.now();
  renderClock();
  if (!gameClockTicker) gameClockTicker = setInterval(renderClock, 1000);
}

function stopGameClock() {
  clearInterval(gameClockTicker);
  gameClockTicker = null;
  gameClockBaseSec = null;
  gameClockGameId = null;
  leagueTimerEl.textContent = "";
}

// Builds an <img> without innerHTML, so Riot-supplied names never touch
// markup parsing.
function championImg(champ, cls) {
  const img = document.createElement("img");
  img.src = champ.icon || "";
  img.alt = champ.name || "";
  img.title = champ.name || "";
  img.loading = "lazy";
  if (cls) img.className = cls;
  return img;
}

// Fills one team row. The player's own pick gets a marker class so it stands
// out from the other four without needing a separate legend.
function renderLineup(target, champs) {
  target.replaceChildren();
  for (const c of champs) {
    target.appendChild(championImg(c, c.isMe ? "league-me" : null));
  }
}

const LEAGUE_OPEN_KEY = "league:cardOpen";

function setLeagueOpen(open, remember) {
  leagueOpen = open;
  leagueCard.classList.toggle("is-collapsed", !open);
  leagueToggle.setAttribute("aria-expanded", String(open));
  // Only a deliberate toggle updates the preference; auto-opening on a new
  // game must not overwrite what the visitor chose.
  if (remember) {
    try {
      localStorage.setItem(LEAGUE_OPEN_KEY, open ? "1" : "0");
    } catch (err) {
      /* Preference is a nicety; storage being unavailable is not an error. */
    }
  }
}

// Restore the visitor's last choice, so a refresh mid-game doesn't reopen a
// card they had deliberately collapsed.
try {
  if (localStorage.getItem(LEAGUE_OPEN_KEY) === "1") setLeagueOpen(true);
} catch (err) {
  /* Ignore: falls back to the collapsed default. */
}

leagueToggle.addEventListener("click", () => setLeagueOpen(!leagueOpen, true));

function startLeaguePolling() {
  if (leagueStopped || leagueTimer) return;
  leagueTimer = setInterval(checkLeague, LEAGUE_POLL_MS);
}

function stopLeaguePolling() {
  clearInterval(leagueTimer);
  leagueTimer = null;
}

// The account last seen in a game. The server keeps the same hint in module
// scope, but a serverless instance may be recycled at any moment, and when
// that happened the post-game lookup was skipped and a finished match showed
// as idle. The page outlives those instances, so it carries the continuity.
// Stored so it also survives a reload -- refreshing right after a game was
// exactly when the result went missing.
const LEAGUE_HINT_KEY = "league:lastAccount";
const LEAGUE_HINT_WINDOW_MS = 12 * 60 * 1000;
// How long a finished game's result stays on screen, measured from first sight.
const POSTGAME_DISPLAY_MS = 5 * 60 * 1000;
let postGameSeenKey = null;
let postGameSeenAt = 0;

function readLeagueHint() {
  try {
    const raw = localStorage.getItem(LEAGUE_HINT_KEY);
    if (!raw) return null;
    const { account, at } = JSON.parse(raw);
    if (!account || Date.now() - at > LEAGUE_HINT_WINDOW_MS) return null;
    return account;
  } catch (err) {
    // Private browsing can throw on access, and a malformed value is not
    // worth failing the poll over.
    return null;
  }
}

function writeLeagueHint(account) {
  try {
    if (account) {
      localStorage.setItem(LEAGUE_HINT_KEY, JSON.stringify({ account, at: Date.now() }));
    } else {
      localStorage.removeItem(LEAGUE_HINT_KEY);
    }
  } catch (err) {
    /* Nothing to do: the hint is an optimisation, not a requirement. */
  }
}

function leagueEndpoint() {
  const hint = readLeagueHint();
  return hint ? `/api/league?last=${encodeURIComponent(hint)}` : "/api/league";
}

async function checkLeague() {
  try {
    const res = await fetch(leagueEndpoint());
    // A 500 body has no `state`, which used to fall through to the idle
    // branch and knock the card out of its in-game state.
    if (!res.ok) throw new Error(`league endpoint returned ${res.status}`);
    const data = await res.json();

    // Credentials not set yet: stop polling rather than hammering the endpoint.
    if (data.configured === false) {
      leagueStopped = true;
      stopLeaguePolling();
      return;
    }

    // The sweep couldn't determine anything (rate limit, upstream blip).
    // Hold whatever is on screen instead of falsely showing "not in game".
    if (data.state === "unknown") return;

    leagueWidget.classList.remove("is-hidden");

    const state = data.state || "idle";
    leagueCard.classList.toggle("is-in-game", state === "in-game");
    leagueCard.classList.toggle("is-win", state === "post-game" && data.win === true);
    leagueCard.classList.toggle("is-loss", state === "post-game" && data.win === false);

    // Refresh the hint while a game runs, so it stays valid for the
    // post-game lookup once the match ends.
    if (state === "in-game" && data.account) writeLeagueHint(data.account);

    // The Accounts panel flags whichever account is playing. That is already
    // known here, so it costs nothing rather than a sweep of its own.
    const nextLiveKey = state === "in-game" ? data.account || null : null;
    if (nextLiveKey !== liveAccountKey) {
      liveAccountKey = nextLiveKey;
      if (accountsData) renderAccounts();
    }
    // Deliberately NOT cleared on a plain idle. Match-V5 does not publish a
    // match the instant it ends, so the first polls after a game legitimately
    // come back idle -- dropping the hint there meant we stopped looking right
    // before the result became available, which is why finished games never
    // appeared. It is cleared once a result has actually been shown, and
    // otherwise expires on its own after LEAGUE_HINT_WINDOW_MS.
    if (state === "idle" && leagueLastState === "post-game") writeLeagueHint(null);

    // How long a result stays on screen is timed from when this page first
    // saw it, not from when the match ended. Match-V5 publishes some minutes
    // late, and timing it from the end meant that lag silently shortened the
    // window -- or consumed it before the result ever became available.
    let effectiveState = state;
    if (state === "post-game") {
      const key = data.endedAt || data.durationSec || "current";
      if (postGameSeenKey !== key) {
        postGameSeenKey = key;
        postGameSeenAt = Date.now();
      }
      if (Date.now() - postGameSeenAt > POSTGAME_DISPLAY_MS) {
        effectiveState = "idle";
        writeLeagueHint(null);
      } else if (data.account) {
        // Keep naming this account while the result is on screen. A page that
        // arrives after the game has already ended never sees the in-game
        // state, so without this it never records a hint -- and the server,
        // asked with no hint, rotates its probe onto some other account and
        // answers idle, taking the card away a poll after showing it.
        //
        // Written here rather than beside the in-game hint above so it stops
        // exactly when the card does: past the display window the branch above
        // clears it instead, and the two can't fight over it.
        writeLeagueHint(data.account);
      }
    } else if (state === "in-game") {
      postGameSeenKey = null;
    }

    if (effectiveState === "in-game") {
      renderInGame(data);
    } else if (effectiveState === "post-game") {
      renderPostGame(data);
    } else {
      renderIdle();
    }

    // Auto-open on entering a game and again when the result lands, since
    // both are moments worth surfacing. Manual toggles within a state are
    // left alone.
    // Auto-open only on a transition this page actually witnessed. On the
    // first poll after a load leagueLastState is null, so an already-running
    // game no longer forces the card open over a deliberate collapse.
    if (
      leagueLastState !== null &&
      effectiveState !== leagueLastState &&
      (effectiveState === "in-game" || effectiveState === "post-game")
    ) {
      setLeagueOpen(true);
    }
    leagueLastState = effectiveState;
  } catch (err) {
    console.error("League check failed:", err);
  }
}

function renderInGame(data) {
  // textContent throughout: every value here is third-party data.
  leagueStatus.textContent = `Playing ${data.champion ? data.champion.name : "a champion"}`;
  leagueDetail.textContent = [data.account, data.queue].filter(Boolean).join(" · ");

  leagueSide.textContent = data.side ? `${data.side} side` : "";
  leagueSide.className =
    "league-side" + (data.side ? ` league-side--${data.side.toLowerCase()}` : "");

  if (data.champion && data.champion.icon) {
    leagueIcon.src = data.champion.icon;
    leagueIcon.alt = data.champion.name || "";
    leagueIcon.classList.remove("is-hidden");
  } else {
    leagueIcon.removeAttribute("src");
    leagueIcon.classList.add("is-hidden");
  }

  leagueSpells.replaceChildren();
  for (const spell of data.spells || []) {
    const img = document.createElement("img");
    img.src = spell.icon;
    img.alt = spell.name;
    img.title = spell.name;
    img.loading = "lazy";
    leagueSpells.appendChild(img);
  }

  leagueMain.classList.remove("is-hidden");

  // Both full line-ups, rather than a guessed lane pairing. The player's own
  // champion is marked so they can find themselves in their team's row.
  const allies = data.allyTeam || [];
  const enemies = data.enemyTeam || [];
  renderLineup(leagueAllyBody, allies);
  renderLineup(leagueMatchupBody, enemies);
  leagueMatchup.classList.toggle("is-hidden", !allies.length && !enemies.length);

  leagueBansBody.replaceChildren();
  if ((data.bans || []).length) {
    leagueBansBody.className = "league-iconrow league-bansrow";
    for (const c of data.bans) leagueBansBody.appendChild(championImg(c));
    leagueBans.classList.remove("is-hidden");
  } else {
    leagueBans.classList.add("is-hidden");
  }

  // Two ways to place the clock, and they fail in opposite ways.
  //
  // gameLength matches the clock on the player's screen, but Riot refreshes it
  // in coarse ~60s steps, so any single read is between current and a minute
  // behind. Across repeated polls that is harmless: the forward-only rule
  // ignores stale reads while the local tick keeps running, so the display
  // settles onto the accurate value each refresh lands on.
  //
  // gameStartTime is continuous rather than stepped, so it is never stale, but
  // it sits on the far side of the real clock -- preceding 0:00 by about the
  // same minute -- and how long that is depends on how long the match took to
  // load, which varies per game.
  //
  // So: gameStartTime for the very first anchor, gameLength for everything
  // after. A fresh page has no running display to protect it, so a stale
  // gameLength would be shown as-is -- that was the ~1 minute dip after a
  // refresh, which then jumped up once a current read arrived. Steady state
  // stays on gameLength, where the per-game loading variance can't reach it.
  const cacheAgeSec =
    typeof data.fetchedAt === "number"
      ? Math.max(0, (Date.now() - data.fetchedAt) / 1000)
      : 0;
  const fromLength =
    typeof data.gameLengthSec === "number"
      ? data.gameLengthSec + cacheAgeSec + CLOCK_OFFSET_SEC
      : null;
  const fromStart =
    typeof data.gameStartedAt === "number" && data.gameStartedAt > 0
      ? (Date.now() - data.gameStartedAt) / 1000 - CLOCK_OFFSET_SEC
      : null;

  const isFirstAnchor = gameClockBaseSec === null;
  const base = isFirstAnchor
    ? fromStart ?? fromLength
    : fromLength ?? fromStart;

  if (base === null) {
    stopGameClock();
  } else {
    startGameClock(base, data.gameId);
  }
}

function renderPostGame(data) {
  stopGameClock();

  leagueStatus.textContent = data.win ? "Victory" : "Defeat";
  leagueTimerEl.textContent =
    typeof data.durationSec === "number" ? formatClock(data.durationSec) : "";

  const kda = `${data.kills}/${data.deaths}/${data.assists}`;
  leagueDetail.textContent = `${data.champion ? data.champion.name : ""} · ${kda}`.trim();
  leagueSide.className = "league-side";
  leagueSide.textContent = [
    data.queue,
    typeof data.cs === "number" ? `${data.cs} CS` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  if (data.champion && data.champion.icon) {
    leagueIcon.src = data.champion.icon;
    leagueIcon.alt = data.champion.name || "";
    leagueIcon.classList.remove("is-hidden");
  } else {
    leagueIcon.removeAttribute("src");
    leagueIcon.classList.add("is-hidden");
  }

  leagueSpells.replaceChildren();
  leagueAllyBody.replaceChildren();
  leagueMatchupBody.replaceChildren();
  leagueMain.classList.remove("is-hidden");
  leagueMatchup.classList.add("is-hidden");
  leagueBans.classList.add("is-hidden");
}

function renderIdle() {
  stopGameClock();
  leagueStatus.textContent = "Not currently in game";
  leagueDetail.textContent = "";
  leagueSide.textContent = "";
  leagueSide.className = "league-side";
  leagueIcon.removeAttribute("src");
  leagueSpells.replaceChildren();
  leagueAllyBody.replaceChildren();
  leagueMatchupBody.replaceChildren();
  leagueMain.classList.add("is-hidden");
  leagueMatchup.classList.add("is-hidden");
  leagueBans.classList.add("is-hidden");
}

// ---------------------------------------------------------------------------
// Motion: scroll reveal, scroll progress, click rings.
// All of it is decorative, so every piece degrades to "no movement" rather
// than to "no content" -- and the whole block is skipped for visitors who
// have asked for reduced motion.
// ---------------------------------------------------------------------------
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Reveal on scroll. Runs even under reduced motion so the headings' underline
// state still lands; the CSS simply removes the movement.
const revealTargets = document.querySelectorAll("[data-reveal]");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        // One-shot: sections don't re-hide when scrolled back past.
        revealObserver.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.08 }
  );
  revealTargets.forEach((el) => revealObserver.observe(el));
} else {
  revealTargets.forEach((el) => el.classList.add("is-visible"));
}

// Scroll-driven work, batched into one rAF pass so several listeners can't
// each force their own layout read on the same frame.
const scrollProgress = document.getElementById("scroll-progress");
const siteHeader = document.getElementById("site-header");

let scrollTicking = false;

function onScrollFrame() {
  scrollTicking = false;
  const y = window.scrollY || window.pageYOffset || 0;

  if (scrollProgress) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    scrollProgress.style.transform = `scaleX(${ratio})`;
  }

  if (siteHeader) siteHeader.classList.toggle("is-stuck", y > 8);
}

function requestScrollFrame() {
  if (scrollTicking) return;
  scrollTicking = true;
  requestAnimationFrame(onScrollFrame);
}

window.addEventListener("scroll", requestScrollFrame, { passive: true });
window.addEventListener("resize", requestScrollFrame, { passive: true });
onScrollFrame();

reducedMotion.addEventListener("change", requestScrollFrame);

// Click ring. Drawn in a fixed overlay rather than inside the clicked
// element, so it works over any control without touching its layout.
const fxLayer = document.getElementById("fx");
const MAX_RINGS = 6;

document.addEventListener(
  "pointerdown",
  (e) => {
    if (!fxLayer || reducedMotion.matches) return;
    if (e.button !== 0 || !e.isTrusted) return;
    const chatRect = liveChatFrame.getBoundingClientRect();
    if (chatRect.width && chatRect.height &&
        e.clientX > chatRect.left - 48 && e.clientX < chatRect.right + 48 &&
        e.clientY > chatRect.top - 48 && e.clientY < chatRect.bottom + 48) return;
    while (fxLayer.childElementCount >= MAX_RINGS) {
      fxLayer.removeChild(fxLayer.firstElementChild);
    }
    const ring = document.createElement("span");
    ring.className = "fx__ring";
    ring.style.left = `${e.clientX}px`;
    ring.style.top = `${e.clientY}px`;
    ring.addEventListener("animationend", () => ring.remove(), { once: true });
    fxLayer.appendChild(ring);
  },
  { passive: true }
);

// ---------------------------------------------------------------------------
// Header dropdowns. `hidden` is the single source of truth for open state, so
// a closed panel is out of the tab order and the accessibility tree entirely.
// ---------------------------------------------------------------------------
const menus = Array.from(document.querySelectorAll("[data-menu]")).map((root) => ({
  root,
  button: root.querySelector(".menu__button"),
  panel: root.querySelector(".menu__panel"),
}));

function setMenuOpen(menu, open) {
  menu.panel.hidden = !open;
  menu.button.setAttribute("aria-expanded", String(open));
}

function closeAllMenus(except) {
  for (const m of menus) if (m !== except) setMenuOpen(m, false);
}

for (const menu of menus) {
  menu.button.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = menu.panel.hidden;
    closeAllMenus(menu);
    setMenuOpen(menu, willOpen);
  });

  // Choosing an item closes the menu; external links open in a new tab, so
  // leaving it hanging open would be the only thing left on screen.
  menu.panel.addEventListener("click", (e) => {
    if (e.target.closest(".menu__item")) setMenuOpen(menu, false);
  });
}

document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-menu]")) closeAllMenus();
});

// ---------------------------------------------------------------------------
// Display settings
//
// The switch offers the animated background, which is the inverse of the
// perf-lite flag: checked means the drawing is live, unchecked means the still
// default. Framed this way round because still is what everyone already has,
// so the only action worth offering is switching the motion on.
// ---------------------------------------------------------------------------
const effectsToggle = document.getElementById("effects-toggle");
const effectsState = document.getElementById("effects-state");

function describeEffectsState() {
  if (!effectsState) return;
  // Only the state; the hint above the switch already says what it does, and
  // repeating it reads as noise.
  effectsState.textContent =
    readPerfChoice() === null ? "Off by default." : "Saved for this browser.";
}

if (effectsToggle) {
  effectsToggle.checked = !isPerfLite();
  describeEffectsState();

  effectsToggle.addEventListener("change", () => {
    const wantsAnimation = effectsToggle.checked;
    setPerfLite(!wantsAnimation);
    try {
      // Recorded so the inline head script can apply it before the first
      // paint on the next visit, rather than this one flipping it after.
      localStorage.setItem(PERF_CHOICE_KEY, wantsAnimation ? "0" : "1");
    } catch (err) {
      /* Without storage the choice lasts for this page view only. */
    }
    describeEffectsState();
  });
}

// ---------------------------------------------------------------------------
// Accounts panel
// ---------------------------------------------------------------------------
const accountsModal = document.getElementById("accounts-modal");
const accountsOpen = document.getElementById("accounts-open");
const accountsBody = document.getElementById("accounts-body");
const accountsStatus = document.getElementById("accounts-status");

let accountsLoaded = false;
let accountsData = null;
// Which account the League widget currently reports in a game, so the panel
// can flag it without a second sweep of its own.
let liveAccountKey = null;
let lastFocusedBeforeModal = null;

function tierLabel(q) {
  if (!q || !q.tier) return null;
  const tier = q.tier.charAt(0) + q.tier.slice(1).toLowerCase();
  // Apex tiers have a single division, so the numeral is noise.
  const apex = ["MASTER", "GRANDMASTER", "CHALLENGER"].includes(q.tier);
  return apex || !q.division ? tier : `${tier} ${q.division}`;
}

// Riot's ladder, lowest first. Divisions run IV up to I inside each tier.
const TIER_ORDER = [
  "IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM",
  "EMERALD", "DIAMOND", "MASTER", "GRANDMASTER", "CHALLENGER",
];
const DIVISION_ORDER = { IV: 0, III: 1, II: 2, I: 3 };

// Sort key for a queue entry, biggest is best. Null when there's no rank to
// compare, which the caller treats as "sort below anything ranked".
function rankKey(q) {
  if (!q || !q.tier) return null;
  const tier = TIER_ORDER.indexOf(String(q.tier).toUpperCase());
  if (tier < 0) return null;
  // Master and above have no division; their tier index already places them
  // above every divisioned tier, so a flat 0 here is fine.
  const division = DIVISION_ORDER[String(q.division || "").toUpperCase()] ?? 0;
  return [tier, division, Number(q.lp) || 0];
}

// Ranked accounts first (best to worst), then unranked, then any that Riot
// wouldn't answer for.
function accountGroup(acc) {
  if (acc.unavailable) return 2;
  return rankKey(acc.solo) ? 0 : 1;
}

function compareAccounts(a, b) {
  const groupDiff = accountGroup(a) - accountGroup(b);
  if (groupDiff !== 0) return groupDiff;

  const ka = rankKey(a.solo);
  const kb = rankKey(b.solo);
  if (!ka || !kb) return 0; // same group, nothing to rank on: keep config order

  for (let i = 0; i < ka.length; i++) {
    if (ka[i] !== kb[i]) return kb[i] - ka[i];
  }
  return 0;
}

function renderAccounts() {
  if (!accountsData) return;
  accountsBody.replaceChildren();

  // Copy before sorting: accountsData is re-rendered whenever the live account
  // changes, and the API response shouldn't be reordered under it.
  const ordered = [...(accountsData.accounts || [])].sort(compareAccounts);

  for (const acc of ordered) {
    const row = document.createElement("article");
    row.className = "account";
    if (acc.key === liveAccountKey) row.classList.add("is-live");

    const id = document.createElement("div");
    id.className = "account__id";

    // textContent throughout: these are Riot-supplied names.
    const name = document.createElement("span");
    name.className = "account__name";
    name.textContent = acc.name;
    const tag = document.createElement("span");
    tag.className = "account__tag";
    tag.textContent = `#${acc.tag}`;
    name.appendChild(tag);
    id.appendChild(name);

    const region = document.createElement("span");
    region.className = "account__region";
    region.textContent = acc.region;
    id.appendChild(region);

    if (acc.key === liveAccountKey) {
      const live = document.createElement("span");
      live.className = "account__live";
      live.textContent = "In game";
      id.appendChild(live);
    }
    row.appendChild(id);

    const rank = document.createElement("div");
    rank.className = "account__rank";
    const label = tierLabel(acc.solo);
    const tier = document.createElement("span");
    tier.className = "account__tier";
    if (acc.unavailable) {
      tier.textContent = "Unavailable";
    } else if (label) {
      tier.textContent = label;
      tier.dataset.tier = acc.solo.tier;
    } else {
      tier.textContent = "Unranked";
    }
    // A rank the server couldn't refresh this sweep. Shown rather than hidden,
    // because a few-minute-old rank beats "Unavailable" -- but marked, because
    // showing it as current would be a lie.
    if (acc.stale) {
      tier.classList.add("is-stale");
      tier.title = "Riot didn't answer just now; this is the last known rank.";
    }
    rank.appendChild(tier);

    if (label) {
      const lp = document.createElement("span");
      lp.className = "account__lp";
      lp.textContent = `${acc.solo.lp} LP`;
      rank.appendChild(lp);
    }
    row.appendChild(rank);

    const bits = [];
    if (acc.solo && acc.solo.winRate !== null) {
      bits.push(`${acc.solo.wins}W ${acc.solo.losses}L · ${acc.solo.winRate}%`);
    }
    const flexLabel = tierLabel(acc.flex);
    if (flexLabel) bits.push(`Flex: ${flexLabel}`);
    if (bits.length) {
      const record = document.createElement("div");
      record.className = "account__record";
      record.textContent = bits.join("  ·  ");
      row.appendChild(record);
    }

    accountsBody.appendChild(row);
  }
}

async function loadAccounts() {
  if (accountsLoaded) return;
  try {
    const res = await fetch("/api/accounts");
    if (!res.ok) throw new Error(`accounts endpoint returned ${res.status}`);
    const data = await res.json();

    if (data.configured === false || !(data.accounts || []).length) {
      accountsBody.replaceChildren();
      accountsStatus.textContent = "Account data isn't available right now.";
      accountsStatus.classList.remove("is-hidden");
      return;
    }

    accountsData = data;
    // Only a clean sweep is worth latching. A degraded one used to stick for
    // the whole page view: the panel had been opened once while Riot was
    // rate-limiting, and every reopen after that re-rendered the same wall of
    // "Unavailable" without ever asking again.
    accountsLoaded = !data.degraded;
    accountsStatus.classList.add("is-hidden");
    renderAccounts();
  } catch (err) {
    console.error("Accounts load failed:", err);
    accountsBody.replaceChildren();
    accountsStatus.textContent = "Couldn't load accounts right now.";
    accountsStatus.classList.remove("is-hidden");
  }
}

// ---------------------------------------------------------------------------
// Dialogs
//
// Shared by the accounts and playlists panels, which differ only in what they
// contain: scroll lock, focus return, close-on-scrim, Escape, and a tab trap
// so keyboard focus can't wander behind the scrim.
// ---------------------------------------------------------------------------
const modals = [];

function setModalOpen(modal, open, onOpen) {
  modal.hidden = !open;
  document.body.style.overflow = open ? "hidden" : "";

  if (open) {
    lastFocusedBeforeModal = document.activeElement;
    if (onOpen) onOpen();
    modal.querySelector(".modal__close").focus();
  } else if (lastFocusedBeforeModal) {
    // Return focus where it came from, so keyboard users aren't dumped at the
    // top of the document.
    lastFocusedBeforeModal.focus();
    lastFocusedBeforeModal = null;
  }
}

function wireModal(modal, trigger, onOpen) {
  if (!modal || !trigger) return;
  modals.push(modal);

  trigger.addEventListener("click", () => setModalOpen(modal, true, onOpen));
  modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) setModalOpen(modal, false);
  });

  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const focusable = modal.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

wireModal(accountsModal, accountsOpen, loadAccounts);
wireModal(
  document.getElementById("playlists-modal"),
  document.getElementById("playlists-open")
);

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const openModal = modals.find((m) => !m.hidden);
  if (openModal) {
    setModalOpen(openModal, false);
    return;
  }
  if (menus.some((m) => !m.panel.hidden)) {
    const open = menus.find((m) => !m.panel.hidden);
    closeAllMenus();
    open.button.focus();
  }
});

// The markup carries a hardcoded year so the notice reads correctly with
// scripting off; this keeps it current for everyone else.
const footerYear = document.getElementById("footer-year");
if (footerYear) footerYear.textContent = String(new Date().getFullYear());

let isChatLoaded = false;
let chatObserver;
function attachChat() {
  if (!embedAllowed("chat") || isChatLoaded) return;
  chatObserver?.disconnect();
  isChatLoaded = true;
  document.getElementById("reload-chat").hidden = false;
  liveChatFrame.src = `https://www.twitch.tv/embed/${CHANNEL}/chat?parent=${parentHost}&darkpopout`;
}
document.getElementById("reload-chat").onclick = () => {
  if (!isChatLoaded) return;
  liveChatFrame.scrollIntoView({ block: "nearest" });
  isChatLoaded = false;
  requestAnimationFrame(() => requestAnimationFrame(attachChat));
};
function loadChat() {
  if (isChatLoaded) return;
  // Used to run unconditionally on window load, which contacted Twitch before
  // the visitor had been asked anything.
  if (!embedAllowed("chat")) {
    const frame = document.getElementById("chat-frame");
    if (frame && !frame.querySelector(".embed-gate")) {
      frame.appendChild(
        embedPlaceholder("Twitch chat", "Load Twitch chat", () => {
          allowEmbed("chat");
          warmUpEmbedHosts();
          loadChat();
        })
      );
    }
    return;
  }
  document.getElementById("chat-frame")?.querySelector(".embed-gate")?.remove();
  // Delay first contact until the chat enters the viewport below the sticky header.
  if (!("IntersectionObserver" in window)) return attachChat();
  chatObserver?.disconnect();
  const headerHeight = document.getElementById("site-header").offsetHeight;
  chatObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) attachChat();
  }, { rootMargin: `-${headerHeight}px 0px 0px 0px` });
  chatObserver.observe(liveChatFrame);
}

if (document.readyState === "complete") {
  loadChat();
} else {
  window.addEventListener("load", loadChat, { once: true });
}

// Answering the bar retroactively loads whatever was being held back.
onConsentChange((allowed) => {
  if (!allowed) {
    try { localStorage.removeItem(EMBED_ALLOW_KEY); } catch {}
    sessionGrants.clear();
    chatObserver?.disconnect();
    isChatLoaded = false;
    liveChatFrame.src = "about:blank";
    document.getElementById("reload-chat").hidden = true;
    stopStreams();
    document.querySelectorAll(".vod-card__player.is-loaded").forEach(el => el.replaceChildren());
    renderMedia();
  }
  loadChat();
  if (livePlayerSection && !livePlayerSection.classList.contains("is-hidden")) {
    showLivePlayer();
  }
});

checkLive();
renderMedia();
checkNowPlaying();
checkLeague();
setInterval(checkLive, LIVE_POLL_MS);
startNowPlayingPolling();
startLeaguePolling();

// Only poll while the tab is actually being looked at, and refresh the moment
// it comes back so the card is current rather than up to one interval stale.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopNowPlayingPolling();
    stopLeaguePolling();
  } else {
    checkNowPlaying();
    checkLeague();
    startNowPlayingPolling();
    startLeaguePolling();
  }
});
