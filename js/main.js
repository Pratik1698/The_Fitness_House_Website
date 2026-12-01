(function () {
  "use strict";

  function initAnimations() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    // Tag key section blocks before attaching reveal observer
    document.querySelectorAll(".section-head").forEach(function (el) {
      el.classList.add("reveal");
    });

    var aboutCopy = document.querySelector(".about > div:last-child");
    if (aboutCopy) aboutCopy.classList.add("reveal", "reveal-right");

    var aboutMedia = document.querySelector(".about-media");
    if (aboutMedia) aboutMedia.classList.add("reveal", "reveal-left");

    var visitList = document.querySelector(".visit-list");
    if (visitList) visitList.classList.add("reveal");

    var visitActions = document.querySelector(".visit-actions");
    if (visitActions) visitActions.classList.add("reveal", "reveal-d2");

    document.querySelectorAll(".map-card, .hours-card").forEach(function (el, i) {
      el.classList.add("reveal", "reveal-d" + (i + 1));
    });

    document.querySelectorAll(".watch-card").forEach(function (el, i) {
      el.classList.add("reveal", "reveal-d" + (i + 1));
    });

    // Generic reveal observer
    var revealEls = document.querySelectorAll(
      ".reveal, .reveal-left, .reveal-right, .section-head"
    );
    var revealObs = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach(function (el) {
      revealObs.observe(el);
    });

    // Grid stagger observers
    function observeOnce(selector, threshold) {
      var grid = document.querySelector(selector);
      if (!grid) return null;
      new IntersectionObserver(
        function (entries, obs) {
          if (entries[0].isIntersecting) {
            grid.classList.add("visible");
            obs.disconnect();
          }
        },
        { threshold: threshold }
      ).observe(grid);
      return grid;
    }

    observeOnce(".membership-cards", 0.1);
    observeOnce(".programs-grid", 0.08);
    observeOnce(".gal-grid", 0.08);

    // Subtle parallax on about image
    var aboutImg = document.querySelector(".about-media img");
    if (aboutImg) {
      window.addEventListener(
        "scroll",
        function () {
          var rect = aboutImg.closest(".about-media").getBoundingClientRect();
          var vy = rect.top / window.innerHeight;
          var shift = Math.round(vy * 18);
          aboutImg.style.transform = "translateY(" + shift + "px)";
        },
        { passive: true }
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAnimations);
  } else {
    initAnimations();
  }
})();
