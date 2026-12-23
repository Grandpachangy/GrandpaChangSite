// The clip page's poster is a picture until it is pressed.
//
// Same bargain as a card on the home page: nothing is requested from Twitch
// until someone asks for the video, so the press is the consent for this one
// embed and there is no banner to answer first. An external file rather than
// an inline script because the policy in vercel.json allows no inline script
// it has not hashed, and this page is rendered by a function rather than
// sitting in the pages csp-hashes.py reads.
(function () {
  "use strict";

  var stage = document.getElementById("clip-stage");
  var play = document.getElementById("clip-play");
  if (!stage || !play) return;

  play.addEventListener("click", function () {
    var id = stage.dataset.clipId;
    if (!id) return;

    var frame = document.createElement("iframe");
    // location.hostname rather than a baked-in domain, so this keeps working
    // on a preview deployment -- Twitch rejects an embed whose parent does not
    // match the page it is actually on.
    frame.src = "https://clips.twitch.tv/embed?clip=" + encodeURIComponent(id) +
                "&parent=" + encodeURIComponent(location.hostname) + "&autoplay=true";
    frame.title = "Twitch clip";
    frame.allowFullscreen = true;
    frame.setAttribute("scrolling", "no");
    stage.replaceChildren(frame);
  });
})();
