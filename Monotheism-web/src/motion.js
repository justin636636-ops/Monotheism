(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.MonotheismMotion = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  const CARD_SELECTOR = ".hand-card > .card[data-card-uid]";
  const MAX_DURATION = 650;
  let activeAnimations = [];
  let activeLayer = null;

  function reducedMotion() {
    return typeof window !== "undefined"
      && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  }

  function capture(root, gameState) {
    const cards = new Map();
    if (!root) return { cards, deckRect: null };
    const stateCards = new Map((gameState?.deck || []).map((card) => [card.uid, card]));
    root.querySelectorAll(CARD_SELECTOR).forEach((element) => {
      const uid = element.dataset.cardUid;
      const card = stateCards.get(uid) || {};
      const image = element.querySelector("img");
      cards.set(uid, {
        uid,
        element,
        rect: rectData(element.getBoundingClientRect()),
        clone: safeClone(element),
        imageSrc: image?.currentSrc || image?.src || "",
        rotated: !!image?.classList.contains("card-image-rotated"),
        hp: Number.isFinite(card.hp) ? card.hp : null,
        veiled: !!card.veiled,
        transformed: !!card.transformed,
      });
    });
    return { cards, deckRect: rectData(root.getBoundingClientRect()) };
  }

  function rectData(rect) {
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom };
  }

  function safeClone(element) {
    const clone = element.cloneNode(true);
    clone.removeAttribute("role");
    clone.removeAttribute("tabindex");
    clone.querySelectorAll("[role], [tabindex]").forEach((node) => {
      node.removeAttribute("role");
      node.removeAttribute("tabindex");
    });
    clone.setAttribute("aria-hidden", "true");
    return clone;
  }

  async function play(before, after, action = {}) {
    if (typeof document === "undefined" || !after) return;
    const type = action.type || action.stepType || "generic";
    const changed = changedUids(before, after);
    document.body.classList.add("motion-running");

    try {
      if (reducedMotion() || typeof Element === "undefined" || !Element.prototype.animate) {
        await playReduced(after, action, changed);
        return;
      }

      const layer = createLayer();
      activeLayer = layer;
      const animations = [];
      if (type === "newGame") {
        animations.push(...playDeal(after));
      } else {
        animations.push(...playFlip(before, after, action));
        animations.push(...playRemoved(before, after, action, layer));
        animations.push(...playFaceChanges(before, after, changed, layer));
        animations.push(...playHpChanges(before, after, changed, layer));
        if (type === "undo") animations.push(...playEntrants(before, after));
        if (type === "consume" || type.startsWith("consume")) animations.push(...pulseSource(after, action.sourceUid, "consume"));
        if (type === "voidConsume") addVoidBurst(layer, before.cards.get(action.targetUid)?.rect);
      }

      activeAnimations = animations.filter(Boolean);
      await settle(activeAnimations);
      layer.remove();
    } finally {
      activeAnimations = [];
      activeLayer = null;
      document.querySelectorAll(".card-motion-layer").forEach((layer) => layer.remove());
      document.body.classList.remove("motion-running");
    }
  }

  function cancel() {
    activeAnimations.forEach((animation) => {
      try { animation.cancel(); } catch { /* Animation cancellation is best effort. */ }
    });
    activeAnimations = [];
    activeLayer?.remove();
    activeLayer = null;
    if (typeof document !== "undefined") {
      document.querySelectorAll(".card-motion-layer").forEach((layer) => layer.remove());
      document.body?.classList.remove("motion-running");
    }
  }

  function changedUids(before, after) {
    const changed = new Set();
    after.cards.forEach((next, uid) => {
      const previous = before?.cards.get(uid);
      if (!previous) return;
      if (previous.imageSrc !== next.imageSrc || previous.rotated !== next.rotated
        || previous.hp !== next.hp || previous.veiled !== next.veiled
        || previous.transformed !== next.transformed) changed.add(uid);
    });
    return changed;
  }

  function playFlip(before, after, action) {
    const animations = [];
    const emphasized = new Set([
      action.uid, action.a, action.b, action.sourceUid,
      ...(action.focusUids || []),
    ].filter(Boolean));
    const type = action.type || action.stepType || "generic";

    after.cards.forEach((next, uid) => {
      const previous = before?.cards.get(uid);
      if (!previous) return;
      const dx = previous.rect.left - next.rect.left;
      const dy = previous.rect.top - next.rect.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      const lifted = emphasized.has(uid);
      const arc = type === "submergeReorder" && lifted ? Math.min(28, Math.abs(dy) * 0.18 + 12) : 0;
      animations.push(next.element.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${lifted ? 1.04 : 1})`, filter: lifted ? "brightness(1.16) drop-shadow(0 16px 18px rgba(0,0,0,.48))" : "none" },
        { transform: `translate(${dx * 0.48}px, ${dy * 0.48 - arc}px) scale(${lifted ? 1.055 : 1})`, offset: 0.46 },
        { transform: "translate(0, 0) scale(1)", filter: "none" },
      ], { duration: lifted ? 460 : 360, easing: "cubic-bezier(.2,.8,.2,1)" }));
    });
    return animations;
  }

  function playRemoved(before, after, action, layer) {
    const animations = [];
    if (!before) return animations;
    const type = action.type || action.stepType || "generic";
    before.cards.forEach((previous, uid) => {
      if (after.cards.has(uid)) return;
      const ghost = placeGhost(previous, layer);
      const source = after.cards.get(action.sourceUid) || before.cards.get(action.sourceUid);
      const isVoid = type === "voidConsume" || !source;
      if (isVoid) {
        addVoidBurst(layer, previous.rect);
        animations.push(ghost.animate([
          { transform: "scale(1) rotate(0deg)", opacity: 1, filter: "brightness(1) saturate(1)" },
          { transform: "scale(.72) rotate(-8deg)", opacity: .9, filter: "brightness(.62) saturate(.55)", offset: .42 },
          { transform: "scale(.025) rotate(22deg)", opacity: 0, filter: "brightness(.18) saturate(0)" },
        ], { duration: 480, easing: "cubic-bezier(.5,0,.8,.2)" }));
      } else {
        const sx = source.rect.left + source.rect.width / 2;
        const sy = source.rect.top + source.rect.height / 2;
        const tx = previous.rect.left + previous.rect.width / 2;
        const ty = previous.rect.top + previous.rect.height / 2;
        const dx = (sx - tx) * .74;
        const dy = (sy - ty) * .74;
        animations.push(ghost.animate([
          { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
          { transform: `translate(${dx * .42}px, ${dy * .42 - 16}px) scale(.78) rotate(-6deg)`, opacity: .92, offset: .48 },
          { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(14deg)`, opacity: 0, filter: "brightness(1.45)" },
        ], { duration: 440, easing: "cubic-bezier(.4,0,.8,.25)" }));
      }
    });
    return animations;
  }

  function playFaceChanges(before, after, changed, layer) {
    const animations = [];
    changed.forEach((uid) => {
      const previous = before.cards.get(uid);
      const next = after.cards.get(uid);
      if (!previous || !next || previous.hp !== next.hp) return;
      const flipped = previous.imageSrc !== next.imageSrc || previous.veiled !== next.veiled;
      const transformed = previous.transformed !== next.transformed || previous.rotated !== next.rotated;
      if (!flipped && !transformed) return;
      const ghost = placeGhost(previous, layer);
      ghost.style.transformOrigin = "50% 50%";
      next.element.style.transformOrigin = "50% 50%";
      animations.push(ghost.animate([
        { transform: "perspective(900px) rotateY(0deg)", opacity: 1 },
        { transform: "perspective(900px) rotateY(90deg)", opacity: .55 },
      ], { duration: 230, easing: "ease-in", fill: "forwards" }));
      animations.push(next.element.animate([
        { transform: "perspective(900px) rotateY(-90deg)", filter: "brightness(1.55)", offset: 0 },
        { transform: "perspective(900px) rotateY(-90deg)", filter: "brightness(1.55)", offset: .48 },
        { transform: "perspective(900px) rotateY(0deg)", filter: "brightness(1)" },
      ], { duration: 460, easing: "cubic-bezier(.2,.65,.25,1)" }));
      if (transformed) addRing(layer, next.rect, "transform");
    });
    return animations;
  }

  function playHpChanges(before, after, changed, layer) {
    const animations = [];
    changed.forEach((uid) => {
      const previous = before.cards.get(uid);
      const next = after.cards.get(uid);
      if (!previous || !next || previous.hp === next.hp || previous.hp == null || next.hp == null) return;
      const blessed = next.hp > previous.hp;
      const kind = blessed ? "bless" : "curse";
      addRing(layer, next.rect, kind);
      addParticles(layer, next.rect, kind);
      const float = document.createElement("span");
      float.className = `card-motion-hp ${kind}`;
      float.setAttribute("aria-hidden", "true");
      float.textContent = `${blessed ? "+" : "−"}${Math.abs(next.hp - previous.hp)} HP`;
      float.style.left = `${next.rect.left + next.rect.width / 2}px`;
      float.style.top = `${next.rect.top + next.rect.height * .34}px`;
      layer.appendChild(float);
      animations.push(float.animate([
        { transform: "translate(-50%, 8px) scale(.86)", opacity: 0 },
        { transform: "translate(-50%, 0) scale(1.08)", opacity: 1, offset: .24 },
        { transform: "translate(-50%, -34px) scale(1)", opacity: 0 },
      ], { duration: 520, easing: "cubic-bezier(.2,.8,.25,1)" }));
      animations.push(next.element.animate(blessed ? [
        { transform: "scale(1)", filter: "brightness(1)" },
        { transform: "scale(1.055)", filter: "brightness(1.35) saturate(1.18)", offset: .48 },
        { transform: "scale(1)", filter: "brightness(1)" },
      ] : [
        { transform: "translateX(0)", filter: "brightness(1)" },
        { transform: "translateX(-5px)", filter: "brightness(.72) saturate(1.4)", offset: .3 },
        { transform: "translateX(5px)", filter: "brightness(.82) saturate(1.25)", offset: .55 },
        { transform: "translateX(0)", filter: "brightness(1)" },
      ], { duration: 420, easing: "ease-out" }));
    });
    return animations;
  }

  function playDeal(after) {
    const animations = [];
    Array.from(after.cards.values()).forEach((card, index) => {
      animations.push(card.element.animate([
        { transform: "translateY(-18px) scale(.96)", opacity: 0, filter: "brightness(1.25)" },
        { transform: "translateY(0) scale(1)", opacity: 1, filter: "brightness(1)" },
      ], { duration: 330, delay: Math.min(index * 12, 260), easing: "cubic-bezier(.2,.8,.2,1)" }));
    });
    return animations;
  }

  function playEntrants(before, after) {
    const animations = [];
    after.cards.forEach((card, uid) => {
      if (before.cards.has(uid)) return;
      animations.push(card.element.animate([
        { transform: "translateY(14px) scale(.88)", opacity: 0, filter: "brightness(1.35)" },
        { transform: "translateY(0) scale(1)", opacity: 1, filter: "brightness(1)" },
      ], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" }));
    });
    return animations;
  }

  function pulseSource(after, uid, kind) {
    const card = after.cards.get(uid);
    if (!card) return [];
    return [card.element.animate([
      { transform: "scale(1)", filter: "brightness(1)" },
      { transform: "scale(1.045)", filter: kind === "consume" ? "brightness(1.35) saturate(1.18)" : "brightness(1.2)", offset: .42 },
      { transform: "scale(1)", filter: "brightness(1)" },
    ], { duration: 360, easing: "ease-out" })];
  }

  function createLayer() {
    const layer = document.createElement("div");
    layer.className = "card-motion-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
    return layer;
  }

  function placeGhost(card, layer) {
    const ghost = card.clone;
    ghost.classList.add("card-motion-ghost");
    Object.assign(ghost.style, {
      position: "fixed",
      left: `${card.rect.left}px`,
      top: `${card.rect.top}px`,
      width: `${card.rect.width}px`,
      height: `${card.rect.height}px`,
      margin: "0",
    });
    layer.appendChild(ghost);
    return ghost;
  }

  function addRing(layer, rect, kind) {
    if (!rect) return;
    const ring = document.createElement("span");
    ring.className = `card-motion-ring ${kind}`;
    Object.assign(ring.style, {
      left: `${rect.left + rect.width / 2}px`,
      top: `${rect.top + rect.height / 2}px`,
      width: `${rect.width * 1.08}px`,
      height: `${rect.height * 1.08}px`,
    });
    layer.appendChild(ring);
  }

  function addVoidBurst(layer, rect) {
    if (!rect) return;
    addRing(layer, rect, "void");
    addParticles(layer, rect, "void");
  }

  function addParticles(layer, rect, kind) {
    if (!rect) return;
    for (let i = 0; i < 8; i += 1) {
      const particle = document.createElement("i");
      particle.className = `card-motion-particle ${kind}`;
      particle.style.left = `${rect.left + rect.width * (.18 + (i % 4) * .21)}px`;
      particle.style.top = `${rect.top + rect.height * (.38 + Math.floor(i / 4) * .22)}px`;
      particle.style.setProperty("--motion-x", `${(i % 2 ? 1 : -1) * (12 + (i % 4) * 5)}px`);
      particle.style.setProperty("--motion-y", `${kind === "bless" ? -(28 + i * 3) : (i < 4 ? -1 : 1) * (12 + i * 2)}px`);
      particle.style.animationDelay = `${i * 22}ms`;
      layer.appendChild(particle);
    }
  }

  async function playReduced(after, action, changed) {
    const ids = new Set([action.uid, action.sourceUid, action.targetUid, action.a, action.b, ...changed].filter(Boolean));
    const animations = [];
    ids.forEach((uid) => {
      const card = after.cards.get(uid);
      if (!card?.element.animate) return;
      animations.push(card.element.animate([{ opacity: .72 }, { opacity: 1 }], { duration: 120, easing: "linear" }));
    });
    await settle(animations, 180);
  }

  function settle(animations, timeout = MAX_DURATION) {
    const finished = animations.map((animation) => animation?.finished?.catch(() => undefined)).filter(Boolean);
    if (!finished.length) return Promise.resolve();
    return Promise.race([
      Promise.allSettled(finished),
      new Promise((resolve) => setTimeout(resolve, timeout)),
    ]);
  }

  return { capture, play, cancel, reducedMotion };
});
