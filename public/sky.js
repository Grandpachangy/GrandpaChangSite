// ---------------------------------------------------------------------------
// The living backdrop
//
// The page's backdrop is one drawing kept in two halves. The plate behind the
// page (see `body::before` in style.css) is a flat image; the overlay this file
// fetches is the same drawing's top layers as live vector, laid over it on the
// same viewBox so the two line up.
//
// Which half the plate shows depends on whether the overlay is up. By default
// it is the WHOLE picture, so a visitor who never turns motion on -- which is
// everybody, until they do -- downloads one image and nothing else, and no
// JavaScript at all leaves the backdrop complete. When the overlay goes in,
// `sky-split` goes on <html> in the same step and the plate becomes the same
// sky with the overlay's layers taken out of it, so nothing is ever drawn
// twice.
//
// One exception, and it is about weight rather than drawing. When motion is
// already the saved preference the head bootstrap sets `sky-pending`, and the
// stylesheet then starts from the stripped plate instead of the full one --
// otherwise the full plate is fetched and then covered entirely by this
// overlay and the sky beneath it. Being the largest of the three files it
// usually arrives after the swap that discards it, so it is bought and never
// even shown. The cost of skipping it is that the sky is briefly up with its
// furniture not yet drawn, which is why `reveal` still fades the overlay in;
// the saving is the full plate, 553KB at 2x. If the overlay never arrives, the
// catch below clears the flag and the full plate comes back.
//
// Which parts move, and how fast, is the design's call and lives in style.css.
// This file decides only what CSS cannot: which elements carry the per-element
// animations -- the ones needing a different delay or amplitude each -- where
// the groups that turn about their own middle have that middle, and when the
// whole thing should load, stop or go away.
// ---------------------------------------------------------------------------
(function () {
  "use strict";

  var html = document.documentElement;
  var host = document.querySelector(".sky-live");
  if (!host || !window.fetch || !window.DOMParser) return;

  var MOBILE = "(max-width: 600px)";

  // Every backdrop file is named with a hash of its own contents, so a URL
  // always means one exact drawing. These are written out in full rather than
  // assembled from parts because the hash is not something this file can know,
  // and because build-backdrop.sh rewrites them here and in the stylesheet by
  // matching the whole name.
  //
  // This exists because of a real failure. The plates and the overlay are
  // cached for a day and a week respectively, while the HTML, CSS and this
  // file revalidate on every request. Shipping new art under the old names
  // meant a visitor who had been by recently got the new stylesheet -- which
  // asks for the sky WITHOUT the sun, the compass, the planets, the
  // constellations and the arcs, because the overlay draws those -- together
  // with last week's overlay out of their cache, which did not draw them. Half
  // the sky simply vanished, and no amount of reloading fixed it, because
  // nothing was stale from the browser's point of view.
  var SOURCES = {
    desktop: "/celestial-overlay-desktop.ce1d927e.svg",
    mobile: "/celestial-overlay-mobile.88d4c46a.svg"
  };

  // The stripped plate, in the shapes image-set() will choose between.
  var PLATES = {
    desktopAvif1x: "/celestial-sky-desktop.75c53988.avif",
    desktopAvif2x: "/celestial-sky-desktop-2x.5a49b7ae.avif",
    desktopJpeg: "/celestial-sky-desktop.3b5929b6.jpg",
    mobileAvif: "/celestial-sky-mobile.515d9bdb.avif",
    mobileJpeg: "/celestial-sky-mobile.302e04de.jpg"
  };

  // --- why there is no clock here any more -------------------------------
  //
  // There used to be one. Every animation in the overlay was paused and driven
  // from a setInterval at twelve updates a second, dropping to four while the
  // visitor moved the mouse, on the theory that nineteen backdrop-filter panels
  // over a moving layer would re-blur on every frame and that no eye could tell
  // twelve from sixty on a sun that turns 1.2 degrees a second.
  //
  // The theory was wrong in the way that matters. Twelve updates a second is
  // not an invisible economy, it is judder -- one update every five frames on a
  // 60Hz panel -- and four is a slideshow. The complaint the clock was built to
  // answer ("the animation is laggy, and worse when I hover") was a description
  // of the clock itself.
  //
  // And the premise did not survive measurement. With all sixteen blurred
  // panels live and every animation running at the display's own rate, this
  // machine holds 60fps with a worst frame of 17.8ms and not one late frame in
  // 240 -- idle, and while the pointer moves and the page scrolls at the same
  // time. The blur was affordable all along; the throttle was not.
  //
  // So the browser runs the animations, which is what it is for: they are
  // compositor-timed, they survive a busy main thread, and they are smooth by
  // default. What is left below reduces how MUCH moves on a machine that cannot
  // keep up. It never reduces the rate -- a low rate is the very thing being
  // complained about, so trading frames for work is trading away the goal.

  // --- is anything accelerating this? -------------------------------------
  //
  // With hardware acceleration switched off, the browser rasterises every frame
  // on the CPU, and a viewport-sized vector layer is the worst possible thing
  // to ask it for. Measured on this machine with Chrome's GPU disabled, at
  // 1440x900:
  //
  //   everything, blur on ....  15fps   median frame 65.7ms
  //   blur off ...............  18fps   median frame 50.1ms
  //   no twinkles or feathers   17fps   median frame 65.7ms
  //   only the figure + wings   29fps   median frame 33.4ms
  //   the still plate ........  59fps   median frame 16.7ms
  //
  // Read the middle two rows together: cutting the motion from 149 animations
  // to 15 changed nothing at all. The cost is not how much moves, it is
  // re-rastering a screen-sized drawing in software every time anything does.
  // So the ladder has no useful rung here -- only its floor is smooth, and
  // walking down to it one rung at a time would take the better part of a
  // minute of exactly the lag we are trying to avoid.
  //
  // Hence asking outright instead of measuring. No WebGL context at all is what
  // a browser with acceleration off actually reports (verified: `webgl: false`
  // with --disable-gpu, `ANGLE Metal Renderer: Apple M5` with it on), and the
  // named software rasterisers cover the case where a context exists but
  // nothing is driving it.
  //
  // This is a default, not a veto. It is consulted only when motion is wanted,
  // so the still majority never pays for it; a visitor who asks for the sky
  // anyway still gets it, and the governor still has the last word.
  var swVerdict = null;

  function softwareRendering() {
    if (swVerdict !== null) return swVerdict;
    swVerdict = false;
    try {
      var canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      var gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (!gl) {
        // No context to be had. Acceleration is off, or so thoroughly blocked
        // that it comes to the same thing.
        swVerdict = true;
      } else {
        var name = "";
        var dbg = gl.getExtension("WEBGL_debug_renderer_info");
        if (dbg) name = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
        if (!name) name = String(gl.getParameter(gl.RENDERER) || "");
        swVerdict = /swiftshader|llvmpipe|software|basic render/i.test(name);
        // Hand the context back rather than leaving it to the collector; some
        // drivers are slow to release one and we only wanted to read a string.
        var lose = gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      }
    } catch (e) {
      // Blocked, or no canvas. Not evidence of anything, so claim nothing and
      // leave it to the governor, which measures rather than asks.
      swVerdict = false;
    }
    return swVerdict;
  }

  // --- the governor -------------------------------------------------------
  //
  // What this is for: making the page smooth rather than hoping it is. Which
  // rung a given machine needs is not something a user agent string can answer
  // and not something that can be guessed from the outside -- so it is
  // measured, here, on the machine itself, and the ladder is walked down until
  // the frames arrive on time.
  //
  // RUNGS, cheapest loss first:
  //   0  everything
  //   1  blur off                                        (perf-flat)
  //   2  and no twinkles or falling feathers             (perf-calm)
  //   3  and nothing moving but the figure, wings, halo  (perf-bare)
  //   4  the still plate
  //
  // The last rung is the reason this can promise smooth instead of aiming at it: the
  // still plate is one decoded image, so it is smooth on anything that can
  // draw a page at all. Every rung above it is an attempt to keep more of the
  // drawing than that.
  //
  // Frames are measured rather than timer lateness, deliberately.
  // backdrop-filter runs on the compositor, so a machine drowning in blur can
  // keep servicing a main-thread timer punctually while dropping half its
  // frames -- lateness measures the wrong thread and finds nothing wrong.
  //
  // Self-calibrating, because displays differ: the tenth percentile of the
  // intervals stands for what this panel can do and the median for what we are
  // getting, so a 120Hz screen is not condemned for jitter and a 30Hz one is
  // not condemned for being 30Hz. `best > 20` is a second trigger for the
  // machine that is uniformly slow, which has no late frames to count because
  // every frame is equally bad and it becomes its own baseline.
  // A new key, deliberately. Every verdict under the old one was reached by
  // measuring a page whose animation had already been throttled to twelve
  // frames, against a ladder whose rungs were partly made of that throttle --
  // so none of them mean anything here, and a visitor who was pushed to the
  // floor by the old build should not stay there. Nothing is migrated.
  var TIER_KEY = "perf:rung";
  // When that rung was decided. The head script re-probes a stale one; see the
  // comment there, which owns this rule because it has to run before the first
  // paint.
  var TIER_AT_KEY = "perf:rung:at";
  //
  // `need` is how many bad windows in a row justify leaving a rung, and it is
  // not the same at every rung because the rungs do not cost the same. Giving
  // up the panel blur is nearly free and nobody will miss it; giving up the
  // twinkles is a small loss; giving up the sun, the orrery and the compass is
  // most of the drawing, and giving up the overlay is all of it. So the deeper
  // the cut, the more evidence it takes -- four windows is about eight seconds
  // of sustained bad frames before the sky is taken away, which no hiccup will
  // ever produce and a genuinely slow machine produces immediately.
  var RUNGS = [
    { add: null,        need: 2 },
    { add: "perf-flat", need: 3 },
    { add: "perf-calm", need: 3 },
    { add: "perf-bare", need: 4 }
  ];
  var LAST_RUNG = RUNGS.length;      // one past the array: the still plate
  var GRACE_MS = 1500;               // unjudged settling time after reveal
  // Frames per window. Enough to tell a distribution from a blip, small enough
  // that a slow machine is not asked to stay slow for long while it is decided:
  // at 30ms a frame this is a second and a half, so the first reduction lands
  // about five seconds in rather than ten.
  var WINDOW = 48;
  var tier = 0;
  var stalled = false;               // rung 5 reached; stop trying to animate
  var watching = false;

  function readTier() {
    try {
      var v = parseInt(localStorage.getItem(TIER_KEY), 10);
      if (v >= 0 && v <= LAST_RUNG) return v;
    } catch (e) { /* no storage: start at the top and measure again */ }
    return 0;
  }

  function saveTier() {
    try {
      localStorage.setItem(TIER_KEY, String(tier));
      localStorage.setItem(TIER_AT_KEY, String(Date.now()));
    } catch (e) { /* no storage: this session still gets the benefit */ }
  }

  // Cumulative: rung 3 is everything rungs 1 and 2 did as well. Applied to
  // <html> so the stylesheet can key on it and so the next load can restore it
  // before the first paint.
  function applyTier() {
    for (var i = 0; i < RUNGS.length; i++) {
      var name = RUNGS[i].add;
      if (!name) continue;
      // `perf-flat` has two owners and only one of them is the governor. The
      // still tier has always been flat -- that is the visitor's choice, not
      // this machine's rung -- so a rung of 0 must not take the class off a
      // page that has motion switched off. Without this clause, choosing the
      // still background on any machine that never stepped down hands all
      // nineteen blurred panels back.
      var want = tier >= i || (name === "perf-flat" && !motionWanted());
      html.classList.toggle(name, want);
    }
  }

  // Down one rung. Nothing has to be restarted: the rungs cancel CSS animations
  // through the stylesheet and the browser is the only thing driving them, so
  // changing a class is the whole operation.
  function stepDown() {
    tier++;
    saveTier();
    if (tier >= LAST_RUNG) {
      // The floor. Give the drawing back to the plate and stop reaching for it.
      stalled = true;
      teardown();
      return;
    }
    applyTier();
  }

  function watch() {
    if (watching || stalled || tier >= LAST_RUNG) return;
    if (!window.requestAnimationFrame) return;
    watching = true;

    var iv = [];
    var prev = 0;
    var settle = 0;
    var calm = 0;
    var bad = 0;       // condemning windows in a row at this rung
    var windows = 0;   // windows judged, as a budget
    var since = 0;     // first frame seen, for the opening grace

    function step(now) {
      if (stalled) { watching = false; return; }
      // A backgrounded tab throttles rAF to about 1Hz, which is indistinguish-
      // able from a machine on its knees. Nothing measured there is worth
      // acting on, and this verdict is remembered, so samples are thrown away
      // rather than finished.
      if (document.hidden) { iv = []; prev = 0; settle = 0; since = 0; }

      if (!document.hidden) {
        // Nothing is measured for the first stretch after the overlay appears,
        // because that is the worst second of the page's life and none of it is
        // this layer's fault: the Twitch embed is building an iframe, the fonts
        // are swapping, the plate is decoding, four API calls are landing. Judge
        // the rung on that and a fast machine gets marked slow for being busy
        // once -- and the mark is written to storage and believed on every later
        // visit.
        if (!since) since = now;
        if (now - since < GRACE_MS) {
          prev = now;
          window.requestAnimationFrame(step);
          return;
        }
        // A rung change repaints and reflows; the frames right after one are
        // not evidence about the rung.
        if (settle < 12) {
          settle++;
        } else if (prev) {
          iv.push(now - prev);
        }
        prev = now;
      } else {
        prev = 0;
      }

      if (iv.length >= WINDOW) {
        var sorted = iv.slice().sort(function (a, b) { return a - b; });
        var best = Math.max(sorted[Math.floor(sorted.length * 0.1)], 6);
        var p90 = sorted[Math.floor(sorted.length * 0.9)];
        var late = 0;
        for (var k = 0; k < iv.length; k++) {
          if (iv[k] > best * 1.8) late++;
        }
        iv = [];

        windows++;

        if ((late / sorted.length > 0.15 && p90 > 20) || best > 20) {
          calm = 0;
          // One bad window is not a machine. A garbage collection, an embed
          // finishing its handshake, another program grabbing the GPU for a
          // moment -- any of those ruins a second of frames on hardware that is
          // otherwise perfectly happy, and taking a rung away is not something
          // this page undoes: it is saved and honoured on every later visit.
          // Two bad windows back to back is a machine; one is weather.
          if (++bad >= RUNGS[Math.min(tier, RUNGS.length - 1)].need) {
            bad = 0;
            // `best` is the tenth percentile, so best > 40ms means nine frames
            // in ten took longer than 40ms across the whole window -- not a
            // stall but a machine that is nowhere near able to draw this, and
            // no rung between here and the floor will save it. Stepping one at
            // a time would spend half a minute proving that. Go to the floor.
            if (best > 40) {
              while (tier < LAST_RUNG) stepDown();
            } else {
              stepDown();
            }
            if (stalled) { watching = false; return; }
            settle = 0;
            prev = 0;
          }
        } else {
          bad = 0;
          if (++calm >= 3) {
            // Three clean windows in a row. Stop watching: the rAF loop itself
            // is not free, and there is nothing left to decide.
            //
            // Written down again on the way out, with today's date, because
            // this is the rung being confirmed rather than the rung being fled.
            // A rung nothing has confirmed goes stale and gets probed; one that
            // held three clean windows has earned the week.
            if (tier > 0) saveTier();
            watching = false;
            return;
          }
        }

        // A machine that alternates bad and clean windows reaches neither exit
        // and would keep this loop running for the life of the page. Stop
        // anyway. Whatever rung it is on is one it can nearly hold, and the
        // measuring is now costing more than the answer is worth.
        if (windows >= 30) { watching = false; return; }
      }

      window.requestAnimationFrame(step);
    }

    window.requestAnimationFrame(step);
  }

  // --- the stripped plate -----------------------------------------------
  var mq = window.matchMedia(MOBILE);
  var loaded = null;  // which variant is in the DOM
  var pending = null; // which variant is being fetched

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function motionWanted() {
    // The switch is stored as the reduced-effects flag, which the inline script
    // in <head> has already put on <html> before anything painted. Reading the
    // class rather than storage keeps one source of truth.
    return !html.classList.contains("perf-lite");
  }

  // --- per-element animation setup --------------------------------------
  // Everything below runs once, on the overlay as parsed, before it is shown.

  // The brief asks for a sample of `sparkles`, not all of it, and explicitly
  // not the thousands of circles in `starfield` -- which is why starfield stays
  // in the plate and never reaches this file at all.
  function animateSparkles(svg) {
    var sparks = svg.querySelectorAll('[id="sparkles"] use');
    var wanted = Math.min(sparks.length, 48);
    // Walk a stride through the list rather than picking at random, so the
    // chosen ones are spread across the sky instead of clumping.
    var stride = sparks.length / wanted;
    for (var i = 0; i < wanted; i++) {
      var el = sparks[Math.floor(i * stride)];
      if (!el || el.classList.contains("ci-tw")) continue;
      twinkle(el, 3, 7);
    }
  }

  // The constellations' own star points, which are the filled circles and the
  // star glyphs. Their companion rings are `fill="none"` and carry an opacity
  // of their own, which a twinkle would overwrite, so they are left out.
  function animateConstellations(svg) {
    var g = svg.querySelector('[id="constellations"]');
    if (!g) return;
    var marks = g.querySelectorAll("circle, use");
    for (var i = 0; i < marks.length; i++) {
      if ((marks[i].getAttribute("fill") || "") === "none") continue;
      twinkle(marks[i], 4, 9);
    }
  }

  function twinkle(el, min, max) {
    el.classList.add("ci-tw");
    el.style.animationDuration = rand(min, max).toFixed(2) + "s";
    el.style.animationDelay = (-rand(0, max)).toFixed(2) + "s";
  }

  // Each feather falls on its own clock, and the negative delay starts them
  // mid-flight so the first cycle does not arrive as one synchronised shower.
  function animateFeathers(svg) {
    var feathers = svg.querySelectorAll('[id="falling-feathers"] path');
    for (var i = 0; i < feathers.length; i++) {
      var dur = rand(12, 18);
      feathers[i].classList.add("ci-fall");
      feathers[i].style.animationDuration = dur.toFixed(2) + "s";
      feathers[i].style.animationDelay = (-rand(0, dur)).toFixed(2) + "s";
    }
  }

  // The two eye lights are the only small ellipses in `figure`: the other three
  // belong to `halo-ring` and are an order of magnitude wider, so the radius
  // separates them without depending on document order.
  function animateEyes(svg) {
    var halo = svg.querySelector('[id="halo-ring"]');
    var all = svg.querySelectorAll('[id="figure"] ellipse');
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (halo && halo.contains(e)) continue;
      if (parseFloat(e.getAttribute("rx") || "0") > 12) continue;
      e.classList.add("ci-eye");
      // One shared clock, so the two eyes blink together as a pair.
      e.style.animationDuration = "9.5s";
    }
  }

  // getBBox reads the element's own geometry in viewBox units, which is the
  // space `transform-box: view-box` puts the origin in -- so the measurement
  // and the property agree without converting anything, and one pass serves
  // both the landscape and the portrait drawing.
  function centre(el) {
    try {
      var b = el.getBBox();
      if (!b || !b.width || !b.height) return null;
      return (b.x + b.width / 2) + "px " + (b.y + b.height / 2) + "px";
    } catch (err) {
      return null; // not rendered, or an empty group: leave the CSS default
    }
  }

  function pivotOwnCentre(svg, id) {
    var el = svg.querySelector('[id="' + id + '"]');
    if (!el) return;
    var o = centre(el);
    if (o) el.style.transformOrigin = o;
  }

  // The arcs sway about the middle of the drawing rather than about their own
  // bounding box: they are a set of sweeps across the whole sky, and their box
  // is lopsided, so turning them about its centre would slide them sideways.
  function pivotArcs(svg) {
    var el = svg.querySelector('[id="sky-arcs"]');
    if (!el) return;
    var vb = (svg.getAttribute("viewBox") || "").split(/[\s,]+/);
    if (vb.length !== 4) return;
    var cx = parseFloat(vb[0]) + parseFloat(vb[2]) / 2;
    var cy = parseFloat(vb[1]) + parseFloat(vb[3]) / 2;
    if (isNaN(cx) || isNaN(cy)) return;
    el.style.transformOrigin = cx + "px " + cy + "px";
  }

  // Five planets, each drifting on its own clock so they never line up. The
  // amplitudes are in viewBox units: ten of them is about half a degree of the
  // frame, which is slow enough to ignore and large enough to notice.
  var PLANETS = [
    { dx:  7, dy: -5, rot:  1.6, dur: 19 },
    { dx: -6, dy:  6, rot: -2.2, dur: 23 },
    { dx:  5, dy:  7, rot:  2.4, dur: 27 },
    { dx: -8, dy: -4, rot:  1.8, dur: 31 },
    { dx:  6, dy: -7, rot: -1.5, dur: 34 }
  ];

  function animatePlanets(svg) {
    var g = svg.querySelector('[id="planets"]');
    if (!g) return;
    var kids = g.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      var p = PLANETS[i % PLANETS.length];
      el.classList.add("ci-planet");
      var o = centre(el);
      if (o) el.style.transformOrigin = o;
      el.style.setProperty("--dx", p.dx + "px");
      el.style.setProperty("--dy", p.dy + "px");
      el.style.setProperty("--rot", p.rot + "deg");
      el.style.animationDuration = p.dur + "s";
      // Negative, so each starts somewhere in its cycle instead of all five
      // setting off from the same corner together.
      el.style.animationDelay = (-(p.dur * (i / kids.length))).toFixed(2) + "s";
    }
  }

  // --- the grain ----------------------------------------------------------
  //
  // `film-grain` is the top of the drawing and the only group in the overlay
  // that does not move: a viewport-sized rect under a fractalNoise filter, with
  // a viewport-sized vignette rect over it. Nothing animates either one -- but
  // while they sat in the animated SVG they were two full-frame rects in the
  // paint of a layer that invalidates on every update, and the one under
  // feTurbulence is the most expensive thing in the file to rasterise.
  //
  // So they are lifted into a layer of their own, which never invalidates and
  // whose filter therefore evaluates once instead of being exposed to the
  // animation at all. The markup is moved rather than rebuilt, so the drawing
  // is identical to the source's. The new layer keeps the overlay's viewBox and
  // `xMidYMid slice`, which is what holds every layer on one grid, and takes
  // the same z-index as the overlay while sitting later in the DOM -- so it
  // paints above the overlay and still below the veil at -1, which is precisely
  // where film-grain was in the source's own paint order.
  var SVG_URI = "http://www.w3.org/2000/svg";
  var grainHost = null;

  function liftGrain(node) {
    var grain = node.querySelector('[id="film-grain"]');
    if (!grain) return;

    if (!grainHost) {
      grainHost = document.createElement("div");
      grainHost.className = "sky-grain";
      grainHost.setAttribute("aria-hidden", "true");
      host.parentNode.insertBefore(grainHost, host.nextSibling);
    }

    var svg = document.createElementNS(SVG_URI, "svg");
    svg.setAttribute("viewBox", node.getAttribute("viewBox") || "");
    svg.setAttribute("preserveAspectRatio",
      node.getAttribute("preserveAspectRatio") || "xMidYMid slice");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    // The filter is moved across rather than copied, so there is never a second
    // element in the document answering to #grain. Nothing left in the overlay
    // references it -- the only other filtered element uses #blur4.
    var defs = document.createElementNS(SVG_URI, "defs");
    var filter = node.querySelector('[id="grain"]');
    if (filter) defs.appendChild(filter);
    svg.appendChild(defs);
    svg.appendChild(grain);

    grainHost.textContent = "";
    grainHost.appendChild(svg);
  }


  // Warm the plate that `sky-split` is about to ask for, so the swap lands on
  // an image the browser already holds. Without this, body::before has nothing
  // to paint for a frame or two and the sky drops to flat black behind an
  // overlay that is already drawn.
  //
  // This mirrors what the image-set() in the stylesheet will choose: AVIF where
  // it decodes, and the 2x file above 1dppx. If the guess is ever wrong the
  // only cost is that one file was warmed and another is fetched, which is the
  // flash this avoids -- never a broken image.
  function warmPlate() {
    var mobile = mq.matches;
    var avif = mobile
      ? PLATES.mobileAvif
      : (window.devicePixelRatio > 1 ? PLATES.desktopAvif2x : PLATES.desktopAvif1x);
    var jpeg = mobile ? PLATES.mobileJpeg : PLATES.desktopJpeg;

    function decode(url) {
      var img = new Image();
      img.src = url;
      return img.decode ? img.decode() : Promise.resolve();
    }

    // Bounded, and this matters more than it looks. `img.decode()` does not
    // settle at all on a page that is not being rendered -- open the site in a
    // background tab and the promise simply never resolves. It used to be
    // harmless: the overlay stayed unrevealed and the plate was the whole
    // picture, so a visitor arriving at that tab saw a complete drawing.
    //
    // It stopped being harmless when the stylesheet started going straight to
    // the stripped plate on `sky-pending`. Now the same stall leaves a sky with
    // the sun, the compass, the orrery and the figure cut out of it and nothing
    // drawn back -- and because `pending` is already set, nothing retries when
    // the tab is finally looked at. Permanently wrong, from a middle-click.
    //
    // So the wait has a ceiling. Past it the overlay is revealed regardless and
    // the plate paints when the browser gets round to it, which is the flash
    // this function exists to avoid -- but a flash is a world away from a
    // drawing that is missing its subject. On a visible page the decode lands
    // in a few milliseconds and the timer never fires.
    var warmed = decode(avif)["catch"](function () {
      return decode(jpeg);
    })["catch"](function () {
      /* Neither decoded: go ahead anyway. A plate that will not load is the
         same problem whether or not we waited for it. */
    });

    return Promise.race([
      warmed,
      new Promise(function (resolve) { window.setTimeout(resolve, 3000); })
    ]);
  }

  // --- load, show, remove -------------------------------------------------

  function load(variant) {
    // The governor reached its floor: the plate is the drawing now. Fetching
    // and parsing the overlay again would only buy back the problem.
    if (stalled) return;
    if (loaded === variant || pending === variant) return;
    pending = variant;

    var svgText = fetch(SOURCES[variant], { credentials: "omit" })
      .then(function (r) {
        if (!r.ok) throw new Error("overlay " + r.status);
        return r.text();
      });

    Promise.all([svgText, warmPlate()])
      .then(function (both) {
        if (pending !== variant || !motionWanted()) return;

        // Parsed as a document rather than assigned through innerHTML: this is
        // our own asset, but parsing it as SVG keeps it data either way.
        var doc = new DOMParser().parseFromString(both[0], "image/svg+xml");
        var svg = doc.documentElement;
        if (!svg || svg.nodeName.toLowerCase() !== "svg") throw new Error("not an svg");

        var node = document.importNode(svg, true);
        node.setAttribute("aria-hidden", "true");
        node.setAttribute("focusable", "false");

        // Before the animate* calls and before the append: the grain should
        // never have been in this layer, so it never goes in.
        liftGrain(node);

        animateSparkles(node);
        animateConstellations(node);
        animateFeathers(node);
        animateEyes(node);

        // The overlay goes in while the host is still at opacity 0 and the
        // plate is still the whole picture, so none of this is on screen yet.
        // getBBox needs it rendered, which is why the pivots come after.
        host.textContent = "";
        host.appendChild(node);

        pivotOwnCentre(node, "sun");
        pivotOwnCentre(node, "compass");
        pivotArcs(node);
        animatePlanets(node);

        loaded = variant;
        pending = null;
        reveal();
      })
      ["catch"](function () {
        // Give the plate back its missing half. At load the stylesheet was
        // told the overlay was coming (`sky-pending`) and went straight to the
        // stripped sky to save fetching a full plate it would have covered --
        // so unlike every other failure path here, this one has to undo
        // something: without this the visitor keeps a sky with the furniture
        // taken out of it and nothing drawn back. Clearing the flag re-selects
        // the full plate, which is fetched now, late and only on this path.
        // Still nothing worth telling the visitor.
        html.classList.remove("sky-pending");
        if (pending === variant) pending = null;
      });
  }

  // Both halves change on one frame: the class that strips the plate and the
  // one that shows the overlay are set in the same task, so the style
  // recalculation that follows sees both. There is no frame in which the sun
  // and the planets have been taken out of the image and not yet drawn back.
  function reveal() {
    html.classList.add("sky-split");
    host.classList.add("is-ready");
    if (grainHost) grainHost.classList.add("is-ready");
    // After the classes: the animations have been running since the overlay was
    // appended, but there is no sense measuring them until it is on screen.
    watch();
  }

  // And the reverse, in the reverse order, for the same reason.
  function teardown() {
    html.classList.remove("sky-split");
    // The load-time flag goes too, so a later still->live switch takes the
    // seamless path: full plate held (it is cached by then) until the overlay
    // is ready, rather than a stripped sky waiting for it.
    html.classList.remove("sky-pending");
    host.classList.remove("is-ready");
    host.textContent = "";
    if (grainHost) {
      grainHost.classList.remove("is-ready");
      grainHost.textContent = "";
    }
    loaded = null;
    pending = null;
  }

  function pick() {
    return mq.matches ? "mobile" : "desktop";
  }

  // Set when the visitor presses the switch against a floor they have already
  // been put on. The check below is a default, not a veto: it answers the
  // first time, and after that the person asking gets the benefit of the doubt
  // and the governor -- which measures rather than asks -- has the last word.
  var overridden = false;

  // The floor, chosen without measuring. Asked wherever motion starts being
  // wanted rather than only at init: the backdrop ships off, so on a first
  // visit init has nothing to decide and the switch is where the question
  // actually arises. That was the one path that loaded the whole overlay onto
  // a machine no rung above the floor can help, and then spent half a minute
  // of visible lag walking down to the floor it could have started on.
  function floorIfSoftware() {
    if (stalled || overridden || !motionWanted()) return false;
    if (!softwareRendering()) return false;
    tier = LAST_RUNG;
    stalled = true;
    saveTier();
    applyTier();
    // The head script set this expecting an overlay that is now never coming;
    // without clearing it the visitor keeps a sky with its sun and compass cut
    // out and nothing drawn back.
    html.classList.remove("sky-pending");
    return true;
  }

  // `asked` means the visitor just moved the switch, as opposed to the page
  // working out what to do at load.
  function sync(asked) {
    // A machine judged all the way to the floor stops trying, which is right on
    // a reload and wrong here: the visitor has just explicitly asked for the
    // animated sky, and without this the switch does nothing whatsoever and
    // gives no hint as to why. So the request buys back a rung and another go.
    // If the machine really cannot hold it, the governor is still watching and
    // will put it back on the floor within seconds -- but that is a measurement
    // answering a request, rather than a verdict refusing to hear one.
    if (asked && stalled && motionWanted()) {
      overridden = true;
      stalled = false;
      if (tier >= LAST_RUNG) {
        tier = LAST_RUNG - 1;
        saveTier();
        applyTier();
      }
    }
    if (motionWanted()) {
      if (floorIfSoftware()) return;
      load(pick());
    } else if (loaded || pending) teardown();
  }

  // The settings switch calls this. Everything else about the preference --
  // storing it, and putting the class on <html> before first paint -- belongs
  // to script.js and the inline head script, which run whether or not the
  // overlay ever loads.
  window.CelestialSky = { sync: sync };

  // The rung this machine reached last time, reapplied before anything is
  // built. The inline head script has already put these classes on <html> for
  // the first paint; this is the same answer read from the same place, and it
  // also covers the case where that script could not reach storage.
  tier = readTier();
  if (tier >= LAST_RUNG) stalled = true;
  applyTier();

  // sync() asks floorIfSoftware() before it reaches for the overlay, so this
  // covers the load path and the switch alike. The verdict is saved, so the
  // next visit is right from the first paint rather than after a swap -- and it
  // is re-asked every visit, so turning acceleration back on simply works.
  sync();

  // The two drawings have different viewBoxes and different pivot points, so
  // crossing the breakpoint means fetching the other one rather than restyling
  // this one.
  var onChange = function () {
    if (!motionWanted()) return;
    var next = pick();
    if (next !== loaded) load(next);
  };
  if (mq.addEventListener) mq.addEventListener("change", onChange);
  else if (mq.addListener) mq.addListener(onChange);

  // Hold the animations while the tab is not being looked at. There is no
  // IntersectionObserver here on purpose: the overlay is `position: fixed` and
  // covers the viewport, so it is never off screen and an observer on it would
  // report "visible" for the life of the page.
  document.addEventListener("visibilitychange", function () {
    // Back in view: if there is still a decision outstanding, resume measuring.
    // Nothing sampled in a backgrounded tab is worth acting on -- rAF is
    // throttled to about 1Hz there, which reads exactly like a machine on its
    // knees.
    if (!document.hidden && loaded && !stalled) watch();
    host.classList.toggle("is-paused", document.hidden);
  });
})();
