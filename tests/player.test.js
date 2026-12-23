const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function element() {
  return {
    hidden: true, paused: true, volume: 1, style: { setProperty() {} },
    classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {},
    setAttribute() {}, focus() {}, append() {}, prepend() {}, replaceChildren() {},
    querySelector() {}, play: async () => {}
  };
}

// Exercise the shipped live controller with a fake clock and no recordings script.
function controller() {
  const source = fs.readFileSync("public/script.js", "utf8");
  const playerFrame = element();
  let gate;
  playerFrame.querySelector = selector => selector === ".embed-gate" ? gate : element();
  playerFrame.append = item => { gate = item; };
  const context = {
    window: {}, document: { getElementById: element }, playerFrame,
    LIVE_POLL_MS: 60000, isLiveEmbedded: false, isSidestreamOpen: false,
    livePlayerFrame: element(), offlinePanel: element(), livePlayerSection: element(),
    liveBanner: element(), liveTitleEl: element(), liveViewersEl: element(),
    liveMetaEl: element(), sidestreamToggle: element(), setTitleLive() {}, uptimeFrom() {},
    setPoppedOut() {}, pseudoFullscreenOn: () => false, embedAllowed: () => false,
    embedPlaceholder: name => ({ name, remove() { gate = null; } })
  };
  const start = source.indexOf("const switchSource =");
  const end = source.indexOf("async function checkLive()");
  assert.notEqual(start, -1, "Missing controller start in public/script.js (const switchSource =)");
  assert.notEqual(end, -1, "Missing controller end in public/script.js (async function checkLive())");
  assert.ok(start < end, "Controller markers are out of order in public/script.js");
  vm.runInNewContext(source.slice(start, end) +
    "\nrecordings.close(); this.cards = recordings.list(false);", context);
  return {
    cards: context.cards,
    update(itzon, twitch, now) {
      context.applyLiveStatus({ sources: { itzon, twitch } }, now);
      return gate;
    }
  };
}

test("unchanged polls preserve the same consent button without recordings.js", () => {
  const player = controller();
  assert.equal(player.cards.length, 0);
  const first = player.update(true, true, 0);
  assert.equal(first.name, "ITZon");
  assert.equal(player.update(true, true, 60000), first);
  assert.equal(player.update(false, true, 61000).name, "Twitch");
  assert.equal(player.update(false, false, 62000), null);
});

test("each status expires independently after three minutes, then recovers", () => {
  const player = controller();
  player.update(true, true, 0);
  assert.equal(player.update(null, true, 120000).name, "ITZon");
  assert.equal(player.update(null, null, 180000).name, "Twitch");
  assert.equal(player.update(null, null, 300000), null);
  assert.equal(player.update(true, false, 301000).name, "ITZon");
});

test("invalid recording paths and indexes cannot replace playback", () => {
  const paths = ["/media/ok.mp4", "/media/../secret.mp4", "/media/%2e%2e/a.mp4",
    "/media/%252e%252e/a.mp4", "https://example.org/media/a.mp4", null, "/media/invalid%xx.mp4"];
  const catalogue = paths.map(src => ({ kind: "vod", src }));
  const video = element();
  const context = {
    window: {}, URL, location: new URL("https://example.com/"), clearTimeout,
    requestAnimationFrame() {}, document: { getElementById: id => id === "recording-video" ? video : element() }
  };
  vm.runInNewContext(fs.readFileSync("public/recordings.js", "utf8")
    .replace("const catalogue = [];", "const catalogue = " + JSON.stringify(catalogue) + ";"), context);
  const player = context.window.grandpaRecordings;
  assert.equal(player.list(false).length, 1);
  for (const index of [-1, 1, 2, 3, 4, 5, 6, 7, NaN]) assert.equal(player.play(index), false);
  assert.equal(video.src, undefined);
  assert.equal(player.play(0, () => {}), true);
  assert.equal(video.src, "https://example.com/media/ok.mp4");
});
