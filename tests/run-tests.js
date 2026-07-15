const assert = require("assert");
const fs = require("fs");
const G = require("../Monotheism-web/src/game.js");
const Motion = require("../Monotheism-web/src/motion.js");

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function makeState(deck) {
  return {
    version: 2,
    seed: 123,
    set: "haruspex",
    deck,
    consumed: [],
    log: [],
    phase: "advance",
    pending: null,
    result: null,
    undo: [],
    turn: 1,
    _serial: 0,
  };
}

function zh(value) {
  return value && typeof value === "object" ? value.zh : value;
}

function en(value) {
  return value && typeof value === "object" ? value.en : value;
}

function assertBi(value, message = "Expected bilingual text") {
  assert(value && typeof value.zh === "string" && value.zh.length > 0, `${message}: missing zh`);
  assert(value && typeof value.en === "string" && value.en.length > 0, `${message}: missing en`);
}

function god(id, props = {}) {
  return { ...G._test.createGod(id), veiled: false, ...props };
}

function worshiper(kind = "haruspex", hp = 3) {
  const w = G._test.createWorshiper(kind);
  w.hp = hp;
  return w;
}

const EXPECTED_NORMAL_NUMBERS = {
  1: [5, 4], 2: [4, 5], 3: [4, 6], 4: [3, 6], 5: [5, 6],
  6: [2, 3], 7: [5, 4], 8: [6, 8], 9: [3, 6], 10: [4, 7],
  11: [2, 4], 12: [6, 3], 13: [4, 7], 14: [3, 5], 15: [6, 4],
  16: [6, 5], 17: [7, 5], 18: [4, 3], 19: [5, 3], 20: [1, 3],
  21: [1, 1], 22: [5, 4], 23: [8, 6], 24: [7, 5], 25: [7, 8],
  26: [4, 2], 27: [3, 6], 28: [6, 5], 29: [9, 5],
};

const EXPECTED_TRANSFORMED_NUMBERS = {
  3: [3, 1], 5: [7, 4], 6: [2, 3], 11: [4, 2], 12: [2, 1],
  13: [2, 1], 15: [5, 1], 17: [3, 2], 23: [3, 2],
};

const EXPECTED_WORSHIPER_NUMBERS = {
  haruspex: [4, 1],
  pretender: [3, 2],
  mizaru: [1, 9],
  kikazaru: [3, 7],
  iwazaru: [2, 8],
  spirit: [4, 1],
  poet: [5, 3],
};

function chooseLabel(state, text) {
  const idx = state.pending.options.findIndex((o) => zh(o.label).includes(text));
  assert.notStrictEqual(idx, -1, `Missing choice containing ${text}`);
  G.choose(state, idx);
  drainSteps(state);
  return state;
}

function drainSteps(state, limit = 500) {
  let guard = 0;
  while (state.pending?.kind === "step" && guard++ < limit) G.next(state);
  assert(guard < limit, "Step resolution exceeded the test guard");
  return state;
}

function advanceToDecision(state) {
  G.advance(state);
  return drainSteps(state);
}

function chooseAndDrain(state, optionIndex) {
  G.choose(state, optionIndex);
  return drainSteps(state);
}

function testSetupDeterminism() {
  const a = G.newGame({ seed: 42, set: "haruspex" });
  const b = G.newGame({ seed: 42, set: "haruspex" });
  assert.deepStrictEqual(a.deck.map((c) => c.uid), b.deck.map((c) => c.uid));
  assert.strictEqual(a.deck.filter((c) => c.type === "god").length, 29);
  assert.strictEqual(a.deck.filter((c) => c.type === "worshiper").length, 1);
}

function testMotionModuleLoadsWithoutBrowserDom() {
  assert.strictEqual(typeof Motion.capture, "function");
  assert.strictEqual(typeof Motion.play, "function");
  assert.strictEqual(typeof Motion.cancel, "function");
  assert.strictEqual(Motion.reducedMotion(), false);
  const snapshot = Motion.capture(null, { deck: [] });
  assert(snapshot.cards instanceof Map);
  assert.strictEqual(snapshot.cards.size, 0);
  assert.doesNotThrow(() => Motion.cancel());
}

function testSubmergeCursesWorshiper() {
  const state = makeState([god(7), worshiper("haruspex", 2), god(1), god(2), god(3)]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "submerge");
  chooseLabel(state, "下潜 4");
  const w = state.deck.find((c) => c.type === "worshiper");
  assert.strictEqual(w.hp, 1);
}

function testWinDetection() {
  const state = makeState([god(1), worshiper()]);
  G._test.checkWin(state);
  assert.strictEqual(state.result.type, "win");
}

function testLossWhenFinalWorshiperConsumed() {
  const state = makeState([god(1), worshiper("haruspex", 1)]);
  G._test.curseWorshiperCard(state, state.deck[1]);
  assert.strictEqual(state.result.type, "loss");
}

function testGod9Replacement() {
  const state = makeState([god(4), god(9), god(1), god(2), worshiper()]);
  const before = state.deck.length;
  G._test.consumeAt(state, 1, { sourceIndex: 0 });
  assert(state.deck.length < before, "Bottom cards should be consumed by the void");
  assert(state.consumed.some((c) => c.by === "void"));
}

function testGod7ConsumesAbove() {
  const state = makeState([god(1), god(2), god(7), worshiper()]);
  G._test.consumeAt(state, 2, { sourceIndex: 0 });
  assert(state.consumed.some((c) => c.id === 7));
  assert(state.consumed.some((c) => c.id === 1));
  assert(state.consumed.some((c) => c.id === 2));
}

function testGod13ReplacementTransforms() {
  const state = makeState([god(1), god(13), god(2), worshiper()]);
  G._test.consumeAt(state, 1, { sourceIndex: 0 });
  const c13 = state.deck.find((c) => c.id === 13);
  assert(c13 && c13.transformed, "God #13 should transform instead of being consumed");
}

function testGod22ReplacementBlesses() {
  const state = makeState([god(1), god(22), god(2), worshiper("haruspex", 2)]);
  G._test.consumeAt(state, 1, { sourceIndex: 0 });
  const w = state.deck.find((c) => c.type === "worshiper");
  assert(w.hp >= 3, "God #22 replacement should bless nearest worshiper");
}

function testGod21OnUnveilMovesNearMiddle() {
  const state = makeState([god(21, { veiled: true }), god(1, { veiled: true }), god(2, { veiled: true }), worshiper()]);
  advanceToDecision(state);
  assert.notStrictEqual(state.deck[0].id, 21);
  assert(state.deck.some((c) => c.id === 21 && c.veiled));
}

function testPublicViewHidesVeiledGod() {
  const hidden = god(8, { veiled: true });
  assert.strictEqual(G.publicCardLabel(hidden), "遮蔽神");
  assert(!G.publicCardLabel(hidden).includes("#8"));
  assert(G.publicCardAsset(hidden).startsWith("assets/cards/god-back.webp?v="));
  assert.deepStrictEqual(G.publicNumbers(hidden), []);
  assert.deepStrictEqual(G.publicAspects(hidden), []);
  assert(!en(G.publicText(hidden)).includes("lunar"));
}

function testPublicViewShowsUnveiledGod() {
  const shown = god(8);
  assert.strictEqual(G.publicCardLabel(shown), "神祇 #8");
  assert.strictEqual(G.publicCardLabel(shown, {}, "en"), "God #8");
  assert(G.publicCardAsset(shown).startsWith("assets/cards/god-08.webp?v="));
  assert.deepStrictEqual(G.publicNumbers(shown), [6, 8]);
  assert.deepStrictEqual(G.publicAspects(shown), ["moon"]);
  assert(en(G.publicText(shown)).includes("lunar aspect"));
}

function testTransformedPublicTextMatchesCurrentFace() {
  Object.keys(EXPECTED_TRANSFORMED_NUMBERS).forEach((id) => {
    const def = G.GODS[id];
    assertBi(def.transformedText, `God #${id} transformed text`);
    assert.deepStrictEqual(G.publicText(god(Number(id), { transformed: true })), def.transformedText);
    assert.deepStrictEqual(G.publicText(god(Number(id))), def.text);
    assert.notDeepStrictEqual(def.transformedText, def.text);
  });

  const hidden = god(5, { transformed: true, veiled: true });
  const hiddenText = G.publicText(hidden);
  assert(!zh(hiddenText).includes("太阳属性"));
  assert(!en(hiddenText).includes("solar aspect"));
}

function testAllGodNumbersMatchCardFaces() {
  Object.entries(EXPECTED_NORMAL_NUMBERS).forEach(([id, expected]) => {
    assert.deepStrictEqual(G.GODS[id].n, expected, `God #${id} normal numbers`);
  });
  Object.entries(EXPECTED_TRANSFORMED_NUMBERS).forEach(([id, expected]) => {
    assert.deepStrictEqual(G.GODS[id].t, expected, `God #${id} transformed numbers`);
  });
  const transformedIds = Object.entries(G.GODS).filter(([, def]) => def.t).map(([id]) => Number(id));
  assert.deepStrictEqual(transformedIds, Object.keys(EXPECTED_TRANSFORMED_NUMBERS).map(Number));
}

function testSubmergeNumbersUseFaceOrder() {
  const filler = Array.from({ length: 8 }, (_, i) => god(i + 1));
  assert.deepStrictEqual(G.submergeOptions(makeState([god(8), worshiper(), ...filler])), [4, 6, 8]);
  assert.deepStrictEqual(G.submergeOptions(makeState([god(21), god(8), ...filler])), [1, 6]);
  assert.deepStrictEqual(G.submergeOptions(makeState([god(21), god(11, { transformed: true }), ...filler])), [1, 4]);
  assert.deepStrictEqual(G.submergeOptions(makeState([worshiper(), god(8), ...filler])), [1, 4, 6]);
}

function testUndoRefreshesSavedSubmergeOptions() {
  const current = makeState([god(1), worshiper()]);
  const previous = makeState([god(8), worshiper(), ...Array.from({ length: 8 }, (_, i) => god(i + 10))]);
  previous.phase = "submerge";
  previous.pending = {
    kind: "submerge",
    prompt: G.bi("旧选项", "Old options"),
    options: [{ label: G.bi("下潜 4 张", "Submerge 4"), payload: { count: 4, topPos: 0 } }],
  };
  current.undo = [previous];
  const restored = G.undo(current);
  assert.deepStrictEqual(Array.from(new Set(restored.pending.options.map((option) => option.payload.count))), [4, 6, 8]);
}

