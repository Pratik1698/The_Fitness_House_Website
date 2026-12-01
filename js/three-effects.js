(function () {
  "use strict";

  var THREE_CDN_URL =
    "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
  var MAX_STAGE_SIZE = 320;
  var TABLET_MAX_WIDTH = 900;

  var reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

  var threePromise = null;
  var sharedRenderer = null;
  var sharedDpr = 1;
  var webglDisabled = false;
  var rafId = null;

  var scenes = [];
  var pointerTarget = { x: 0, y: 0 };
  var pointerCurrent = { x: 0, y: 0 };
  var pointerListenerBound = false;
  var tiltBoundElements = new WeakSet();

  /* =========================================================
     UTILITY HELPERS
     ========================================================= */

  function canUseInteractivePointer() {
    return (
      finePointerQuery.matches &&
      window.innerWidth > TABLET_MAX_WIDTH &&
      !reducedMotionQuery.matches
    );
  }

  function getTargetDpr() {
    if (window.innerWidth <= TABLET_MAX_WIDTH) {
      return Math.min(window.devicePixelRatio || 1, 1.25);
    }
    return Math.min(window.devicePixelRatio || 1, 1.5);
  }

  function scheduleIdle(callback) {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(callback, { timeout: 180 });
    } else {
      window.setTimeout(callback, 60);
    }
  }

  /* =========================================================
     REUSABLE DESKTOP DEPTH TILT (Programs + Future Sections)
     ========================================================= */

  function bindDepthTiltElement(el, options) {
    if (!el || tiltBoundElements.has(el)) {
      return;
    }
    tiltBoundElements.add(el);

    var maxTilt = (options && options.maxTilt) || 4.2;
    var liftPx = (options && typeof options.lift === "number") ? options.lift : -4;
    var framePending = false;
    var lastEvent = null;

    function resetTilt() {
      el.classList.remove("is-tilting");
      el.style.setProperty("--tilt-rx", "0deg");
      el.style.setProperty("--tilt-ry", "0deg");
      el.style.setProperty("--tilt-ty", "0px");
    }

    function applyTilt() {
      framePending = false;
      if (!lastEvent || !canUseInteractivePointer()) {
        resetTilt();
        return;
      }

      var rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      var nx = (lastEvent.clientX - rect.left) / rect.width - 0.5;
      var ny = (lastEvent.clientY - rect.top) / rect.height - 0.5;

      // Clamp to [-0.5, 0.5] and map to restrained rotation
      nx = Math.max(-0.5, Math.min(0.5, nx));
      ny = Math.max(-0.5, Math.min(0.5, ny));

      var rx = (-ny * 2 * maxTilt).toFixed(2);
      var ry = (nx * 2 * maxTilt).toFixed(2);

      el.classList.add("is-tilting");
      el.style.setProperty("--tilt-rx", rx + "deg");
      el.style.setProperty("--tilt-ry", ry + "deg");
      el.style.setProperty("--tilt-ty", liftPx + "px");
    }

    el.addEventListener("pointerenter", function () {
      if (!canUseInteractivePointer()) return;
      el.style.setProperty("--tilt-ty", liftPx + "px");
    });

    el.addEventListener("pointermove", function (event) {
      if (!canUseInteractivePointer()) return;
      lastEvent = event;
      if (!framePending) {
        framePending = true;
        window.requestAnimationFrame(applyTilt);
      }
    });

    el.addEventListener("pointerleave", resetTilt);
    el.addEventListener("pointercancel", resetTilt);
    window.addEventListener("blur", resetTilt);
  }

  function registerDepthTilt(selector, options) {
    if (!selector) return;
    document.querySelectorAll(selector).forEach(function (el) {
      bindDepthTiltElement(el, options);
    });
  }

  /* =========================================================
     THREE.JS LAZY LOADER & SINGLE SHARED RENDERER
     ========================================================= */

  function loadThree() {
    if (threePromise) {
      return threePromise;
    }
    threePromise = import(THREE_CDN_URL).catch(function (err) {
      webglDisabled = true;
      setAllStagesFallback();
      if (window.console && console.warn) {
        console.warn("[TFH 3D] Three.js module unavailable; using static fallback.", err);
      }
      return null;
    });
    return threePromise;
  }

  function ensureSharedRenderer(THREE) {
    if (sharedRenderer || webglDisabled) {
      return sharedRenderer;
    }

    try {
      var offscreenCanvas = document.createElement("canvas");
      var renderer = new THREE.WebGLRenderer({
        canvas: offscreenCanvas,
        alpha: true,
        antialias: true,
        powerPreference: "low-power"
      });

      sharedDpr = getTargetDpr();
      renderer.setPixelRatio(sharedDpr);
      renderer.setSize(MAX_STAGE_SIZE, MAX_STAGE_SIZE, false);
      renderer.setClearColor(0x000000, 0);
      renderer.setScissorTest(true);

      offscreenCanvas.addEventListener("webglcontextlost", function (event) {
        event.preventDefault();
        stopLoop();
        setAllStagesFallback();
      });

      offscreenCanvas.addEventListener("webglcontextrestored", function () {
        if (!reducedMotionQuery.matches) {
          scenes.forEach(function (entry) {
            entry.stage.classList.add("is-webgl-ready");
          });
          startLoopIfNeeded();
        }
      });

      sharedRenderer = renderer;
      return sharedRenderer;
    } catch (err) {
      webglDisabled = true;
      setAllStagesFallback();
      if (window.console && console.warn) {
        console.warn("[TFH 3D] WebGL initialization failed; using static fallback.", err);
      }
      return null;
    }
  }

  function setAllStagesFallback() {
    scenes.forEach(function (entry) {
      entry.stage.classList.remove("is-webgl-ready");
    });
  }

  /* =========================================================
     PROCEDURAL 3D SCENES (HERO & ABOUT)
     ========================================================= */

  function createSharedPalette(THREE) {
    return {
      obsidian: new THREE.MeshStandardMaterial({
        color: 0x161412,
        metalness: 0.85,
        roughness: 0.3
      }),
      gold: new THREE.MeshStandardMaterial({
        color: 0xd4a017,
        metalness: 0.92,
        roughness: 0.22
      }),
      brightGold: new THREE.MeshStandardMaterial({
        color: 0xf0c975,
        metalness: 0.94,
        roughness: 0.18
      })
    };
  }

  function createHeroScene(THREE) {
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0.18, 5.2);

    var ambient = new THREE.AmbientLight(0xfff5dc, 0.8);
    var keyLight = new THREE.DirectionalLight(0xf0c975, 2.2);
    keyLight.position.set(3, 4, 4);
    var rimLight = new THREE.DirectionalLight(0xf3efe6, 1.15);
    rimLight.position.set(-3, -1.5, 3);
    var fillLight = new THREE.PointLight(0xd4a017, 1.0, 10);
    fillLight.position.set(0, -2.2, 2.4);

    scene.add(ambient, keyLight, rimLight, fillLight);

    var mats = createSharedPalette(THREE);
    var root = new THREE.Group();
    var dumbbell = new THREE.Group();

    // Knurled gold center bar
    var barGeo = new THREE.CylinderGeometry(0.105, 0.105, 2.38, 20);
    var bar = new THREE.Mesh(barGeo, mats.gold);
    bar.rotation.z = Math.PI / 2;
    dumbbell.add(bar);

    // Collars & inner/outer plates + gold bevel rings
    var collarGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.13, 20);
    var innerPlateGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.18, 28);
    var outerPlateGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.15, 28);
    var innerRingGeo = new THREE.TorusGeometry(0.56, 0.022, 10, 32);
    var outerRingGeo = new THREE.TorusGeometry(0.43, 0.018, 10, 28);
    var capGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.08, 16);

    [-1, 1].forEach(function (side) {
      var collar = new THREE.Mesh(collarGeo, mats.brightGold);
      collar.rotation.z = Math.PI / 2;
      collar.position.x = side * 0.68;
      dumbbell.add(collar);

      var innerPlate = new THREE.Mesh(innerPlateGeo, mats.obsidian);
      innerPlate.rotation.z = Math.PI / 2;
      innerPlate.position.x = side * 0.87;
      dumbbell.add(innerPlate);

      var innerRing = new THREE.Mesh(innerRingGeo, mats.gold);
      innerRing.rotation.y = Math.PI / 2;
      innerRing.position.x = side * 0.785;
      dumbbell.add(innerRing);

      var outerPlate = new THREE.Mesh(outerPlateGeo, mats.obsidian);
      outerPlate.rotation.z = Math.PI / 2;
      outerPlate.position.x = side * 1.07;
      dumbbell.add(outerPlate);

      var outerRing = new THREE.Mesh(outerRingGeo, mats.brightGold);
      outerRing.rotation.y = Math.PI / 2;
      outerRing.position.x = side * 1.15;
      dumbbell.add(outerRing);

      var cap = new THREE.Mesh(capGeo, mats.gold);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = side * 1.21;
      dumbbell.add(cap);
    });

    dumbbell.rotation.set(0.28, -0.35, 0.32);
    root.add(dumbbell);

    // Subtle brushed-gold orbital ring
    var haloGeo = new THREE.TorusGeometry(1.52, 0.014, 10, 56);
    var halo = new THREE.Mesh(haloGeo, mats.brightGold);
    halo.rotation.set(1.12, 0.25, 0);
    root.add(halo);

    scene.add(root);

    return {
      scene: scene,
      camera: camera,
      update: function (elapsed, pointer, scrollTilt) {
        dumbbell.rotation.y = -0.35 + elapsed * 0.32 + pointer.x * 0.18;
        dumbbell.rotation.x = 0.28 + pointer.y * 0.14 + (scrollTilt || 0) * 0.14;
        dumbbell.position.y = Math.sin(elapsed * 1.15) * 0.055;

        halo.rotation.z = elapsed * 0.18;
        halo.rotation.y = 0.25 + pointer.x * 0.12 + (scrollTilt || 0) * 0.08;
      }
    };
  }

  function createAboutScene(THREE) {
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0, 4.3);

    var ambient = new THREE.AmbientLight(0xfff5dc, 0.85);
    var keyLight = new THREE.DirectionalLight(0xf0c975, 2.1);
    keyLight.position.set(3, 3, 4);
    var rimLight = new THREE.DirectionalLight(0xf3efe6, 1.0);
    rimLight.position.set(-3, -2, 3);

    scene.add(ambient, keyLight, rimLight);

    var mats = createSharedPalette(THREE);
    var root = new THREE.Group();

    var outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.068, 18, 48),
      mats.gold
    );
    var innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.73, 0.042, 14, 40),
      mats.obsidian
    );
    var core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      mats.brightGold
    );

    outerRing.rotation.set(0.35, 0.2, 0);
    innerRing.rotation.set(-0.45, 0.35, 0);
    root.add(outerRing, innerRing, core);
    scene.add(root);

    return {
      scene: scene,
      camera: camera,
      update: function (elapsed, pointer, scrollTilt) {
        outerRing.rotation.y = 0.2 + elapsed * 0.35 + pointer.x * 0.12;
        outerRing.rotation.x = 0.35 + Math.sin(elapsed * 0.6) * 0.08 + pointer.y * 0.1 + (scrollTilt || 0) * 0.12;

        innerRing.rotation.y = 0.35 - elapsed * 0.28;
        innerRing.rotation.z = elapsed * 0.22;

        core.rotation.y = elapsed * 0.45;
        core.rotation.x = elapsed * 0.25;
      }
    };
  }

  var SCENE_FACTORIES = {
    hero: createHeroScene,
    about: createAboutScene
  };

  /* =========================================================
     ANIMATION LOOP & VIEWPORT / TAB LIFECYCLE
     ========================================================= */

  function bindGlobalPointer() {
    if (pointerListenerBound) return;
    pointerListenerBound = true;

    window.addEventListener(
      "pointermove",
      function (event) {
        if (!canUseInteractivePointer()) {
          pointerTarget.x = 0;
          pointerTarget.y = 0;
          return;
        }
        pointerTarget.x = (event.clientX / window.innerWidth) * 2 - 1;
        pointerTarget.y = -((event.clientY / window.innerHeight) * 2 - 1);
      },
      { passive: true }
    );
  }

  function renderFrame(now) {
    rafId = null;

    if (
      webglDisabled ||
      document.hidden ||
      reducedMotionQuery.matches
    ) {
      return;
    }

    var visibleScenes = scenes.filter(function (entry) {
      return entry.isVisible && entry.instance;
    });

    if (!visibleScenes.length || !sharedRenderer) {
      return;
    }

    var targetDpr = getTargetDpr();
    if (targetDpr !== sharedDpr) {
      sharedDpr = targetDpr;
      sharedRenderer.setPixelRatio(sharedDpr);
      sharedRenderer.setSize(MAX_STAGE_SIZE, MAX_STAGE_SIZE, false);
    }

    var elapsed = now * 0.001;
    var interactivePointer = canUseInteractivePointer();

    // Smoothly damp pointer tracking
    if (interactivePointer) {
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.06;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.06;
    } else {
      pointerCurrent.x += (0 - pointerCurrent.x) * 0.08;
      pointerCurrent.y += (0 - pointerCurrent.y) * 0.08;
    }

    var glCanvas = sharedRenderer.domElement;
    var viewportHeight = Math.max(window.innerHeight || 1, 1);

    visibleScenes.forEach(function (entry) {
      var rect = entry.stage.getBoundingClientRect();
      var w = Math.min(Math.round(rect.width), MAX_STAGE_SIZE);
      var h = Math.min(Math.round(rect.height), MAX_STAGE_SIZE);
      if (w < 4 || h < 4) return;

      var wPx = Math.min(glCanvas.width, Math.max(1, Math.floor(w * sharedDpr)));
      var hPx = Math.min(glCanvas.height, Math.max(1, Math.floor(h * sharedDpr)));

      if (entry.canvas.width !== wPx || entry.canvas.height !== hPx) {
        entry.canvas.width = wPx;
        entry.canvas.height = hPx;
      }

      if (entry.aspect !== w / h) {
        entry.aspect = w / h;
        entry.instance.camera.aspect = entry.aspect;
        entry.instance.camera.updateProjectionMatrix();
      }

      var scrollTilt = interactivePointer
        ? 0
        : Math.max(-1, Math.min(1, ((rect.top + rect.height * 0.5) / viewportHeight) * 2 - 1));

      entry.instance.update(elapsed, pointerCurrent, scrollTilt);

      sharedRenderer.setViewport(0, 0, w, h);
      sharedRenderer.setScissor(0, 0, w, h);
      sharedRenderer.clear();
      sharedRenderer.render(entry.instance.scene, entry.instance.camera);

      var sy = Math.max(0, glCanvas.height - hPx);
      entry.ctx.clearRect(0, 0, wPx, hPx);
      entry.ctx.drawImage(glCanvas, 0, sy, wPx, hPx, 0, 0, wPx, hPx);
    });

    rafId = window.requestAnimationFrame(renderFrame);
  }

  function startLoopIfNeeded() {
    if (
      rafId !== null ||
      webglDisabled ||
      document.hidden ||
      reducedMotionQuery.matches
    ) {
      return;
    }

    var hasVisible = scenes.some(function (entry) {
      return entry.isVisible && entry.instance;
    });

    if (hasVisible && sharedRenderer) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /* =========================================================
     SCENE INITIALIZATION & LAZY VIEWPORT LOADING
     ========================================================= */

  function mountScene(entry, THREE) {
    if (entry.instance || webglDisabled) return;

    var renderer = ensureSharedRenderer(THREE);
    if (!renderer) return;

    var factory = SCENE_FACTORIES[entry.type];
    if (!factory) return;

    var ctx = entry.canvas.getContext("2d");
    if (!ctx) return;

    entry.ctx = ctx;
    entry.instance = factory(THREE);
    entry.stage.classList.add("is-webgl-ready");
    startLoopIfNeeded();
  }

  function registerStage(stageEl) {
    if (!stageEl) return;

    var type = stageEl.getAttribute("data-three-scene");
    var canvas = stageEl.querySelector("canvas");
    if (!type || !canvas || !SCENE_FACTORIES[type]) return;

    var alreadyRegistered = scenes.some(function (entry) {
      return entry.stage === stageEl;
    });
    if (alreadyRegistered) return;

    var entry = {
      type: type,
      stage: stageEl,
      canvas: canvas,
      ctx: null,
      instance: null,
      aspect: 1,
      isVisible: false
    };
    scenes.push(entry);

    // Lazy-load Three.js only when section approaches viewport
    var loaderObserver = new IntersectionObserver(
      function (obsEntries, obs) {
        if (!obsEntries[0].isIntersecting) return;
        obs.disconnect();

        if (reducedMotionQuery.matches || webglDisabled) {
          return;
        }

        scheduleIdle(function () {
          loadThree().then(function (THREE) {
            if (!THREE || reducedMotionQuery.matches) {
              return;
            }
            mountScene(entry, THREE);
          });
        });
      },
      { rootMargin: "220px 0px" }
    );
    loaderObserver.observe(stageEl);

    // Pause / resume rendering when section enters or leaves viewport
    var visibilityObserver = new IntersectionObserver(
      function (obsEntries) {
        entry.isVisible = obsEntries[0].isIntersecting;
        if (entry.isVisible) {
          if (!entry.instance && !reducedMotionQuery.matches && !webglDisabled) {
            loadThree().then(function (THREE) {
              if (THREE) mountScene(entry, THREE);
            });
          } else {
            startLoopIfNeeded();
          }
        } else {
          var anyVisible = scenes.some(function (item) {
            return item.isVisible;
          });
          if (!anyVisible) {
            stopLoop();
          }
        }
      },
      { threshold: 0.05 }
    );
    visibilityObserver.observe(stageEl);
  }

  function handleEnvironmentChange() {
    if (reducedMotionQuery.matches || document.hidden) {
      stopLoop();
      if (reducedMotionQuery.matches) {
        setAllStagesFallback();
      }
      return;
    }

    scenes.forEach(function (entry) {
      if (entry.instance) {
        entry.stage.classList.add("is-webgl-ready");
      } else if (entry.isVisible && !webglDisabled) {
        scheduleIdle(function () {
          loadThree().then(function (THREE) {
            if (THREE) mountScene(entry, THREE);
          });
        });
      }
    });

    startLoopIfNeeded();
  }

  /* =========================================================
     INIT
     ========================================================= */

  function initThreeEffects() {
    bindGlobalPointer();

    // Register Program cards + any future [data-depth-tilt] elements
    registerDepthTilt(".programs-grid .p-card, [data-depth-tilt]", {
      maxTilt: 4.2,
      lift: -4
    });

    // Register all declarative 3D scene stages
    document.querySelectorAll("[data-three-scene]").forEach(registerStage);

    document.addEventListener("visibilitychange", handleEnvironmentChange);
    window.addEventListener("resize", handleEnvironmentChange, { passive: true });

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", handleEnvironmentChange);
    }
  }

  // Public extension hook for future sections (e.g., Membership cards)
  window.TFHThreeEffects = {
    registerDepthTilt: registerDepthTilt,
    registerStage: registerStage,
    isWebGLReady: function () {
      return Boolean(sharedRenderer) && !webglDisabled;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initThreeEffects);
  } else {
    initThreeEffects();
  }
})();
