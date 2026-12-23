// Publish the optional player only after every control is ready.
window.grandpaRecordings = (() => {
  const catalogue = [];
  const panel = document.getElementById("recording");
  const control = name => document.getElementById("recording-" + name);
  const video = control("video");
  const seek = control("seek");
  const message = control("message");
  let idleTimer;
  let restore;

  // Use the same normalized URL for listing and playback. Reject escaped
  // separators and double encoding before a server can decode them again.
  function mediaURL(src) {
    if (typeof src !== "string" || !src.startsWith("/media/")) return null;
    try {
      const url = new URL(src, location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith("/media/")) return null;
      if (/%(25|2f|5c)|\\/i.test(src)) return null;
      const path = decodeURIComponent(url.pathname);
      if (!path.toLowerCase().endsWith(".mp4") || path.includes("\0")) return null;
      return url.href;
    } catch {
      return null;
    }
  }

  function list(clips, range) {
    return catalogue.map((item, index) => ({ ...item, index })).filter(item => {
      if (item.kind !== (clips ? "clip" : "vod") || !mediaURL(item.src)) return false;
      return !clips || range === "all" ||
        Date.parse(item.date) >= Date.now() - parseInt(range, 10) * 86400000;
    });
  }

  // Only constant icon paths enter this markup. Titles use textContent.
  function button(name, label, shape, action) {
    const element = control(name);
    element.title = label;
    element.setAttribute("aria-label", label);
    element.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24">' + shape + '</svg>';
    element.onclick = action;
  }

  function wake() {
    clearTimeout(idleTimer);
    panel.classList.remove("quiet");
    if (video.paused || panel.hidden) return;
    idleTimer = setTimeout(() => {
      if (!panel.querySelector(":focus-visible, select:focus") && !seek.matches(":active")) {
        panel.classList.add("quiet");
      }
    }, 2800);
  }
  for (const event of ["pointermove", "focusin", "pointerdown"]) {
    panel.addEventListener(event, wake);
  }

  function togglePlayback() {
    if (!video.paused) return video.pause();
    video.play().catch(error => {
      if (error.name !== "AbortError") message.textContent = "Unable to play this recording.";
    });
  }

  const playIcon = '<path fill="currentColor" d="M6 4 20 12 6 20Z"/>';
  const pauseIcon = '<path stroke-width="4" d="M8 5v14M16 5v14"/>';
  function syncPlayback() {
    button("play", video.paused ? "Play" : "Pause", video.paused ? playIcon : pauseIcon, togglePlayback);
    control("center").hidden = !video.paused;
    wake();
  }
  button("center", "Play", playIcon, togglePlayback);
  video.onclick = togglePlayback;
  video.onplay = video.onpause = syncPlayback;
  video.onerror = () => { message.textContent = "Unable to read the video. Try an H.264 MP4."; };
  syncPlayback();

  const arrow = '<path d="M4 9a9 9 0 1 1 0 7M4 4v5h5"/>';
  const ten = '<text x="12" y="16" fill="currentColor" stroke="none" font-size="10" text-anchor="middle">10</text>';
  button("back", "Back 10 seconds", arrow + ten, () => {
    video.currentTime = Math.max(0, video.currentTime - 10);
  });
  button("forward", "Forward 10 seconds", '<g transform="translate(24 0) scale(-1 1)">' + arrow + '</g>' + ten,
    () => { video.currentTime += 10; });

  function syncVolume() {
    const silent = video.muted || !video.volume;
    control("volume").value = silent ? 0 : video.volume;
    const speaker = '<path d="M3 9h4l5-5v16l-5-5H3Z"/>';
    const waves = silent ? '<path d="m16 9 6 6m0-6-6 6"/>' : '<path d="M16 8q4 4 0 8M19 5q7 7 0 14"/>';
    button("mute", silent ? "Unmute" : "Mute", speaker + waves, () => {
      if (!video.volume) video.volume = 0.5;
      video.muted = !silent;
    });
  }
  video.onvolumechange = syncVolume;
  syncVolume();
  control("volume").oninput = event => {
    video.volume = Number(event.target.value);
    video.muted = false;
  };
  control("speed").onchange = event => { video.playbackRate = Number(event.target.value); };

  function clock(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    const pad = value => String(value).padStart(2, "0");
    return (hours ? hours + ":" + pad(minutes) : minutes) + ":" + pad(Math.floor(seconds % 60));
  }

  function syncTime() {
    if (!Number.isFinite(video.duration) || !video.duration) return;
    seek.max = video.duration;
    seek.value = video.currentTime;
    seek.style.setProperty("--p", 100 * video.currentTime / video.duration + "%");
    control("time").textContent = clock(video.currentTime) + " / " + clock(video.duration);
  }
  video.ontimeupdate = video.onloadedmetadata = syncTime;
  seek.oninput = () => {
    video.currentTime = Number(seek.value);
    syncTime();
  };

  button("pip", "Picture in picture",
    '<rect x="2" y="4" width="20" height="16" rx="2"/><path fill="currentColor" d="M12 11h7v6h-7Z"/>',
    async () => {
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else await video.requestPictureInPicture();
      } catch {
        message.textContent = "Picture in picture is unavailable in this browser.";
      }
    });
  control("pip").hidden = !document.pictureInPictureEnabled;

  button("fullscreen", "Toggle fullscreen", '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
    async () => {
      if (document.fullscreenElement) return document.exitFullscreen();
      if (panel.classList.contains("big")) return panel.classList.remove("big");
      try {
        await panel.requestFullscreen();
      } catch {
        panel.classList.add("big");
      }
    });

  function close() {
    if (panel.hidden) return;
    panel.hidden = true;
    clearTimeout(idleTimer);
    if (document.fullscreenElement === panel) document.exitFullscreen().catch(() => {});
    panel.classList.remove("big", "quiet");
    video.pause();
    video.removeAttribute("src");
    video.load();
    restore();
  }

  control("close").onclick = close;
  const shortcuts = new Map([
    [" ", "play"], ["k", "play"], ["m", "mute"], ["f", "fullscreen"],
    ["ArrowLeft", "back"], ["ArrowRight", "forward"]
  ]);
  panel.onkeydown = event => {
    if (event.key === "Escape") {
      if (panel.classList.contains("big")) panel.classList.remove("big");
      else if (!document.fullscreenElement) close();
      return;
    }
    if (event.target.matches("input,select") || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === " " && event.target.closest("button")) return;
    const key = shortcuts.get(event.key);
    if (!key) return;
    event.preventDefault();
    control(key).click();
    wake();
  };

  function play(index, onClose) {
    if (!Number.isInteger(index) || index < 0 || index >= catalogue.length) return false;
    const item = catalogue[index];
    const source = mediaURL(item?.src);
    if (!source) return false;
    restore = onClose;
    message.textContent = "";
    control("title").textContent = item.title;
    control("speed").value = 1;
    video.playbackRate = 1;
    control("time").textContent = "0:00 / 0:00";
    seek.value = 0;
    seek.style.setProperty("--p", "0%");
    panel.hidden = false;
    video.src = source;
    panel.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (!panel.hidden) panel.scrollIntoView({ block: "center" });
    });
    togglePlayback();
    return true;
  }

  return { list, play, close, get active() { return !panel.hidden; } };
})();