function testChoiceLabelsHideVeiledTargets() {
  const state = makeState([god(15), god(8, { veiled: true }), god(9), worshiper(), god(1, { veiled: true })]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god15");
  const labels = state.pending.options.map((o) => `${zh(o.label)}\n${en(o.label)}`).join("\n");
  assert(!labels.includes("#8"));
  assert(labels.includes("遮蔽神"));
  assert(labels.includes("神祇 #9"));
  assert(labels.includes("God #9"));
}

function testGod18PeekTwoStages() {
  const state = makeState([god(18), god(8, { veiled: true }), god(9, { veiled: true }), worshiper()]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god18");
  const firstLabels = state.pending.options.map((o) => `${zh(o.label)}\n${en(o.label)}`).join("\n");
  assert(!firstLabels.includes("#8"));
  assert(!firstLabels.includes("#9"));
  G.choose(state, 0);
  assert.strictEqual(state.pending.kind, "god18Reveal");
  const secondText = `${zh(state.pending.prompt)}\n${en(state.pending.prompt)}\n${state.pending.options.map((o) => `${zh(o.label)}\n${en(o.label)}`).join("\n")}`;
  assert(secondText.includes("God #8"));
  assert(secondText.includes("God #9"));
}

function testConsumedVeiledLogIsRedacted() {
  const state = makeState([god(1), god(8, { veiled: true }), worshiper()]);
  G._test.consumeAt(state, 1, { byVoid: true });
  const consumeLog = state.log.find((entry) => zh(entry.message).includes("吞噬"));
  assert(zh(consumeLog.message).includes("遮蔽神"));
  assert(en(consumeLog.message).includes("Veiled god"));
  assert(!`${zh(consumeLog.message)} ${en(consumeLog.message)}`.includes("#8"));
  assert.strictEqual(state.consumed[0].publicLabel.zh, "第 2 张遮蔽神");
}

function testGod19StepPromptRedactsVeiledGods() {
  const state = makeState([god(19), worshiper(), god(17, { veiled: true }), god(22, { veiled: true }), god(3)]);
  G.advance(state);
  assert.strictEqual(state.pending.kind, "step");
  const prompt = `${zh(state.pending.prompt)} ${en(state.pending.prompt)}`;
  assert(prompt.includes("遮蔽神"));
  assert(prompt.includes("Veiled god"));
  assert(!prompt.includes("#17"));
  assert(!prompt.includes("#22"));
}

function testTransformedGod5VoidPromptRedactsVeiledGods() {
  const state = makeState([god(5, { transformed: true }), god(1), god(8, { veiled: true }), worshiper()]);
  G.advance(state);
  assert.strictEqual(state.pending.kind, "step");
  G.next(state);
  assert.strictEqual(state.pending.kind, "step");
  const prompt = `${zh(state.pending.prompt)} ${en(state.pending.prompt)}`;
  assert(prompt.includes("遮蔽神"));
  assert(prompt.includes("Veiled god"));
  assert(!prompt.includes("#8"));
}

function testConsumedCardsPreserveVisibilityAndOrder() {
  const hidden = god(8, { veiled: true });
  const transformed = god(5, { transformed: true });
  const state = makeState([god(1), hidden, transformed, worshiper()]);
  G._test.consumeUid(state, hidden.uid, { byVoid: true });
  G._test.consumeUid(state, transformed.uid, { byVoid: true });

  assert.deepStrictEqual(state.consumed.map((card) => card.uid), [transformed.uid, hidden.uid]);
  assert(G.publicCardAsset(state.consumed[0]).includes("god-05.webp"));
  assert.strictEqual(G.publicCardRotated(state.consumed[0]), true);
  assert.strictEqual(G.publicCardLabel(state.consumed[1]), "遮蔽神");
  assert(G.publicCardAsset(state.consumed[1]).includes("god-back.webp"));
  assert(!`${zh(G.publicText(state.consumed[1]))} ${en(G.publicText(state.consumed[1]))}`.includes("solar aspect"));
}

function testRevealLogKeepsSeenIdentityThenCurrentViewHidesAgain() {
  const state = makeState([god(21, { veiled: true }), god(1, { veiled: true }), god(2, { veiled: true }), worshiper()]);
  advanceToDecision(state);
  assert(state.log.some((entry) => zh(entry.message).includes("揭示 神祇 #21")));
  const c21 = state.deck.find((c) => c.id === 21);
  assert(c21.veiled);
  assert.strictEqual(G.publicCardLabel(c21), "遮蔽神");
}

function testPrintedCardTextIsComplete() {
  assert.strictEqual(en(G.GODS[2].text), en(G.GODS[1].text));
  assert(zh(G.GODS[2].text).includes("吞噬该神"));
  assert(zh(G.GODS[2].text).includes("向下越过接下来的两张牌"));
  assert(!zh(G.GODS[2].text).includes("与 #1 相同"));
  assert(!en(G.GODS[2].text).includes("same text as card #1"));
  assert(en(G.GODS[8].text).includes("still veiled, but not consumed"));
  assert(en(G.GODS[9].text).includes("If this is in the bottom three"));
  assert(en(G.GODS[10].text).includes("cannot move a worshiper"));
  assert(en(G.GODS[19].text).includes("but not another god"));
  assert(en(G.GODS[20].text).includes("directly above or directly below"));
  assert(en(G.GODS[22].text).includes("If no gods are next to this"));
  assert(en(G.GODS[23].transformedText).includes("even if this has been consumed"));

  Object.entries(G.WORSHIPERS).forEach(([kind, def]) => {
    assertBi(def.text, `${kind} front text`);
    assertBi(def.transformedText, `${kind} reverse text`);
    assert.deepStrictEqual(def.n, EXPECTED_WORSHIPER_NUMBERS[kind], `${kind} numbers`);
    assert.strictEqual(def.asset, `worshiper-${kind === "spirit" ? "spirit-guide" : kind}.webp`);
    assert.strictEqual(def.backAsset, `worshiper-${kind === "spirit" ? "spirit-guide" : kind}-back.webp`);
    [1, 2, 3, 4].forEach((hp) => {
      assert(["front", "back"].includes(def.states[hp].side), `${kind} ${hp} HP side`);
      assert.strictEqual(typeof def.states[hp].rotated, "boolean", `${kind} ${hp} HP rotation`);
      assertBi(def.states[hp].text, `${kind} ${hp} HP text`);
    });
  });
  assert(en(G.WORSHIPERS.haruspex.states[4].text).includes("among the top three cards"));
  assert(en(G.WORSHIPERS.mizaru.states[1].text).includes("Bless the nearest other worshiper three times"));
  assert(en(G.WORSHIPERS.kikazaru.states[1].text).includes("solar aspect"));
  assert(en(G.WORSHIPERS.iwazaru.states[1].text).includes("lunar aspect"));
  assert(en(G.WORSHIPERS.poet.states[2].text).includes("peek at any one veiled god"));
  assert(en(G.WORSHIPERS.poet.states[1].text).includes("Spirit Guide has not been consumed"));
}

function testWorshiperSetsCoverAllCards() {
  assert.deepStrictEqual(Object.fromEntries(Object.entries(G.WORSHIPER_SETS).map(([set, kinds]) => [set, kinds.length])), {
    haruspex: 1,
    pretender: 1,
    monks: 3,
    poet: 2,
  });
  const kinds = Object.values(G.WORSHIPER_SETS).flat();
  assert.deepStrictEqual([...new Set(kinds)].sort(), Object.keys(G.WORSHIPERS).sort());
  const monks = G.newGame({ seed: 77, set: "monks" }).deck.filter((card) => card.type === "worshiper");
  assert.deepStrictEqual(monks.map((card) => card.hp), [4, 4, 4]);
}

function testWorshiperPresentationTracksHp() {
  Object.entries(G.WORSHIPERS).forEach(([kind, def]) => {
    [1, 2, 3, 4].forEach((hp) => {
      const card = worshiper(kind, hp);
      const state = def.states[hp];
      const expectedAsset = state.side === "back" ? def.backAsset : def.asset;
      assert(G.publicCardAsset(card).includes(expectedAsset), `${kind} ${hp} HP asset`);
      assert.strictEqual(G.publicCardRotated(card), state.rotated, `${kind} ${hp} HP rotation`);
      assert.deepStrictEqual(G.publicText(card), state.text, `${kind} ${hp} HP text`);
      assert.deepStrictEqual(G.publicNumbers(card), def.n, `${kind} ${hp} HP public numbers`);
    });
  });
}

function testBlessAndCurseChangeWorshiperFace() {
  const blessed = worshiper("haruspex", 3);
  const blessState = makeState([blessed]);
  G._test.blessWorshiper(blessState, 0, blessed);
  assert.strictEqual(blessed.hp, 4);
  assert(G.publicCardAsset(blessed).includes("worshiper-haruspex.webp"));
  assert.strictEqual(G.publicCardRotated(blessed), true);
  assert(en(G.publicText(blessed)).includes("among the top three cards"));

  const cursed = worshiper("haruspex", 3);
  const curseState = makeState([cursed]);
  G._test.curseWorshiperCard(curseState, cursed);
  assert.strictEqual(cursed.hp, 2);
  assert(G.publicCardAsset(cursed).includes("worshiper-haruspex-back.webp"));
  assert.strictEqual(G.publicCardRotated(cursed), false);
  assert(en(G.publicText(cursed)).includes("submerge three or more cards"));

  const consumed = worshiper("poet", 0);
  assert(G.publicCardAsset(consumed).includes("worshiper-poet-back.webp"));
  assert(en(G.publicText(consumed)).includes("Spirit Guide has not been consumed"));
}

function testBilingualDefinitionsAndState() {
  Object.values(G.GODS).forEach((def) => assertBi(def.text, "God text"));
  Object.values(G.WORSHIPERS).forEach((def) => {
    assertBi(def.title, "Worshiper title");
    assertBi(def.text, "Worshiper front text");
    assertBi(def.transformedText, "Worshiper reverse text");
  });
  Object.values(G.SET_LABELS).forEach((label) => assertBi(label, "Set label"));
  const state = G.newGame({ seed: 77, set: "haruspex" });
  assertBi(state.log[0].message, "Log message");
  assertBi(state.pending.prompt, "Pending prompt");
  if (state.pending.options) state.pending.options.forEach((option) => assertBi(option.label, "Choice label"));
  else assertBi(state.pending.buttonLabel, "Step button label");
}

function testEnglishPublicViewHidesVeiledGod() {
  const hidden = god(18, { veiled: true });
  const label = G.publicCardBi(hidden, { position: 3 });
  assertBi(label);
  assert(label.zh.includes("第 4 张遮蔽神"));
  assert(label.en.includes("Veiled god"));
  assert(!`${label.zh} ${label.en}`.includes("#18"));
}

function testGod27ActsOnlyOnceBeforeSubmerging() {
  const first = god(1, { veiled: true });
  const second = god(2, { veiled: true });
  const state = makeState([god(27), first, second, god(14), worshiper()]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "submerge");
  assert.deepStrictEqual(state.consumed.map((card) => card.uid), [first.uid]);
  assert(state.deck.some((card) => card.uid === second.uid), "God #27 must not continue consuming");
  assert.deepStrictEqual(state._actChain.used, ["god:27:normal"]);
}

function testGod27AspectsMatchCardFace() {
  assert.deepStrictEqual(G.publicAspects(god(27)), ["sun", "skull"]);
}

function testGod2ActsAfterGod6MovesAboveGod27() {
  const targetWorshiper = worshiper("haruspex", 2);
  const state = makeState([god(6), god(2), god(27), targetWorshiper, god(3)]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god6");
  const blessOption = state.pending.options.findIndex((option) => option.payload.targetUid === targetWorshiper.uid);
  assert.notStrictEqual(blessOption, -1);
  chooseAndDrain(state, blessOption);
  assert.strictEqual(state.deck[0].uid, "g2");
  assert.strictEqual(state.pending.kind, "god1", "God #2 should act when the adjacent God #27 has a solar aspect");
}

function testGod2StillSubmergesWithoutAdjacentSolarGod() {
  const targetWorshiper = worshiper("haruspex", 2);
  const state = makeState([god(6), god(2), god(28), targetWorshiper, god(3)]);
  advanceToDecision(state);
  const blessOption = state.pending.options.findIndex((option) => option.payload.targetUid === targetWorshiper.uid);
  assert.notStrictEqual(blessOption, -1);
  chooseAndDrain(state, blessOption);
  assert.strictEqual(state.deck[0].uid, "g2");
  assert.strictEqual(state.pending.kind, "submerge", "God #2 should not act without an adjacent solar god");
}

function testGod24ChecksSecondAndThirdCards() {
  const state = makeState([god(24), god(1), god(2), god(3), worshiper()]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god24");
  assert(state.pending.options.some((option) => option.payload.targetUid === "g3"));
}

function testGod10DoesNotMoveWorshiperAfterGod7ConsumesIt() {
  const targetWorshiper = worshiper("haruspex", 3);
  const state = makeState([god(10), god(7), god(25), god(3, { veiled: true }), targetWorshiper, god(1)]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god10");
  const useGod25 = state.pending.options.findIndex((option) => option.payload.sourceUid === "g25");
  assert.notStrictEqual(useGod25, -1);
  chooseAndDrain(state, useGod25);
  assert(state.consumed.some((card) => card.uid === "g10"), "God #7's essence should consume God #10");
  assert.strictEqual(state.deck.findIndex((card) => card.uid === targetWorshiper.uid), 1, "The worshiper must stay beneath God #25");
  assert.strictEqual(state.pending.kind, "god25");
}

function testGod10MovesWorshiperWhenItSurvives() {
  const targetWorshiper = worshiper("haruspex", 3);
  const state = makeState([god(10), god(6), targetWorshiper, god(1), god(3)]);
  advanceToDecision(state);
  const useGod10 = state.pending.options.findIndex((option) => option.payload.sourceUid === "g10");
  assert.notStrictEqual(useGod10, -1);
  chooseAndDrain(state, useGod10);
  assert(state.deck.some((card) => card.uid === "g10"));
  assert.strictEqual(state.deck[0].uid, targetWorshiper.uid);
}

function testGod10ChoosesOnlySurvivingWorshipersAfterConsumption() {
  const consumedWorshiper = worshiper("mizaru", 4);
  const survivorA = worshiper("kikazaru", 4);
  const survivorB = worshiper("iwazaru", 4);
  const state = makeState([god(10), god(6), god(25), consumedWorshiper, survivorA, survivorB, god(1)]);
  state.set = "monks";
  advanceToDecision(state);
  const useGod25 = state.pending.options.findIndex((option) => option.payload.sourceUid === "g25");
  assert.notStrictEqual(useGod25, -1);
  chooseAndDrain(state, useGod25);
  assert.strictEqual(state.pending.kind, "god10Worshiper");
  const optionUids = state.pending.options.map((option) => option.payload.uid).sort();
  assert.deepStrictEqual(optionUids, [survivorA.uid, survivorB.uid].sort());
  assert(state.consumed.some((card) => card.uid === consumedWorshiper.uid));
}

function testMissingRequiredCardSkipsRestoredMoveStep() {
  const values = new Map();
  global.localStorage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  const targetWorshiper = worshiper("haruspex", 3);
  const state = makeState([god(25), targetWorshiper, god(1)]);
  state.pending = { kind: "step", stepType: "moveTop", prompt: G.bi("下一步", "Next"), options: [] };
  state.resolution = {
    actorUid: "g10",
    label: G.bi("神祇 #10", "God #10"),
    queue: [{ type: "moveTop", uid: targetWorshiper.uid, requiresUid: "g10" }],
    stepIndex: 0,
  };
  G.saveState(state);
  const loaded = G.loadState();
  G.next(loaded);
  assert.strictEqual(loaded.deck.findIndex((card) => card.uid === targetWorshiper.uid), 1);
  delete global.localStorage;
}

function testGod5MustConsumeSuccessfullyToTransform() {
  const state = makeState([god(5), god(9), god(1), god(2), worshiper()]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god5");
  const option = state.pending.options.findIndex((entry) => entry.payload.targetUid === "g9");
  chooseAndDrain(state, option);
  const card = state.deck.find((entry) => entry.uid === "g5");
  assert(card && !card.transformed, "God #5 stays on its normal face when God #9 replaces consumption");
}

function testGod12StopsAfterItsSourceIsConsumed() {
  const survivor = god(1);
  const state = makeState([god(12, { transformed: true }), god(7), survivor, worshiper()]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god12t");
  chooseAndDrain(state, 0);
  assert(state.deck.some((card) => card.uid === survivor.uid), "The second target remains after God #12 is consumed");
  assert(!state.deck.some((card) => card.uid === "g12"));
}

function testGod15tGrantedAdjacentConsumptionStopsAfterSourceIsConsumed() {
  const state = makeState([god(15, { transformed: true }), god(4), god(5), worshiper(), god(10), god(6, { transformed: true }), god(13), god(26), god(1)]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god15t");
  const option = state.pending.options.findIndex((entry) => entry.payload.sourceUid === "g6");
  chooseAndDrain(state, option);
  assert.strictEqual(state.consumed.find((card) => card.uid === "g10")?.by, "g6");
  assert.strictEqual(state.consumed.find((card) => card.uid === "g6")?.by, "g13");
  assert.strictEqual(state.consumed.find((card) => card.uid === "g26")?.by, "g13");
  assert(byId(state, 13)?.transformed, "God #13 should transform after replacing the consumption");
  assert.strictEqual(state.deck.at(-1)?.uid, "g15");
  assert(byId(state, 15)?.transformed, "God #15 should remain transformed when moved to the bottom");
  assert(!state.log.some((entry) => zh(entry.message).includes("吞噬者已不在牌堆中")));
}

function testGod15tGrantedAdjacentConsumptionCancelsUnresolvedTarget() {
  const state = makeState([god(15, { transformed: true }), god(4), god(5), worshiper(), god(10), god(13), god(6, { transformed: true }), god(26), god(1)]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god15t");
  const option = state.pending.options.findIndex((entry) => entry.payload.sourceUid === "g6");
  chooseAndDrain(state, option);
  assert.strictEqual(state.consumed.find((card) => card.uid === "g10")?.by, "g13");
  assert.strictEqual(state.consumed.find((card) => card.uid === "g6")?.by, "g13");
  assert(state.deck.some((card) => card.uid === "g26"), "God #26 should remain after God #6 is consumed mid-meal");
  assert(!state.consumed.some((card) => card.uid === "g26"));
  assert(!state.log.some((entry) => zh(entry.message).includes("吞噬者已不在牌堆中")));
}

function testGod18RevealsBothBeforeChoosingConsumer() {
  const state = makeState([god(18), god(1, { veiled: true }), god(2, { veiled: true }), worshiper(), god(3)]);
  advanceToDecision(state);
  G.choose(state, 0);
  const revealBoth = state.pending.options.findIndex((option) => option.payload.uids.length === 2);
  G.choose(state, revealBoth);
  assert.strictEqual(state.pending.kind, "step");
  assert.strictEqual(state.pending.stepType, "reveal");
  assert.deepStrictEqual(state.resolution.queue.map((step) => step.type), ["reveal", "reveal", "god18ChooseConsumer"]);
  assert.strictEqual(byId(state, 1).veiled, true);
  assert.strictEqual(byId(state, 2).veiled, true);

  G.next(state);
  assert.strictEqual(byId(state, 1).veiled, false);
  assert.strictEqual(byId(state, 2).veiled, true);
  assert.strictEqual(state.pending.stepType, "reveal");

  G.next(state);
  assert.strictEqual(byId(state, 1).veiled, false);
  assert.strictEqual(byId(state, 2).veiled, false);
  assert.strictEqual(state.pending.stepType, "god18ChooseConsumer");

  G.next(state);
  assert.strictEqual(state.pending.kind, "god18Consume");
  assert.strictEqual(state.pending.options.length, 2);
  const labels = state.pending.options.map((option) => `${zh(option.label)} ${en(option.label)}`).join("\n");
  assert(labels.includes("#1"));
  assert(labels.includes("#2"));

  const consumeWithGod1 = state.pending.options.findIndex((option) => option.payload.sourceUid === "g1");
  chooseAndDrain(state, consumeWithGod1);
  assert.strictEqual(state.consumed.find((card) => card.uid === "g18")?.by, "g1");
  assert.strictEqual(state.consumed.find((card) => card.uid === "g2")?.by, "g1");
  assert(!state.consumed.some((card) => card.by === "g2"));
}

function testGod18SingleRevealConsumesWithoutConsumerChoice() {
  const state = makeState([god(18), god(1, { veiled: true }), god(2, { veiled: true }), worshiper(), god(3)]);
  advanceToDecision(state);
  G.choose(state, 0);
  const revealGod1 = state.pending.options.findIndex((option) => option.payload.uids.length === 1 && option.payload.uids[0] === "g1");
  G.choose(state, revealGod1);
  assert.deepStrictEqual(state.resolution.queue.map((step) => step.type), ["reveal", "consumeAdjacentCurrent"]);
  assert(!state.resolution.queue.some((step) => step.type === "god18ChooseConsumer"));
  drainSteps(state);
  assert.strictEqual(state.consumed.find((card) => card.uid === "g18")?.by, "g1");
  assert.strictEqual(state.consumed.find((card) => card.uid === "g2")?.by, "g1");
}

function testGod18LegacyConsumeChoiceResumesBeforeReveals() {
  const state = makeState([god(18), god(1, { veiled: true }), god(2, { veiled: true }), worshiper(), god(3)]);
  advanceToDecision(state);
  G.choose(state, 0);
  const sourceUids = ["g1", "g2"];
  state.pending = {
    kind: "god18Consume",
    prompt: G.bi("旧版吞噬选择", "Legacy consume choice"),
    options: sourceUids.map((sourceUid) => ({ label: G.bi(sourceUid, sourceUid), payload: { sourceUid } })),
  };
  state.resolution.queue = sourceUids.map((uid) => ({ type: "reveal", uid, focusUids: [uid], prompt: G.bi("揭示", "Unveil") }));

  const restored = G.resume(clone(state));
  assert.strictEqual(restored.pending.kind, "step");
  assert.strictEqual(restored.pending.stepType, "reveal");
  assert.deepStrictEqual(restored.resolution.queue.map((step) => step.type), ["reveal", "reveal", "god18ChooseConsumer"]);
  drainSteps(restored);
  assert.strictEqual(restored.pending.kind, "god18Consume");
  assert.strictEqual(byId(restored, 1).veiled, false);
  assert.strictEqual(byId(restored, 2).veiled, false);
}

function testGod25ChoosesThreeOfBottomFive() {
  const state = makeState([god(25), god(1), worshiper(), god(2), god(3), god(4), god(5), god(6)]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god25");
  G.choose(state, 0);
  drainSteps(state);
  assert.strictEqual(state.pending.kind, "god25Void");
  assert.strictEqual(state.pending.options.length, 10);
  assert(state.pending.options.every((option) => option.payload.uids.length === 3));
}

function testOversizedSubmergeConsumesRemainingDeck() {
  const state = makeState([god(8), worshiper(), god(1)]);
  state.phase = "submerge";
  advanceToDecision(state);
  assert(G.submergeOptions(state).includes(8));
  const option = state.pending.options.findIndex((entry) => entry.payload.count === 8);
  chooseAndDrain(state, option);
  assert.strictEqual(state.result.type, "loss");
  assert.strictEqual(state.deck.length, 0);
  assert.strictEqual(state.consumed.length, 3);
}

function testGod19UsesTheActuallyAdjacentGodAsConsumer() {
  const state = makeState([god(19), worshiper(), god(1), god(2), god(3)]);
  advanceToDecision(state);
  const consumed = state.consumed.find((card) => card.uid === "g1");
  assert(consumed, "God next to both a worshiper and another god should be consumed");
  assert.strictEqual(consumed.by, "g2");
}

function testGod20LetsPlayerChooseAnyAdjacentCard() {
  const state = makeState([god(20), god(1), worshiper(), god(2), god(3)]);
  advanceToDecision(state);
  const below = state.pending.options.findIndex((option) => option.payload.side === "below");
  assert(state.pending.options.every((option) => !/[\u4e00-\u9fff]/.test(en(option.label))));
  G.choose(state, below);
  drainSteps(state);
  assert.strictEqual(state.pending.kind, "god20Consume");
  assert(state.pending.options.some((option) => option.payload.targetUid === "w-haruspex"));
  assert(state.pending.options.some((option) => option.payload.targetUid === "g2"));
}

function testMizaruTreatsVeiledGodAsHavingNoAspects() {
  const hidden = god(1, { veiled: true });
  const state = makeState([worshiper("mizaru", 4), hidden, god(2), god(3), god(4), god(5)]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "submerge");
  assert.deepStrictEqual(state.consumed.map((card) => card.uid), ["g4", "g3", "g2"]);
}

function testSpiritGuideWithNoTargetDoesNotCreateEmptyChoice() {
  const state = makeState([worshiper("spirit", 4), god(1, { veiled: true }), god(2, { veiled: true })]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "submerge");
  assert(state.pending.options.length > 0);
}

function testPretenderCopyDoesNotDeleteTheWrongCard() {
  const pretender = worshiper("pretender", 4);
  const copiedGod = god(1);
  const hidden = god(2, { veiled: true });
  const state = makeState([pretender, copiedGod, hidden, god(14), worshiper()]);
  state.set = "pretender";
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "pretenderProxy");
  G.choose(state, 0);
  assert.strictEqual(state.pending.kind, "god1");
  const consumeCopiedGod = state.pending.options.findIndex((option) => option.payload.targetUid === copiedGod.uid && option.payload.mode === "consume");
  assert.notStrictEqual(consumeCopiedGod, -1);
  chooseAndDrain(state, consumeCopiedGod);
  assert.strictEqual(state.pending.kind, "pretenderProxy");
  chooseAndDrain(state, 0);
  assert.strictEqual(state.pending.kind, "god1");
  assert(state.deck.some((card) => card.uid === pretender.uid && card.type === "worshiper"));
  assert(!state.deck.some((card) => card.uid === "pretender-copy"));
  assert(state.consumed.some((card) => card.uid === copiedGod.uid));
  assert(state.deck.some((card) => card.uid === hidden.uid && !card.veiled));
}

function testNormalAndTransformedActionsAreTrackedSeparately() {
  const state = makeState([god(11), god(1), god(2), god(3), worshiper()]);
  state._actChain = { actorUid: "g11", used: ["god:11:normal", "god:11:transformed"] };
  state.deck[0].transformed = false;
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "submerge");
  assert.deepStrictEqual(state._actChain.used, ["god:11:normal", "god:11:transformed"]);
}

function testPretenderCanTreatAnyGodAsCurseTarget() {
  const pretender = worshiper("pretender", 4);
  const actualWorshiper = worshiper("haruspex", 3);
  const proxy = god(1);
  const state = makeState([pretender, god(18), actualWorshiper, proxy, god(3)]);
  state.set = "pretender";
  advanceToDecision(state);
  const proxyChoice = state.pending.options.findIndex((option) => option.payload.proxyUid === proxy.uid);
  assert.notStrictEqual(proxyChoice, -1);
  chooseAndDrain(state, proxyChoice);
  assert(state.consumed.some((card) => card.uid === proxy.uid));
  assert(state.deck.some((card) => card.uid === actualWorshiper.uid));
}

function makePretenderState(source, rest, hp = 4) {
  const pretender = worshiper("pretender", hp);
  const state = makeState([pretender, source, ...rest]);
  state.set = "pretender";
  return { state, pretender };
}

function choosePretenderProxy(state, proxyUid = null, drain = false) {
  assert.strictEqual(state.pending?.kind, "pretenderProxy");
  const optionIndex = state.pending.options.findIndex((option) => option.payload.proxyUid === proxyUid);
  assert.notStrictEqual(optionIndex, -1, `Missing pretender proxy choice for ${proxyUid || "none"}`);
  G.choose(state, optionIndex);
  if (drain) drainSteps(state);
  return state;
}

function testPretenderJustRevealedGodDoesNotBeginUnveiled() {
  const cases = [
    { id: 3, transformed: true },
    { id: 6, transformed: true },
    { id: 12, transformed: true },
    { id: 15, transformed: false },
    { id: 15, transformed: true },
    { id: 19, transformed: false },
    { id: 20, transformed: false, proxyUid: "g1" },
    { id: 23, transformed: true },
  ];
  cases.forEach(({ id, transformed, proxyUid = null }) => {
    const { state } = makePretenderState(
      god(id, { transformed, veiled: true }),
      [god(1), god(2), god(4), god(7)]
    );
    advanceToDecision(state);
    choosePretenderProxy(state, proxyUid, true);
    assert.strictEqual(state.pending?.kind, "submerge", `Just-revealed God #${id} must not satisfy began unveiled`);
    assert.strictEqual(state.consumed.length, 0);
  });
}

function testPretenderAlreadyUnveiledGodUsesBeganUnveiledEffects() {
  const cases = [
    { id: 3, transformed: true, expectedKind: "step", expectedStep: "moveBottom" },
    { id: 6, transformed: true, expectedKind: "step", expectedStep: "consumeUntilLunar" },
    { id: 12, transformed: true, expectedKind: "god12t" },
    { id: 15, transformed: false, expectedKind: "god15" },
    { id: 15, transformed: true, expectedKind: "god15t" },
    { id: 19, transformed: false, expectedKind: "step", expectedStep: "consume" },
    { id: 20, transformed: false, proxyUid: "g1", expectedKind: "god20" },
    { id: 23, transformed: true, expectedKind: "god23t" },
  ];
  cases.forEach(({ id, transformed, proxyUid = null, expectedKind, expectedStep }) => {
    const { state } = makePretenderState(
      god(id, { transformed }),
      [god(1), god(2), god(4), god(7)]
    );
    advanceToDecision(state);
    choosePretenderProxy(state, proxyUid);
    assert.strictEqual(state.pending?.kind, expectedKind, `Already-unveiled God #${id} should use its copied effect`);
    if (expectedStep) assert.strictEqual(state.pending.stepType, expectedStep);
  });
}

function testPretenderNeverAppearsInGodOnlyChoices() {
  const cases = [
    { id: 10, transformed: false, expectedKind: "god10" },
    { id: 15, transformed: true, expectedKind: "god15t" },
    { id: 23, transformed: true, expectedKind: "god23t" },
  ];
  cases.forEach(({ id, transformed, expectedKind }) => {
    const { state, pretender } = makePretenderState(god(id, { transformed }), [god(1), god(2), god(3), god(4)]);
    advanceToDecision(state);
    choosePretenderProxy(state);
    assert.strictEqual(state.pending?.kind, expectedKind);
    assert.strictEqual(state.deck[0].type, "worshiper");
    assert(!state.pending.options.some((option) => option.payload.sourceUid === pretender.uid));
  });
}

function testPretenderCountsAsWorshiperForCopiedGod19() {
  const { state, pretender } = makePretenderState(god(19), [god(1), god(2), god(3)]);
  advanceToDecision(state);
  choosePretenderProxy(state, null, true);
  const consumed19 = state.consumed.find((card) => card.uid === "g19");
  assert(consumed19, "Copied God #19 should see the Pretender next to God #19 as a worshiper");
  assert.strictEqual(consumed19.by, "g1");
  assert.strictEqual(state.deck.find((card) => card.uid === pretender.uid)?.type, "worshiper");
}

function testPretenderCopiedGod20WithoutProxyDoesNotDeadlock() {
  const { state } = makePretenderState(god(20), [god(1), god(2), god(3)]);
  advanceToDecision(state);
  choosePretenderProxy(state, null, true);
  assert.strictEqual(state.pending?.kind, "submerge");
  assert(state.pending.options.length > 0);
}

function testPretenderCopiedGod6BlessesSelfWithoutProxy() {
  const { state, pretender } = makePretenderState(god(6), [god(1), god(2), god(3)], 3);
  advanceToDecision(state);
  choosePretenderProxy(state);
  assert.strictEqual(state.pending?.kind, "god6");
  const bless = state.pending.options.findIndex((option) => !option.payload.skip);
  chooseAndDrain(state, bless);
  const current = state.deck.find((card) => card.uid === pretender.uid);
  assert(current);
  assert.strictEqual(current.hp, 4);
  assert.strictEqual(current.type, "worshiper");
  assert.strictEqual(state.deck[state.deck.length - 1].uid, pretender.uid);
}

function testPretenderCopiedCurseConsumesSelfWithoutProxy() {
  const { state, pretender } = makePretenderState(god(18), [god(1), god(2), god(3)]);
  advanceToDecision(state);
  choosePretenderProxy(state, null, true);
  assert(state.consumed.some((card) => card.uid === pretender.uid));
  assert.strictEqual(state.result?.type, "loss");
}

function testPretenderCopiedGod5CurseContinuesToSolarConsumption() {
  const { state, pretender } = makePretenderState(god(5, { transformed: true }), [god(3), god(1), god(4)]);
  advanceToDecision(state);
  choosePretenderProxy(state, "g3");
  assert.strictEqual(state.pending?.kind, "god5t");
  const solar = state.pending.options.findIndex((option) => option.payload.targetUid === "g1");
  chooseAndDrain(state, solar);
  const consumed = new Map(state.consumed.map((card) => [card.uid, card]));
  assert.strictEqual(consumed.get("g3")?.by, pretender.uid);
  assert.strictEqual(consumed.get("g1")?.by, pretender.uid);
}

function testPretenderBypassesGodOnlyDefensesButTriggersGod7() {
  [9, 13, 22].forEach((defenderId) => {
    const { state, pretender } = makePretenderState(god(5), [god(defenderId), god(1), god(2), god(3)]);
    advanceToDecision(state);
    choosePretenderProxy(state);
    const target = state.pending.options.findIndex((option) => option.payload.targetUid === `g${defenderId}`);
    chooseAndDrain(state, target);
    const defender = state.consumed.find((card) => card.uid === `g${defenderId}`);
    assert(defender, `The Pretender should directly consume God #${defenderId}`);
    assert.strictEqual(defender.by, pretender.uid);
  });

  const { state, pretender } = makePretenderState(god(5), [god(7), god(1), god(2), god(3)]);
  advanceToDecision(state);
  choosePretenderProxy(state);
  const target7 = state.pending.options.findIndex((option) => option.payload.targetUid === "g7");
  chooseAndDrain(state, target7);
  assert(state.consumed.some((card) => card.uid === "g7" && card.by === pretender.uid));
  assert(state.consumed.some((card) => card.uid === pretender.uid && card.by === "void"));
}

function testPretenderCopiedGod11CannotActAgainWithoutTransforming() {
  const { state, pretender } = makePretenderState(god(11), [god(1), god(2), god(3), god(4)]);
  advanceToDecision(state);
  choosePretenderProxy(state);
  assert.strictEqual(state.pending?.kind, "god11");
  const pair = state.pending.options.findIndex((option) => option.payload.uids.includes("g1") && option.payload.uids.includes("g2"));
  chooseAndDrain(state, pair);
  assert.strictEqual(state.pending?.kind, "submerge");
  const current = state.deck.find((card) => card.uid === pretender.uid);
  assert(current && current.type === "worshiper" && !current.transformed);
}

function testPretenderZeroGodVictoryAndLastWorshiperLossPriority() {
  const winning = makeState([worshiper("pretender", 4)]);
  winning.set = "pretender";
  G._test.checkWin(winning);
  assert.strictEqual(winning.result?.type, "win");

  const losingPretender = worshiper("pretender", 4);
  const losing = makeState([losingPretender]);
  losing.set = "pretender";
  G._test.consumeUid(losing, losingPretender.uid, { sourceUid: losingPretender.uid });
  assert.strictEqual(losing.result?.type, "loss");
}

function testPretenderCopiedGod27DoesNotConsumeSolarGod27() {
  const { state } = makePretenderState(god(27), [god(6), god(1), god(2)]);
  advanceToDecision(state);
  choosePretenderProxy(state, null, true);
  assert.strictEqual(state.pending?.kind, "submerge");
  assert(!state.consumed.some((card) => card.uid === "g27"));
}

function testTopRevealWaitsForNext() {
  const hidden = god(19, { veiled: true });
  const state = makeState([hidden, god(1), worshiper()]);
  G.advance(state);
  assert.strictEqual(state.pending.kind, "step");
  assert.strictEqual(state.pending.stepType, "reveal");
  assert(hidden.veiled, "advance() must not reveal the card automatically");
  G.next(state);
  assert.strictEqual(hidden.veiled, false);
}

function testGod19DoesNotActWhenRevealedThisAction() {
  const hidden = god(19, { veiled: true });
  const state = makeState([hidden, worshiper(), god(1), god(2), god(3)]);
  G.advance(state);
  assert.strictEqual(state.pending.kind, "step");
  assert.strictEqual(state.pending.stepType, "reveal");
  G.next(state);
  assert.strictEqual(state.consumed.length, 0);
  drainSteps(state);
  assert.strictEqual(state.pending.kind, "submerge");
  assert.strictEqual(state.consumed.length, 0);
  assert.strictEqual(hidden.beganUnveiled, false);
}

function testGod19ConsumesOneCardPerNext() {
  const state = makeState([god(19), worshiper(), god(1), god(2), god(3)]);
  G.advance(state);
  assert.strictEqual(state.pending.kind, "step");
  assert.strictEqual(state.consumed.length, 0);
  G.next(state);
  assert.strictEqual(state.consumed.length, 1);
  assert.strictEqual(state.pending.kind, "step");
}

function testChoiceDoesNotMutateUntilNext() {
  const target = god(1);
  const state = makeState([god(15), target, god(2), worshiper()]);
  G.advance(state);
  const option = state.pending.options.findIndex((entry) => entry.payload.targetUid === target.uid);
  G.choose(state, option);
  assert(state.deck.some((card) => card.uid === target.uid));
  assert.strictEqual(state.pending.kind, "step");
  G.next(state);
  assert(!state.deck.some((card) => card.uid === target.uid));
  assert.strictEqual(byId(state, 15).transformed, false);
}

function testUndoDuringResolutionReturnsBeforeLastStep() {
  const state = makeState([god(19), worshiper(), god(1), god(2), god(3)]);
  const original = state.deck.map((card) => card.uid);
  G.advance(state);
  G.next(state);
  assert.strictEqual(state.consumed.length, 1);
  const restored = G.undo(state);
  assert.deepStrictEqual(restored.deck.map((card) => card.uid), original);
  assert.strictEqual(restored.consumed.length, 0);
  assert.strictEqual(restored.pending.kind, "step");
  assert.strictEqual(restored.resolution.queue.length, 1);
  assert.strictEqual(restored.resolution.queue[0].targetUid, "g1");
}

function testResolutionSurvivesSaveAndLoad() {
  const values = new Map();
  global.localStorage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  const state = makeState([god(19), worshiper(), god(1), god(2), god(3)]);
  G.advance(state);
  G.saveState(state);
  const loaded = G.loadState();
  assert.strictEqual(loaded.pending.kind, "step");
  assert.strictEqual(loaded.resolution.queue.length, state.resolution.queue.length);
  G.next(loaded);
  assert.strictEqual(loaded.consumed.length, 1);
  delete global.localStorage;
}

function testSaveFileRoundTripPreservesResolutionAndUndo() {
  const state = makeState([god(19), worshiper(), god(1), god(2), god(3)]);
  G.advance(state);
  G.next(state);
  const exportedAt = "2026-07-11T06:30:00.000Z";
  const json = G.serializeState(state, exportedAt);
  const envelope = JSON.parse(json);
  assert.strictEqual(envelope.format, "monotheism-save");
  assert.strictEqual(envelope.formatVersion, 1);
  assert.strictEqual(envelope.exportedAt, exportedAt);
  const restored = G.deserializeState(json);
  assert.strictEqual(restored.exportedAt, exportedAt);
  assert.deepStrictEqual(restored.state.deck.map((card) => card.uid), state.deck.map((card) => card.uid));
  assert.deepStrictEqual(restored.state.consumed.map((card) => card.uid), state.consumed.map((card) => card.uid));
  assert.deepStrictEqual(restored.state.resolution.queue.map((step) => step.type), state.resolution.queue.map((step) => step.type));
  assert.strictEqual(restored.state.pending.kind, state.pending.kind);
  assert.strictEqual(restored.state.undo.length, state.undo.length);
  G.next(restored.state);
  drainSteps(restored.state);
  assert.strictEqual(restored.state.pending.kind, "submerge");
}

function testSaveFileLimitsUndoAndPreservesHiddenCards() {
  const hidden = god(8, { veiled: true });
  const state = makeState([hidden, worshiper(), god(1)]);
  state.undo = Array.from({ length: 10 }, () => clone(makeState([god(2), worshiper(), god(3)])));
  const json = G.serializeState(state, "2026-07-11T06:31:00.000Z");
  const restored = G.deserializeState(json).state;
  assert.strictEqual(restored.undo.length, 8);
  assert.strictEqual(restored.deck[0].veiled, true);
  assert.strictEqual(G.publicCardLabel(restored.deck[0]), "遮蔽神");
}

function testSaveFileRejectsInvalidData() {
  const baseState = makeState([god(1), worshiper(), god(2)]);
  const validEnvelope = JSON.parse(G.serializeState(baseState, "2026-07-11T06:32:00.000Z"));
  const expectCode = (text, code) => assert.throws(() => G.deserializeState(text), (error) => error?.code === code);
  expectCode("{not json", "INVALID_JSON");
  expectCode(JSON.stringify({ ...validEnvelope, format: "other-save" }), "INVALID_FORMAT");
  expectCode(JSON.stringify({ ...validEnvelope, formatVersion: 99 }), "UNSUPPORTED_FORMAT_VERSION");
  expectCode(JSON.stringify({ ...validEnvelope, game: { ...validEnvelope.game, version: 999 } }), "INCOMPATIBLE_GAME_VERSION");

  const duplicate = clone(validEnvelope);
  duplicate.game.consumed.push(clone(duplicate.game.deck[0]));
  expectCode(JSON.stringify(duplicate), "DUPLICATE_UID");

  const unknown = clone(validEnvelope);
  unknown.game.deck[0].id = 999;
  expectCode(JSON.stringify(unknown), "UNKNOWN_CARD");
}

function testUndoWalksBackOneConfirmedStepAtATime() {
  const state = makeState([god(19), worshiper(), god(1), god(2), god(3)]);
  G.advance(state);
  G.next(state);
  assert.strictEqual(state.consumed.length, 1);
  assert.strictEqual(state.pending.stepType, "enterSubmerge");
  G.next(state);
  assert.strictEqual(state.pending.kind, "submerge");

  const beforeEnterSubmerge = G.undo(state);
  assert.strictEqual(beforeEnterSubmerge.consumed.length, 1);
  assert.strictEqual(beforeEnterSubmerge.pending.stepType, "enterSubmerge");

  const beforeConsume = G.undo(beforeEnterSubmerge);
  assert.strictEqual(beforeConsume.consumed.length, 0);
  assert.strictEqual(beforeConsume.pending.stepType, "consume");
}

function testUndoRestoresChoiceAndSubmergeConfirmation() {
  const target = god(1);
  const choiceState = makeState([god(15), target, god(2), worshiper()]);
  G.advance(choiceState);
  const consumeTarget = choiceState.pending.options.findIndex((option) => option.payload.targetUid === target.uid);
  G.choose(choiceState, consumeTarget);
  const restoredChoice = G.undo(choiceState);
  assert.strictEqual(restoredChoice.pending.kind, "god15");
  assert(restoredChoice.deck.some((card) => card.uid === target.uid));

  const submergeState = makeState([god(27), worshiper(), god(2), god(3), god(4), god(5), god(6)]);
  advanceToDecision(submergeState);
  assert.strictEqual(submergeState.pending.kind, "submerge");
  const originalDeck = submergeState.deck.map((card) => card.uid);
  G.choose(submergeState, 0);
  const restoredSubmerge = G.undo(submergeState);
  assert.strictEqual(restoredSubmerge.pending.kind, "submerge");
  assert.deepStrictEqual(restoredSubmerge.deck.map((card) => card.uid), originalDeck);
}

function testUndoSkipsEmptyOrCorruptSnapshots() {
  const valid = makeState([god(8), worshiper(), god(1), god(2), god(3)]);
  const empty = makeState([]);
  empty.phase = "submerge";
  empty.pending = { kind: "submerge", options: [] };
  const duplicate = makeState([god(1), worshiper(), god(1)]);
  empty.undo = [duplicate, valid];
  const restored = G.undo(empty);
  assert(restored.deck.length > 0);
  assert(restored.deck.some((card) => card.type === "worshiper"));
  assert(restored.pending, "A legacy idle snapshot should resume to an interactive state");

  const allInvalid = makeState([]);
  allInvalid.undo = [duplicate, makeState([])];
  const unchanged = G.undo(allInvalid);
  assert.strictEqual(unchanged, allInvalid);
  assert.strictEqual(unchanged.deck.length, 0);
  assert.strictEqual(unchanged.undo.length, 0);
}

function testLoadStateRecoversHistoryOrRejectsEmptySave() {
  const values = new Map();
  global.localStorage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  const valid = makeState([god(8), worshiper(), god(1), god(2), god(3)]);
  const corrupt = makeState([]);
  corrupt.pending = { kind: "submerge", options: [] };
  corrupt.undo = [valid];
  values.set(G.STORAGE_KEY, JSON.stringify(corrupt));
  const recovered = G.loadState();
  assert(recovered && recovered.deck.length === valid.deck.length);
  assert(recovered.pending);

  corrupt.undo = [];
  values.set(G.STORAGE_KEY, JSON.stringify(corrupt));
  assert.strictEqual(G.loadState(), null);
  delete global.localStorage;
}

function testResumeMakesLegacyIdleStateInteractive() {
  const legacy = makeState([god(8), worshiper(), god(1), god(2), god(3)]);
  assert.strictEqual(legacy.pending, null);
  const resumed = G.resume(legacy);
  assert(resumed.pending);
  assert.notStrictEqual(resumed.deck.length, 0);
}

function testOutcomeStepConfirmsDefeatWithoutChangingDeck() {
  const state = makeState(Array.from({ length: 11 }, (_, index) => god(index + 1)));
  const message = G.bi("最后的皈依者被吞噬。", "The final worshiper was consumed.");
  const originalDeck = state.deck.map((card) => card.uid);
  state._deferOutcome = true;
  state.resolution = {
    actorUid: state.deck[0].uid,
    label: G.bi("胜负判定", "Outcome"),
    queue: [{ type: "outcome", outcomeType: "loss", message }],
    stepIndex: 0,
  };
  state.pending = {
    kind: "step",
    prompt: G.bi("下一步：确认失败。", "Next: confirm defeat."),
    stepType: "outcome",
  };

  G.next(state);

  assert.strictEqual(state.result.type, "loss");
  assert.strictEqual(state.pending, null);
  assert.strictEqual(state.resolution, null);
  assert.deepStrictEqual(state.deck.map((card) => card.uid), originalDeck);
}

function testGod1And2OnlyOfferExistingPostMoveNeighbors() {
  [1, 2].forEach((id) => {
    const state = makeState([god(id), god(27), worshiper()]);
    advanceToDecision(state);
    assert.strictEqual(state.pending.kind, "god1");
    const moveSides = state.pending.options.filter((option) => option.payload.mode === "move").map((option) => option.payload.side);
    assert.deepStrictEqual(moveSides, ["above"]);
    chooseAndDrain(state, state.pending.options.findIndex((option) => option.payload.side === "above"));
    assert(state.consumed.some((card) => card.uid === "w-haruspex"));
  });
}

function testExactTwoCardChoicesDoNotShrink() {
  const god11 = makeState([god(11), god(27)]);
  advanceToDecision(god11);
  assert.strictEqual(god11.pending.kind, "submerge");

  const god12 = makeState([god(12, { transformed: true }), worshiper()]);
  advanceToDecision(god12);
  assert.strictEqual(god12.pending.kind, "submerge");
}

function testTransformedGod11CanMovePastEveryRemainingCard() {
  const state = makeState([god(11, { transformed: true }), god(6), worshiper(), god(1)]);
  advanceToDecision(state);
  assert.strictEqual(state.pending.kind, "god11t");
  assert.deepStrictEqual(state.pending.options.map((option) => option.payload.down), [0, 1, 2, 3]);
  chooseAndDrain(state, state.pending.options.findIndex((option) => option.payload.down === 3));
  assert(state.consumed.some((card) => card.uid === "g1"));
  assert.strictEqual(byId(state, 11)?.transformed, false);
}

function testExactVoidChoicesDoNotShrinkOrDeadlock() {
  const god25 = makeState([god(25), worshiper()]);
  advanceToDecision(god25);
  chooseAndDrain(god25, 0);
  assert.notStrictEqual(god25.pending?.kind, "god25Void");
  assert.strictEqual(god25.consumed.length, 0);
  assert(god25.log.some((entry) => zh(entry.message).includes("不足三张")));

  const god29 = makeState([god(29), worshiper()]);
  advanceToDecision(god29);
  assert.strictEqual(god29.pending.kind, "submerge");
  assert(god29.pending.options.length > 0);
}

function testTransformedGod3StopsBeforeAnEmptyAttemptAndDefersOutcome() {
  const state = makeState([god(3, { transformed: true }), worshiper(), god(1)]);
  G.advance(state);
  assert.strictEqual(state.pending.stepType, "moveBottom");

  G.next(state);
  assert.strictEqual(state.pending.stepType, "consumeNearestCount");
  assert.strictEqual(state.resolution.queue[0].remaining, 3);

  G.next(state);
  assert.strictEqual(state.result, null, "Victory must not be checked after the first card in the meal");
  assert.strictEqual(state.pending.stepType, "consumeNearestCount");
  assert.strictEqual(state.resolution.queue[0].remaining, 2);

  G.next(state);
  assert.strictEqual(state.pending.stepType, "outcome");
  assert(!state.resolution.queue.some((step) => step.type === "consumeNearestCount"), "No empty third attempt should be shown");
  G.next(state);
  assert.strictEqual(state.result.type, "loss", "The final outcome is checked only after the whole meal ends");
}

function testGod4AttemptsPersistentGod9ExactlyFourTimes() {
  const fillers = Array.from({ length: 12 }, (_, index) => god(1, { uid: `g4-fill-${index}`, veiled: true }));
  const state = makeState([god(4), worshiper(), god(9), ...fillers]);
  advanceToDecision(state);
  const replacements = state.log.filter((entry) => zh(entry.message).includes("神祇 #9 替代吞噬"));
  assert.strictEqual(replacements.length, 4);
  assert(state.deck.some((card) => card.uid === "g9"), "God #9 should remain when every bottom-three replacement misses it");
}

function testOtherSpatialLoopsStopWithoutEmptySteps() {
  const god6 = makeState([god(6, { transformed: true }), worshiper()]);
  G.advance(god6);
  assert.strictEqual(god6.pending.stepType, "consumeUntilLunar");
  G.next(god6);
  assert.strictEqual(god6.pending.stepType, "outcome");
  assert(!god6.resolution.queue.some((step) => step.type === "consumeUntilLunar"));

  const monk = makeState([worshiper("kikazaru", 4), god(27)]);
  monk.set = "monks";
  G.advance(monk);
  assert.strictEqual(monk.pending.stepType, "outcome");
  assert(!monk.resolution.queue.some((step) => step.type === "consumeBelowCount"));
}

function testVoidChoicesLockTargetsAndMayIncludeTheirSource() {
  const god25 = makeState([god(25), worshiper(), god(1), god(2), god(3)]);
  advanceToDecision(god25);
  G.choose(god25, 0);
  drainSteps(god25);
  assert.strictEqual(god25.pending.kind, "god25Void");
  const god25Choice = god25.pending.options.find((option) => option.payload.uids.includes("g25"));
  assert(god25Choice, "God #25 may be selected for its own void effect");
  const god25Targets = god25Choice.payload.uids.slice();
  G.choose(god25, god25.pending.options.indexOf(god25Choice));
  assert.deepStrictEqual(god25.resolution.queue.filter((step) => step.type === "voidConsume").map((step) => step.targetUid), god25Targets);
  drainSteps(god25);
  god25Targets.forEach((uid) => assert.strictEqual(god25.consumed.find((card) => card.uid === uid)?.by, "void"));

  const worshiperA = worshiper();
  worshiperA.uid = "w-29-a";
  const worshiperB = worshiper();
  worshiperB.uid = "w-29-b";
  const god29 = makeState([god(29), worshiperA, worshiperB]);
  advanceToDecision(god29);
  assert.strictEqual(god29.pending.kind, "god29void");
  const god29Choice = god29.pending.options.find((option) => option.payload.uids.includes("g29"));
  assert(god29Choice, "God #29 may be selected for its own void effect");
  const god29Targets = god29Choice.payload.uids.slice();
  G.choose(god29, god29.pending.options.indexOf(god29Choice));
  assert.deepStrictEqual(god29.resolution.queue.filter((step) => step.type === "voidConsume").map((step) => step.targetUid), god29Targets);
  drainSteps(god29);
  assert.strictEqual(god29.consumed.find((card) => card.uid === "g29")?.by, "void");

  const solarBranch = makeState([god(29), god(1), worshiper()]);
  advanceToDecision(solarBranch);
  assert.strictEqual(solarBranch.pending.kind, "god29");
  assert(!solarBranch.pending.options.some((option) => option.payload.targetUid === "g29"));
}

function testGrantedConsumerContinuesAfterGrantorIsConsumed() {
  [15, 23].forEach((grantorId) => {
    const consumer = god(6, { uid: `granted-consumer-${grantorId}` });
    const victim = god(3, { uid: `granted-victim-${grantorId}`, veiled: true });
    const state = makeState([god(grantorId, { transformed: true }), consumer, victim, worshiper()]);
    advanceToDecision(state);
    assert.strictEqual(state.pending.kind, grantorId === 15 ? "god15t" : "god23t");
    const option = state.pending.options.findIndex((entry) => entry.payload.sourceUid === consumer.uid);
    chooseAndDrain(state, option);
    assert.strictEqual(state.consumed.find((card) => card.uid === `g${grantorId}`)?.by, consumer.uid);
    assert.strictEqual(state.consumed.find((card) => card.uid === victim.uid)?.by, consumer.uid, "The actual consumer continues after eating the grantor");
  });
}

function testGrantedConsumptionStopsWhenGod22ConsumesTheActualConsumer() {
  const consumer = god(6, { uid: "god22-actual-consumer" });
  const survivor = god(3, { uid: "god22-unresolved-target", veiled: true });
  const state = makeState([god(23, { transformed: true }), god(22), consumer, survivor, worshiper()]);
  advanceToDecision(state);
  const option = state.pending.options.findIndex((entry) => entry.payload.sourceUid === consumer.uid);
  chooseAndDrain(state, option);
  assert.strictEqual(state.consumed.find((card) => card.uid === consumer.uid)?.by, "void");
  assert(state.deck.some((card) => card.uid === survivor.uid), "Targets remaining after the actual consumer dies must be cancelled");
}

function testInvalidSpatialStepIsPrunedOnRefreshAndUndo() {
  const legacy = makeState([god(1), worshiper()]);
  legacy.pending = {
    kind: "step",
    stepType: "consumeNearestCount",
    prompt: G.bi("旧版空步骤", "Legacy empty step"),
    options: [],
  };
  legacy.resolution = {
    actorUid: "g3",
    label: G.bi("神祇 #3", "God #3"),
    queue: [{ type: "consumeNearestCount", sourceUid: "g3", remaining: 1, prompt: G.bi("空吞噬", "Empty consumption") }],
    stepIndex: 3,
    triggeredEssences: {},
  };
  legacy._deferOutcome = true;

  const originalLocalStorage = global.localStorage;
  const values = new Map([[G.STORAGE_KEY, JSON.stringify(legacy)]]);
  global.localStorage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  const loaded = G.loadState();
  assert.strictEqual(loaded.pending.stepType, "outcome");
  assert(!loaded.resolution.queue.some((step) => step.type === "consumeNearestCount"));

  const current = makeState([god(2), worshiper(), god(3)]);
  current.undo = [clone(legacy)];
  const restored = G.undo(current);
  assert.strictEqual(restored.pending.stepType, "outcome");
  assert(!restored.resolution.queue.some((step) => step.type === "consumeNearestCount"));

  if (originalLocalStorage === undefined) delete global.localStorage;
  else global.localStorage = originalLocalStorage;
}

function testGod16EssenceTriggersOncePerMeal() {
  const state = makeState([god(15, { transformed: true }), worshiper("haruspex", 1), god(1), god(16), god(2), god(3)]);
  advanceToDecision(state);
  const source = state.pending.options.findIndex((option) => option.payload.sourceUid === "g16");
  assert.notStrictEqual(source, -1);
  chooseAndDrain(state, source);
  assert.deepStrictEqual(state.consumed.filter((card) => card.by === "g16").map((card) => card.uid).sort(), ["g1", "g2"]);
  assert.strictEqual(state.deck.find((card) => card.kind === "haruspex")?.hp, 2);
}

function testGod21EssenceTriggersFromPoetReveal() {
  const state = makeState([worshiper("poet", 2), god(21, { veiled: true }), god(1)]);
  advanceToDecision(state);
  const reveal = state.pending.options.findIndex((option) => option.payload.targetUid === "g21" && option.payload.unveil);
  G.choose(state, reveal);
  for (let i = 0; i < 4; i++) G.next(state);
  assert.strictEqual(state.deck.find((card) => card.uid === "g21")?.veiled, true);
  assert.strictEqual(state.deck.find((card) => card.kind === "poet")?.hp, 1);
}

function testGod21EssenceTriggersFromGod18Reveal() {
  const state = makeState([god(18), god(21, { veiled: true }), god(3, { veiled: true }), worshiper(), god(1)]);
  advanceToDecision(state);
  G.choose(state, 0);
  const reveal21 = state.pending.options.findIndex((option) => option.payload.uids.length === 1 && option.payload.uids[0] === "g21");
  G.choose(state, reveal21);
  for (let i = 0; i < 4; i++) G.next(state);
  assert.strictEqual(state.deck.find((card) => card.uid === "g21")?.veiled, true);
  assert.strictEqual(state.deck.find((card) => card.kind === "haruspex")?.hp, 2);
}

function testGod21EssenceResolvesBeforeGod18ConsumerChoice() {
  const state = makeState([god(18), god(21, { veiled: true }), god(3, { veiled: true }), worshiper(), god(1)]);
  advanceToDecision(state);
  G.choose(state, 0);
  const revealBoth = state.pending.options.findIndex((option) => option.payload.uids.length === 2);
  G.choose(state, revealBoth);
  drainSteps(state);
  assert.strictEqual(state.pending.kind, "god18Consume");
  assert.strictEqual(state.deck.find((card) => card.uid === "g21")?.veiled, true);
  assert.strictEqual(state.deck.find((card) => card.uid === "g3")?.veiled, false);
  assert.strictEqual(state.deck.find((card) => card.kind === "haruspex")?.hp, 2);
  assert.deepStrictEqual(state.pending.options.map((option) => option.payload.sourceUid).sort(), ["g21", "g3"]);
}

function testGod21EssenceTriggersFromPretenderReveal() {
  const state = makeState([worshiper("pretender", 4), god(21, { veiled: true }), god(1), worshiper(), god(2)]);
  state.set = "pretender";
  G.advance(state);
  assert.strictEqual(state.pending.stepType, "pretenderReveal");
  for (let i = 0; i < 4; i++) G.next(state);
  assert.strictEqual(state.deck.find((card) => card.uid === "g21")?.veiled, true);
  assert.strictEqual(state.deck.find((card) => card.kind === "pretender")?.hp, 3);
}

function testOneHpMonksUsePostMoveAdjacency() {
  const cases = [
    { monk: "mizaru", other: "kikazaru", source: 16 },
    { monk: "kikazaru", other: "iwazaru", source: 27 },
    { monk: "iwazaru", other: "mizaru", source: 7 },
  ];
  cases.forEach(({ monk, other, source }) => {
    const state = makeState([worshiper(monk, 1), god(source), worshiper(other, 1), god(1), god(2)]);
    state.set = "monks";
    advanceToDecision(state);
    const healed = state.deck.find((card) => card.kind === other);
    assert(healed, `${other} should survive after moving to the bottom`);
    assert.strictEqual(healed.hp, 4);
    assert.strictEqual(state.deck[state.deck.length - 1].uid, healed.uid);
    assert(state.consumed.some((card) => card.uid === `w-${monk}`));
    assert(state.consumed.some((card) => card.uid === "g1"));
    assert(!state.consumed.some((card) => card.uid === healed.uid));
  });
}

function testPoetMayVeilAnIsolatedGodWithoutConsumption() {
  const isolated = makeState([worshiper("poet", 3), worshiper("spirit", 2), god(1)]);
  isolated.set = "poet";
  advanceToDecision(isolated);
  chooseAndDrain(isolated, isolated.pending.options.findIndex((option) => option.payload.targetUid === "g1"));
  assert.strictEqual(byId(isolated, 1)?.veiled, true);
  assert(!isolated.consumed.some((card) => card.uid === "g1"));
  assert(isolated.log.some((entry) => en(entry.message).includes("remains veiled")));

  const adjacent = makeState([worshiper("poet", 3), god(1), god(2), worshiper("spirit", 2)]);
  adjacent.set = "poet";
  advanceToDecision(adjacent);
  chooseAndDrain(adjacent, adjacent.pending.options.findIndex((option) => option.payload.targetUid === "g1"));
  assert(adjacent.consumed.some((card) => card.uid === "g1" && card.by === "g2"));
}

function testNextStepUiOwnsAndReleasesItsBusyState() {
  const html = fs.readFileSync(require.resolve("../Monotheism-web/index.html"), "utf8");
  const app = fs.readFileSync(require.resolve("../Monotheism-web/src/app.js"), "utf8");
  const handlerStart = app.indexOf('button.addEventListener("click", async () => {', app.indexOf("function renderResolutionStep"));
  const handlerEnd = app.indexOf("});", handlerStart);
  const handler = app.slice(handlerStart, handlerEnd);
  assert(handler.includes("if (stepBusy || button.disabled) return;"));
  assert(!handler.includes("button.disabled = true"));
  assert(handler.includes("transitionState(() => G.next(state), step, button)"));

  const transitionStart = app.indexOf("async function transitionState");
  const transitionEnd = app.indexOf("function setTransitionTriggerBusy", transitionStart);
  const transition = app.slice(transitionStart, transitionEnd);
  assert(transition.indexOf("if (stepBusy) return false;") < transition.indexOf("setTransitionTriggerBusy(trigger, true);"));
  assert(transition.includes("cancelMotionSafely();"));
  assert(transition.includes("setTransitionTriggerBusy(trigger, false);"));
  assert(transition.includes("setTransitionTriggerBusy(nextButton, false);"));
  assert(html.includes('src/game.js?v=pretender-copy-v1'));
  assert(html.includes('src/app.js?v=mobile-quick-jump-v1'));
}

function testLanguageMenuDefaultsToEnglishAndKeepsTheFooterEnglish() {
  const html = fs.readFileSync(require.resolve("../Monotheism-web/index.html"), "utf8");
  assert(html.includes('<html lang="en">'));
  assert(html.includes('<body data-language="en">'));
  assert(html.includes('<select id="languageSelect">'));
  assert(html.includes('<option value="en" data-option-zh="英语" data-option-en="English">English</option>'));
  assert(html.includes('<option value="bilingual" data-option-zh="中英" data-option-en="Chinese + English">Chinese + English</option>'));
  assert(html.includes("Personal PnP aid. Do not publish without permission."));
  assert(html.includes("Source:"));
  assert(html.includes(">BGG thread</a>"));
  assert(!html.includes("公开发布前请确认插画与牌图授权"));
  assert(!/>[^<]*[\u4e00-\u9fff][^<]*</.test(html), "Initial rendered HTML should contain English text only");
  assert(html.includes('src/styles.css?v=mobile-quick-jump-v1'));
  assert(html.includes('src/app.js?v=mobile-quick-jump-v1'));
}

function testUiLanguagePreferenceIsIndependentAndLocalizesDynamicUi() {
  const app = fs.readFileSync(require.resolve("../Monotheism-web/src/app.js"), "utf8");
  const normalizeStart = app.indexOf("function normalizeUiLanguage");
  const normalizeEnd = app.indexOf("\n  function loadUiLanguage", normalizeStart);
  assert.notStrictEqual(normalizeStart, -1);
  assert.notStrictEqual(normalizeEnd, -1);
  const normalizeUiLanguage = Function(
    `const UI_LANGUAGES = new Set(["en", "bilingual"]); ${app.slice(normalizeStart, normalizeEnd)}; return normalizeUiLanguage;`
  )();
  assert.strictEqual(normalizeUiLanguage(undefined), "en");
  assert.strictEqual(normalizeUiLanguage("invalid"), "en");
  assert.strictEqual(normalizeUiLanguage("en"), "en");
  assert.strictEqual(normalizeUiLanguage("bilingual"), "bilingual");

  assert(app.includes('const UI_LANGUAGE_STORAGE_KEY = "monotheism-ui-language"'));
  assert(app.includes('document.documentElement.lang = uiLanguage === "en" ? "en" : "zh-CN"'));
  assert(app.includes("document.body.dataset.language = uiLanguage"));
  assert(app.includes('els.languageSelect.addEventListener("change"'));
  assert(app.includes('if (uiLanguage === "en") {'));
  assert(app.includes('class="localized-primary" lang="en"'));
  assert(app.includes("primaryLocalizedText(title)"));
  assert(app.includes("viewCardText(title)"));
  assert(!app.includes("state.uiLanguage"));
  assert(!app.includes("state.language"));
}

function testSparseDesktopDeckUsesActualCardCount() {
  const app = fs.readFileSync(require.resolve("../Monotheism-web/src/app.js"), "utf8");
  const fitStart = app.indexOf("function calculateDeckFit");
  const fitEnd = app.indexOf("\n  function fitDeckGrid", fitStart);
  assert.notStrictEqual(fitStart, -1, "Missing pure deck-fit calculation");
  assert.notStrictEqual(fitEnd, -1, "Missing fitDeckGrid boundary");
  const calculateDeckFit = Function(`${app.slice(fitStart, fitEnd)}; return calculateDeckFit;`)();
  const sparse = [1, 2, 3].map((count) => calculateDeckFit(count, 1480, 980));
  sparse.forEach((fit, index) => {
    assert.strictEqual(fit.columns, index + 1);
    assert.strictEqual(fit.rows, 1);
    assert.strictEqual(fit.cardWidth, 150);
    assert(fit.cardWidth <= fit.maxCardWidth);
  });
  assert.deepStrictEqual([4, 10, 29].map((count) => {
    const fit = calculateDeckFit(count, 1480, 980);
    return [fit.columns, fit.rows, fit.cardWidth];
  }), [[4, 1, 150], [5, 2, 150], [8, 4, 142.5]]);
  assert(!app.slice(fitStart, fitEnd).includes("availableHeight / 6 / 1.8"));
}

function testVeiledGodEffectIsHiddenUntilReveal() {
  const html = fs.readFileSync(require.resolve("../Monotheism-web/index.html"), "utf8");
  const app = fs.readFileSync(require.resolve("../Monotheism-web/src/app.js"), "utf8");
  const panelStart = app.indexOf("function resolutionEffectPanelHtml");
  const panelEnd = app.indexOf("function resolutionEffectCardHtml", panelStart);
  const panel = app.slice(panelStart, panelEnd);
  const hiddenGuard = panel.indexOf('card.type === "god" && card.veiled');
  const forcedReveal = panel.indexOf("reveal: true");
  assert.notStrictEqual(hiddenGuard, -1, "Veiled gods need a redacted effect-panel branch");
  assert(hiddenGuard < forcedReveal, "The veiled guard must run before any forced public reveal context");
  assert(panel.includes('G.bi("遮蔽神", "Veiled god")'));
  assert(panel.includes('G.bi("揭示后显示牌效。", "The card effect will appear after this god is unveiled.")'));
  assert(html.includes("<title>Monotheism-260713-1531</title>"));
}

function testAdvanceButtonIsRemovedFromPlayerUi() {
  const html = fs.readFileSync(require.resolve("../Monotheism-web/index.html"), "utf8");
  const app = fs.readFileSync(require.resolve("../Monotheism-web/src/app.js"), "utf8");
  assert(!html.includes('id="advanceBtn"'));
  assert(!app.includes("advanceBtn"));
  assert(!html.includes(">推进<"));
}

function testMobileQuickJumpControls() {
  const html = fs.readFileSync(require.resolve("../Monotheism-web/index.html"), "utf8");
  const styles = fs.readFileSync(require.resolve("../Monotheism-web/src/styles.css"), "utf8");
  const app = fs.readFileSync(require.resolve("../Monotheism-web/src/app.js"), "utf8");
  assert(html.includes('id="quickJumpControls"'));
  assert.deepStrictEqual(Array.from(html.matchAll(/data-quick-jump="(top|middle|bottom)"/g), (match) => match[1]), ["top", "middle", "bottom"]);
  assert(html.includes('data-aria-zh="页面快速导航"'));
  assert(html.includes('src/styles.css?v=mobile-quick-jump-v1'));
  assert(html.includes('src/app.js?v=mobile-quick-jump-v1'));
  assert(styles.includes("@media (max-width: 720px)"));
  assert(styles.includes(".quick-jump-controls"));
  assert(styles.includes("touch-action: none"));
  assert(styles.includes("env(safe-area-inset-right)"));
  assert(app.includes("setupQuickJumpControls();"));
  assert(app.includes('Math.hypot(deltaX, deltaY) < 6'));
  assert(app.includes('(prefers-reduced-motion: reduce)'));

  const targetStart = app.indexOf("function quickJumpScrollTarget");
  const targetEnd = app.indexOf("\n  function clampQuickJumpPosition", targetStart);
  assert.notStrictEqual(targetStart, -1, "Missing quick-jump target calculation");
  assert.notStrictEqual(targetEnd, -1, "Missing quick-jump target boundary");
  const quickJumpScrollTarget = Function(`${app.slice(targetStart, targetEnd)}; return quickJumpScrollTarget;`)();
  assert.strictEqual(quickJumpScrollTarget("top", 5000, 800), 0);
  assert.strictEqual(quickJumpScrollTarget("middle", 5000, 800), 2100);
  assert.strictEqual(quickJumpScrollTarget("bottom", 5000, 800), 4200);
  assert.strictEqual(quickJumpScrollTarget("bottom", 600, 800), 0);
}

function byId(state, id) {
  return state.deck.find((card) => card.id === id);
}

const tests = [
  testMotionModuleLoadsWithoutBrowserDom,
  testSetupDeterminism,
  testSubmergeCursesWorshiper,
  testWinDetection,
  testLossWhenFinalWorshiperConsumed,
  testGod9Replacement,
  testGod7ConsumesAbove,
  testGod13ReplacementTransforms,
  testGod22ReplacementBlesses,
  testGod21OnUnveilMovesNearMiddle,
  testPublicViewHidesVeiledGod,
  testPublicViewShowsUnveiledGod,
  testTransformedPublicTextMatchesCurrentFace,
  testAllGodNumbersMatchCardFaces,
  testSubmergeNumbersUseFaceOrder,
  testUndoRefreshesSavedSubmergeOptions,
  testChoiceLabelsHideVeiledTargets,
  testGod18PeekTwoStages,
  testConsumedVeiledLogIsRedacted,
  testGod19StepPromptRedactsVeiledGods,
  testTransformedGod5VoidPromptRedactsVeiledGods,
  testConsumedCardsPreserveVisibilityAndOrder,
  testRevealLogKeepsSeenIdentityThenCurrentViewHidesAgain,
  testPrintedCardTextIsComplete,
  testWorshiperSetsCoverAllCards,
  testWorshiperPresentationTracksHp,
  testBlessAndCurseChangeWorshiperFace,
  testBilingualDefinitionsAndState,
  testEnglishPublicViewHidesVeiledGod,
  testGod27ActsOnlyOnceBeforeSubmerging,
  testGod27AspectsMatchCardFace,
  testGod2ActsAfterGod6MovesAboveGod27,
  testGod2StillSubmergesWithoutAdjacentSolarGod,
  testGod24ChecksSecondAndThirdCards,
  testGod10DoesNotMoveWorshiperAfterGod7ConsumesIt,
  testGod10MovesWorshiperWhenItSurvives,
  testGod10ChoosesOnlySurvivingWorshipersAfterConsumption,
  testMissingRequiredCardSkipsRestoredMoveStep,
  testGod5MustConsumeSuccessfullyToTransform,
  testGod12StopsAfterItsSourceIsConsumed,
  testGod15tGrantedAdjacentConsumptionStopsAfterSourceIsConsumed,
  testGod15tGrantedAdjacentConsumptionCancelsUnresolvedTarget,
  testGod18RevealsBothBeforeChoosingConsumer,
  testGod18SingleRevealConsumesWithoutConsumerChoice,
  testGod18LegacyConsumeChoiceResumesBeforeReveals,
  testGod25ChoosesThreeOfBottomFive,
  testOversizedSubmergeConsumesRemainingDeck,
  testGod19UsesTheActuallyAdjacentGodAsConsumer,
  testGod20LetsPlayerChooseAnyAdjacentCard,
  testMizaruTreatsVeiledGodAsHavingNoAspects,
  testSpiritGuideWithNoTargetDoesNotCreateEmptyChoice,
  testPretenderCopyDoesNotDeleteTheWrongCard,
  testNormalAndTransformedActionsAreTrackedSeparately,
  testPretenderCanTreatAnyGodAsCurseTarget,
  testPretenderJustRevealedGodDoesNotBeginUnveiled,
  testPretenderAlreadyUnveiledGodUsesBeganUnveiledEffects,
  testPretenderNeverAppearsInGodOnlyChoices,
  testPretenderCountsAsWorshiperForCopiedGod19,
  testPretenderCopiedGod20WithoutProxyDoesNotDeadlock,
  testPretenderCopiedGod6BlessesSelfWithoutProxy,
  testPretenderCopiedCurseConsumesSelfWithoutProxy,
  testPretenderCopiedGod5CurseContinuesToSolarConsumption,
  testPretenderBypassesGodOnlyDefensesButTriggersGod7,
  testPretenderCopiedGod11CannotActAgainWithoutTransforming,
  testPretenderZeroGodVictoryAndLastWorshiperLossPriority,
  testPretenderCopiedGod27DoesNotConsumeSolarGod27,
  testTopRevealWaitsForNext,
  testGod19DoesNotActWhenRevealedThisAction,
  testGod19ConsumesOneCardPerNext,
  testChoiceDoesNotMutateUntilNext,
  testUndoDuringResolutionReturnsBeforeLastStep,
  testResolutionSurvivesSaveAndLoad,
  testSaveFileRoundTripPreservesResolutionAndUndo,
  testSaveFileLimitsUndoAndPreservesHiddenCards,
  testSaveFileRejectsInvalidData,
  testUndoWalksBackOneConfirmedStepAtATime,
  testUndoRestoresChoiceAndSubmergeConfirmation,
  testUndoSkipsEmptyOrCorruptSnapshots,
  testLoadStateRecoversHistoryOrRejectsEmptySave,
  testResumeMakesLegacyIdleStateInteractive,
  testOutcomeStepConfirmsDefeatWithoutChangingDeck,
  testGod1And2OnlyOfferExistingPostMoveNeighbors,
  testExactTwoCardChoicesDoNotShrink,
  testTransformedGod11CanMovePastEveryRemainingCard,
  testExactVoidChoicesDoNotShrinkOrDeadlock,
  testTransformedGod3StopsBeforeAnEmptyAttemptAndDefersOutcome,
  testGod4AttemptsPersistentGod9ExactlyFourTimes,
  testOtherSpatialLoopsStopWithoutEmptySteps,
  testVoidChoicesLockTargetsAndMayIncludeTheirSource,
  testGrantedConsumerContinuesAfterGrantorIsConsumed,
  testGrantedConsumptionStopsWhenGod22ConsumesTheActualConsumer,
  testInvalidSpatialStepIsPrunedOnRefreshAndUndo,
  testGod16EssenceTriggersOncePerMeal,
  testGod21EssenceTriggersFromPoetReveal,
  testGod21EssenceTriggersFromGod18Reveal,
  testGod21EssenceResolvesBeforeGod18ConsumerChoice,
  testGod21EssenceTriggersFromPretenderReveal,
  testOneHpMonksUsePostMoveAdjacency,
  testPoetMayVeilAnIsolatedGodWithoutConsumption,
  testVeiledGodEffectIsHiddenUntilReveal,
  testNextStepUiOwnsAndReleasesItsBusyState,
  testLanguageMenuDefaultsToEnglishAndKeepsTheFooterEnglish,
  testUiLanguagePreferenceIsIndependentAndLocalizesDynamicUi,
  testSparseDesktopDeckUsesActualCardCount,
  testAdvanceButtonIsRemovedFromPlayerUi,
  testMobileQuickJumpControls,
];

for (const test of tests) {
  test();
  console.log(`ok ${test.name}`);
}

console.log(`${tests.length} tests passed`);
