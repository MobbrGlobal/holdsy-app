/* Homepage motion (GSAP, 17 Dec 2026).
   Hero builds in, the mascot drops onto the phone and sways, the job rows land one by one,
   and the "Sound familiar?" group chat fills up as it comes into view. Everything else stays still on purpose. Transforms and opacity only, so it stays smooth on phones.
   Nothing runs for people who've asked for reduced motion, and if GSAP doesn't load the page is simply static. */
(function () {
  var root = document.documentElement;
  function off() { root.classList.remove("mo"); }
  var g = window.gsap, ST = window.ScrollTrigger;
  if (!g) { off(); return; }
  if (ST) g.registerPlugin(ST);

  var mm = g.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", function () {
    var hero = document.querySelector(".hero");
    if (hero) {
      var q = function (s) { return hero.querySelectorAll(s); };
      var tl = g.timeline({ defaults: { ease: "power3.out", duration: 0.7 } });
      tl.from(q(".pill-tag, h1, .lead, .ctas, .checks li"), { y: 26, autoAlpha: 0, stagger: 0.08, clearProps: "transform,opacity,visibility" })
        // the phone keeps its CSS tilt: GSAP reads it and only adds the lift
        .from(q(".hphone"), { y: 70, autoAlpha: 0, duration: 0.9, clearProps: "transform,opacity,visibility" }, 0.15)
        .from(q(".app .r, .suggest, .app-foot"), { x: 18, autoAlpha: 0, stagger: 0.09, duration: 0.45, clearProps: "transform,opacity,visibility" }, 0.6)
        .from(q(".hero-peek"), { y: -90, rotation: -12, autoAlpha: 0, duration: 0.9, ease: "bounce.out" }, 0.75)
        .fromTo(q(".suggest .st-ok"), { scale: 1 }, { scale: 1.12, duration: 0.18, yoyo: true, repeat: 3, ease: "power1.inOut", transformOrigin: "50% 50%" }, "+=0.1");
      off(); // the tweens above now hold the start state, so the CSS pre-hide can go

      // A gentle idle sway once it has landed. Paused when the hero is off screen.
      var peek = hero.querySelector(".hero-peek");
      if (peek) {
        var sway = g.to(peek, { rotation: 3, y: -4, duration: 2.2, ease: "sine.inOut", yoyo: true, repeat: -1, transformOrigin: "50% 100%", paused: true, delay: 0 });
        tl.call(function () { sway.play(); });
        if (ST) ST.create({ trigger: hero, start: "top bottom", end: "bottom top", onToggle: function (s) { if (tl.progress() === 1) s.isActive ? sway.play() : sway.pause(); } });
      }
    } else { off(); }

    if (!ST) return;
    // The one scroll moment: the group chat fills up message by message, like it does at 11pm.
    var thread = document.querySelector(".thread");
    if (thread) {
      var msgs = thread.querySelectorAll(".th-body > *");
      g.set(msgs, { autoAlpha: 0, y: 12 });
      ST.create({ trigger: thread, start: "top 75%", once: true, onEnter: function () {
        g.to(msgs, { autoAlpha: 1, y: 0, duration: 0.35, ease: "power2.out", stagger: 0.32, clearProps: "transform,opacity,visibility" });
      } });
    }

    // Mascots further down the page give a little hop when they come into view.
    g.utils.toArray("main img[src*='/media/mascot/'], section img[src*='/media/mascot/']").forEach(function (m) {
      if (m.classList.contains("hero-peek")) return;
      g.from(m, { y: 30, scale: 0.85, autoAlpha: 0, duration: 0.8, ease: "back.out(2)", transformOrigin: "50% 100%", clearProps: "transform,opacity,visibility",
        scrollTrigger: { trigger: m, start: "top 90%", once: true } });
    });

    return off;
  });
  // Reduced motion: show everything straight away.
  mm.add("(prefers-reduced-motion: reduce)", off);
  // Safety net: never leave the hero hidden.
  setTimeout(off, 4000);
})();
