// ---------------------------------------------------------------------------
// The living backdrop
//
// The page's backdrop is one drawing split in two. Everything that never moves
// is a flat AVIF behind the page (see `body::before` in style.css). The six
// layers that do move -- the orrery, both wings, the figure, the falling
// feathers and the sparkles -- are kept as vector and fetched here, then laid
// over that image on the same viewBox so the two halves line up.
//
// It is fetched rather than inlined so the HTML stays small and the page never
// waits on it: first paint is the flat plate, which is the whole picture minus
// its movement. If this file never runs, or the fetch fails, or the visitor has
// no JavaScript, that plate is simply what they keep.
//
// Which parts move, and how fast, is the design's call and lives in style.css.
// This file only decides *which elements* carry the per-element animations --
// the ones that need a different delay each, which cannot be written as a
// static rule -- and when the whole thing should stop.
// ---------------------------------------------------------------------------
(function () {
  "use strict";

  var host = document.querySelector(".sky-live");
  if (!host || !window.fetch || !window.DOMParser) return;

  var MOBILE = "(max-width: 600px)";
  var SOURCES = {
    desktop: "/celestial-overlay-desktop.svg",
    mobile: "/celestial-overlay-mobile.svg"
  };

  var mq = window.matchMedia(MOBILE);
  var loaded = null; // which variant is in the DOM
  var pending = null; // which variant is being fetched

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  // The brief asks for a sample of `sparkles`, not all of it, and explicitly
  // not the thousands of circles in `starfield` -- which is why starfield is
  // baked into the flat plate and never reaches this file at all.
  function animateSparkles(svg) {
    var sparks = svg.querySelectorAll('[id="sparkles"] use');
    var wanted = Math.min(sparks.length, 48);
    // Walk a stride through the list rather than picking at random, so the
    // chosen ones are spread across the sky instead of clumping.
    var stride = sparks.length / wanted;
    for (var i = 0; i < wanted; i++) {
      var el = sparks[Math.floor(i * stride)];
      if (!el || el.classList.contains("ci-tw")) continue;
      el.classList.add("ci-tw");
      el.style.animationDuration = rand(3, 7).toFixed(2) + "s";
      el.style.animationDelay = (-rand(0, 7)).toFixed(2) + "s";
    }
    return wanted;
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
    return feathers.length;
  }

  // The two eye lights are the only small ellipses in `figure`: the other
  // three belong to `halo-ring` and are an order of magnitude wider, so the
  // radius separates them without depending on document order.
  function animateEyes(svg) {
    var halo = svg.querySelector('[id="halo-ring"]');
    var all = svg.querySelectorAll('[id="figure"] ellipse');
    var found = 0;
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (halo && halo.contains(e)) continue;
      if (parseFloat(e.getAttribute("rx") || "0") > 12) continue;
      e.classList.add("ci-eye");
      // One shared clock, so the two eyes blink together as a pair.
      e.style.animationDuration = "9.5s";
      found++;
    }
    return found;
  }

  function load(variant) {
    if (loaded === variant || pending === variant) return;
    pending = variant;

    fetch(SOURCES[variant], { credentials: "omit" })
      .then(function (r) {
        if (!r.ok) throw new Error("overlay " + r.status);
        return r.text();
      })
      .then(function (text) {
        // Parsed as a document rather than assigned through innerHTML: this is
        // our own asset, but parsing it as SVG keeps it data either way.
        var doc = new DOMParser().parseFromString(text, "image/svg+xml");
        var svg = doc.documentElement;
        if (!svg || svg.nodeName.toLowerCase() !== "svg") throw new Error("not an svg");
        if (pending !== variant) return; // the viewport changed while fetching

        var node = document.importNode(svg, true);
        node.setAttribute("aria-hidden", "true");
        node.setAttribute("focusable", "false");

        animateSparkles(node);
        animateFeathers(node);
        animateEyes(node);

        host.textContent = "";
        host.appendChild(node);
        loaded = variant;
        pending = null;

        // A separate task, so the fade runs rather than being collapsed into
        // the same style recalculation that inserted the node. Deliberately a
        // timeout and not requestAnimationFrame: rAF does not fire while the
        // page is unpainted -- a tab opened in the background, a hidden
        // window -- which would leave the overlay at opacity 0 and the sky
        // empty until the visitor happened to look at it.
        setTimeout(function () {
          host.classList.add("is-ready");
        }, 32);
      })
      .catch(function () {
        // The flat plate is already a complete picture, so there is nothing to
        // fall back to and nothing worth telling the visitor.
        if (pending === variant) pending = null;
      });
  }

  function pick() {
    return mq.matches ? "mobile" : "desktop";
  }

  load(pick());

  // The two drawings have different viewBoxes and different pivot points, so
  // crossing the breakpoint means fetching the other one rather than restyling
  // this one.
  var onChange = function () {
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
