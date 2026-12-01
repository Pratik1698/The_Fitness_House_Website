(function () {
  "use strict";

  function initNavigation() {
    var nav = document.querySelector("header.nav");
    var burger = document.getElementById("burgerBtn");
    var links = document.getElementById("navLinks");

    if (!nav) {
      return;
    }

    var navAnchors = links ? Array.from(links.querySelectorAll('a[href^="#"]')) : [];
    var trackedSections = navAnchors
      .map(function (anchor) {
        var id = anchor.getAttribute("href").slice(1);
        var section = document.getElementById(id);
        return section ? { id: id, section: section, anchor: anchor } : null;
      })
      .filter(Boolean);

    function setActiveLink(activeId) {
      navAnchors.forEach(function (anchor) {
        var isMatch = anchor.getAttribute("href") === "#" + activeId;
        anchor.classList.toggle("active", isMatch);
        if (isMatch) {
          anchor.setAttribute("aria-current", "location");
        } else {
          anchor.removeAttribute("aria-current");
        }
      });
    }

    function updateNavOnScroll() {
      var scrollY = window.scrollY || window.pageYOffset;
      nav.classList.toggle("scrolled", scrollY > 40);

      if (!trackedSections.length) {
        return;
      }

      // If near bottom of page, highlight Contact (#visit)
      var doc = document.documentElement;
      if (window.innerHeight + scrollY >= doc.scrollHeight - 24) {
        setActiveLink(trackedSections[trackedSections.length - 1].id);
        return;
      }

      var offset = nav.offsetHeight + 48;
      var currentId = trackedSections[0].id;

      // Sort by DOM top offset so sections out of nav order still match accurately
      trackedSections
        .slice()
        .sort(function (a, b) {
          return a.section.offsetTop - b.section.offsetTop;
        })
        .forEach(function (item) {
          if (scrollY + offset >= item.section.offsetTop) {
            currentId = item.id;
          }
        });

      setActiveLink(currentId);
    }

    var scrollTicking = false;
    function onScroll() {
      if (scrollTicking) return;
      scrollTicking = true;
      window.requestAnimationFrame(function () {
        updateNavOnScroll();
        scrollTicking = false;
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    updateNavOnScroll();

    if (!burger || !links) {
      return;
    }

    function closeMenu(returnFocus) {
      if (!links.classList.contains("open")) return;
      links.classList.remove("open");
      nav.classList.remove("menu-open");
      burger.setAttribute("aria-expanded", "false");
      document.body.classList.remove("menu-open");
      if (returnFocus) {
        burger.focus();
      }
    }

    burger.setAttribute("aria-expanded", "false");

    burger.addEventListener("click", function () {
      var isOpen = links.classList.toggle("open");
      nav.classList.toggle("menu-open", isOpen);
      burger.setAttribute("aria-expanded", String(isOpen));
      document.body.classList.toggle("menu-open", isOpen);
      if (isOpen && navAnchors.length) {
        window.requestAnimationFrame(function () {
          navAnchors[0].focus();
        });
      }
    });

    navAnchors.forEach(function (anchor) {
      anchor.addEventListener("click", function () {
        var targetId = anchor.getAttribute("href").slice(1);
        setActiveLink(targetId);
        closeMenu(false);
      });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeMenu(true);
      }
    });

    document.addEventListener("click", function (event) {
      if (!links.classList.contains("open")) return;
      if (!links.contains(event.target) && !burger.contains(event.target)) {
        closeMenu(false);
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 800) {
        closeMenu(false);
      }
      updateNavOnScroll();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initNavigation);
  } else {
    initNavigation();
  }
})();
