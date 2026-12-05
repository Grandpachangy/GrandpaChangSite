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

  // --- the stripped plate -----------------------------------------------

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

    return decode(avif)["catch"](function () {
      return decode(jpeg);
    })["catch"](function () {
      /* Neither decoded: go ahead anyway. A plate that will not load is the
         same problem whether or not we waited for it. */
    });
  }

  // --- load, show, remove -------------------------------------------------

  function load(variant) {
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
    loaded = null;
    pending = null;
  }

  function pick() {
    return mq.matches ? "mobile" : "desktop";
  }

  function sync() {
    if (motionWanted()) load(pick());
    else if (loaded || pending) teardown();
  }

  // The settings switch calls this. Everything else about the preference --
  // storing it, and putting the class on <html> before first paint -- belongs
  // to script.js and the inline head script, which run whether or not the
  // overlay ever loads.
  window.CelestialSky = { sync: sync };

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

  // Stop the clock when the tab is not being looked at. There is no
  // IntersectionObserver here on purpose: the overlay is `position: fixed` and
  // covers the viewport, so it is never off screen and an observer on it would
  // report "visible" for the life of the page.
  document.addEventListener("visibilitychange", function () {
    host.classList.toggle("is-paused", document.hidden);
  });
})();
