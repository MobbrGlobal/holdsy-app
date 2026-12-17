/* Homepage motion (GSAP, 17 Dec 2026).
   Hero builds in and the mascot team pops up along the floor one by one,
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
    var hero = document.querySelector(".ohero");
    if (hero) {
      var q = function (sel) { return hero.querySelectorAll(sel); };
      var tl = g.timeline({ defaults: { ease: "power3.out", duration: 0.7 } });
      tl.from(q(".pill-tag, h1"), { y: 30, autoAlpha: 0, stagger: 0.1, clearProps: "transform,opacity,visibility" })
        .from(q(".lead, .ctas, .checks li"), { y: 18, autoAlpha: 0, stagger: 0.07, duration: 0.5, clearProps: "transform,opacity,visibility" }, 0.3)
        // the team pops up along the floor, one after another; the last one puts their feet up
        .from(q(".oc img"), { y: 70, scaleY: 0.85, autoAlpha: 0, transformOrigin: "50% 100%", stagger: 0.14, duration: 0.65, ease: "back.out(1.8)", clearProps: "transform,opacity,visibility" }, 0.55)
        .from(q(".oc b, .oc span"), { y: 10, autoAlpha: 0, stagger: 0.05, duration: 0.4, clearProps: "transform,opacity,visibility" }, 0.8)
        .from(q(".office-k"), { autoAlpha: 0, duration: 0.4, clearProps: "opacity,visibility" }, 0.6);
      off(); // the tweens above now hold the start state, so the CSS pre-hide can go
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
      if (m.closest(".ohero")) return;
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
