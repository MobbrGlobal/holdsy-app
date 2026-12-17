/* Mascot motion on the homepage (GSAP, 17 Dec 2026).
   Only the mascot moves: it drops onto the hero phone with a bounce and then sways gently (paused when off screen),
   and the mascots further down give a little hop as they come into view. The layout and text stay still.
   Nothing runs for people who've asked for reduced motion, and if GSAP doesn't load the page is simply static. */
(function () {
  var root = document.documentElement;
  function off() { root.classList.remove("mo"); }
  var g = window.gsap, ST = window.ScrollTrigger;
  if (!g) { off(); return; }
  if (ST) g.registerPlugin(ST);

  var mm = g.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    var peek = document.querySelector(".hero .hero-peek");
    if (peek) {
      // The sway is made only once the drop has landed, so it always swings from the resting spot on the phone.
      var sway = null, landed = false, onScreen = true;
      g.from(peek, { y: -90, rotation: -12, autoAlpha: 0, duration: 0.9, ease: "bounce.out", delay: 0.4, onComplete: function () {
        landed = true;
        sway = g.fromTo(peek, { rotation: 0, y: 0 }, { rotation: 3, y: -4, duration: 2.2, ease: "sine.inOut", yoyo: true, repeat: -1, transformOrigin: "50% 100%", paused: !onScreen });
      } });
      if (ST) ST.create({ trigger: peek, start: "top bottom", end: "bottom top", onToggle: function (s) { onScreen = s.isActive; if (landed && sway) { s.isActive ? sway.play() : sway.pause(); } } });
    }
    off(); // the drop now holds the start state, so the CSS pre-hide can go

    if (!ST) return;
    g.utils.toArray("section img[src*='/media/mascot/']").forEach(function (m) {
      if (m.classList.contains("hero-peek")) return;
      g.from(m, { y: 30, scale: 0.85, autoAlpha: 0, duration: 0.8, ease: "back.out(2)", transformOrigin: "50% 100%", clearProps: "transform,opacity,visibility",
        scrollTrigger: { trigger: m, start: "top 90%", once: true } });
    });
  });
  mm.add("(prefers-reduced-motion: reduce)", off);
  setTimeout(off, 4000); // never leave the mascot hidden
})();
