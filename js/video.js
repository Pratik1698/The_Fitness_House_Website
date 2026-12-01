(function () {
  "use strict";

  function initTourVideo() {
    var tourCard = document.getElementById("tourCard");
    var tourVideo = document.getElementById("tourVideo");
    var playBtn = document.getElementById("playBtn");
    var muteBtn = document.getElementById("muteBtn");
    var muteIcon = document.getElementById("muteIcon");

    var mutedIconSVG =
      '<path d="M11 5 6 9H2v6h4l5 4V5z"/>' +
      '<line x1="23" y1="9" x2="17" y2="15"/>' +
      '<line x1="17" y1="9" x2="23" y2="15"/>';
    var unmutedIconSVG =
      '<path d="M11 5 6 9H2v6h4l5 4V5z"/>' +
      '<path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>';

    function togglePlayPause() {
      if (tourVideo.paused) {
        tourVideo.play().catch(function () {});
      } else {
        tourVideo.pause();
      }
    }

    if (tourCard && tourVideo && playBtn) {
      playBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        togglePlayPause();
      });

      tourCard.addEventListener("click", function (event) {
        if (muteBtn && (event.target === muteBtn || muteBtn.contains(event.target))) return;
        if (event.target === playBtn || playBtn.contains(event.target)) return;
        togglePlayPause();
      });

      tourVideo.addEventListener("play", function () {
        tourCard.classList.add("playing");
      });

      tourVideo.addEventListener("pause", function () {
        tourCard.classList.remove("playing");
      });
    }

    if (muteBtn && tourVideo) {
      muteBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        tourVideo.muted = !tourVideo.muted;

        if (!tourVideo.muted) {
          tourVideo.play().catch(function () {});
        }

        if (muteIcon) {
          muteIcon.innerHTML = tourVideo.muted ? mutedIconSVG : unmutedIconSVG;
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTourVideo);
  } else {
    initTourVideo();
  }
})();
