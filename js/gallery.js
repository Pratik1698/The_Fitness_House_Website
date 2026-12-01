(function () {
  "use strict";

  function initGalleryLightbox() {
    var galleryLinks = Array.from(
      document.querySelectorAll("#gallery .gal-grid a.gallery-image")
    );

    if (!galleryLinks.length) {
      return;
    }

    var lightbox = document.createElement("div");
    lightbox.className = "gallery-lightbox";
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-modal", "true");
    lightbox.setAttribute("aria-label", "Image gallery lightbox");
    lightbox.setAttribute("aria-hidden", "true");
    lightbox.innerHTML =
      '<button class="gallery-lightbox-close" type="button" aria-label="Close gallery">×</button>' +
      '<button class="gallery-lightbox-prev" type="button" aria-label="Previous image">‹</button>' +
      '<div class="gallery-lightbox-inner">' +
        '<img class="gallery-lightbox-image" src="" alt="Gallery image">' +
        '<div class="gallery-lightbox-thumbs"></div>' +
      '</div>' +
      '<button class="gallery-lightbox-next" type="button" aria-label="Next image">›</button>';

    document.body.appendChild(lightbox);

    var lightboxImage = lightbox.querySelector(".gallery-lightbox-image");
    var thumbsContainer = lightbox.querySelector(".gallery-lightbox-thumbs");
    var closeBtn = lightbox.querySelector(".gallery-lightbox-close");
    var prevBtn = lightbox.querySelector(".gallery-lightbox-prev");
    var nextBtn = lightbox.querySelector(".gallery-lightbox-next");

    var current = 0;
    var startX = 0;
    var lastFocusedElement = null;

    function showImage(index) {
      current = (index + galleryLinks.length) % galleryLinks.length;
      var img = galleryLinks[current].querySelector("img");
      if (!img) return;

      lightboxImage.src = img.src;
      lightboxImage.alt = img.alt || "Gallery image " + (current + 1);

      Array.from(thumbsContainer.children).forEach(function (thumb, i) {
        var isActive = i === current;
        thumb.classList.toggle("active", isActive);
        thumb.setAttribute("aria-current", isActive ? "true" : "false");
      });
    }

    function nextImage() {
      showImage(current + 1);
    }

    function previousImage() {
      showImage(current - 1);
    }

    function openLightbox() {
      lastFocusedElement = document.activeElement;
      lightbox.classList.add("active");
      lightbox.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      closeBtn.focus();
    }

    function closeLightbox() {
      lightbox.classList.remove("active");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
        lastFocusedElement.focus();
      }
      lastFocusedElement = null;
    }

    galleryLinks.forEach(function (link, index) {
      var img = link.querySelector("img");
      if (!img) return;

      var thumb = document.createElement("button");
      thumb.className = "gallery-lightbox-thumb";
      thumb.type = "button";
      thumb.setAttribute("aria-label", "View image " + (index + 1) + " of " + galleryLinks.length);
      thumb.setAttribute("aria-current", "false");

      var thumbImg = document.createElement("img");
      thumbImg.src = img.src;
      thumbImg.alt = "";

      thumb.appendChild(thumbImg);
      thumbsContainer.appendChild(thumb);

      thumb.addEventListener("click", function () {
        showImage(index);
      });

      link.addEventListener("click", function (event) {
        event.preventDefault();
        showImage(index);
        openLightbox();
      });
    });

    nextBtn.addEventListener("click", nextImage);
    prevBtn.addEventListener("click", previousImage);
    closeBtn.addEventListener("click", closeLightbox);

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (!lightbox.classList.contains("active")) return;

      if (event.key === "ArrowRight") nextImage();
      if (event.key === "ArrowLeft") previousImage();
      if (event.key === "Escape") closeLightbox();
    });

    lightbox.addEventListener(
      "touchstart",
      function (event) {
        startX = event.changedTouches[0].screenX;
      },
      { passive: true }
    );

    lightbox.addEventListener(
      "touchend",
      function (event) {
        var endX = event.changedTouches[0].screenX;
        var difference = endX - startX;

        if (Math.abs(difference) > 50) {
          if (difference < 0) {
            nextImage();
          } else {
            previousImage();
          }
        }
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGalleryLightbox);
  } else {
    initGalleryLightbox();
  }
})();
