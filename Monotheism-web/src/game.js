(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Monotheism = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const SAVE_VERSION = 2;
  const STORAGE_KEY = "monotheism-static-html-save";
  const SAVE_FILE_FORMAT = "monotheism-save";
  const SAVE_FILE_FORMAT_VERSION = 1;
  const CARD_ASSET_VERSION = "full-color-v2";

  function bi(zh, en) {
    return { zh, en };
  }

  function localize(value, locale = "zh") {
    if (value && typeof value === "object" && "zh" in value && "en" in value) return value[locale] || value.zh;
    return String(value ?? "");
  }

  const GODS = {
    1: { n: [5, 4], aspects: ["sun", "skull"], text: bi("若此牌与具有太阳属性的神相邻，则选择：此牌吞噬该神；或此牌向下越过接下来的两张牌，再吞噬一张相邻牌。", "If this is next to a god with a solar aspect, this either consumes that god or this moves down past the next two cards, then consumes a card next to itself.") },
    2: { n: [4, 5], aspects: ["sun", "skull"], text: bi("若此牌与具有太阳属性的神相邻，则选择：吞噬该神；或者向下越过接下来的两张牌，再吞噬一张与自己相邻的牌。", "If this is next to a god with a solar aspect, this either consumes that god or this moves down past the next two cards, then consumes a card next to itself.") },
    3: { n: [4, 6], t: [3, 1], aspects: [], text: bi("若此牌与遮蔽神相邻，将该遮蔽神移至底部。然后此牌转化并移至底部。", "If this is next to a veiled god, move that veiled god to the bottom. Then, this moves to the bottom, transformed.") },
    4: { n: [3, 6], aspects: ["skull"], text: bi("若此牌与皈依者相邻，将该皈依者移至底部。然后此牌吞噬离自己最近的四张牌。", "If this is next to a worshiper, move that worshiper to the bottom. Then this consumes the four cards nearest to itself.") },
    5: { n: [5, 6], t: [7, 4], aspects: ["sun"], text: bi("此牌可以吞噬前四张牌中的任意神。若如此做，此牌转化并移至底部。", "This may consume any god from among the top four cards. If so, this moves to the bottom, transformed.") },
    6: { n: [2, 3], t: [2, 3], aspects: ["moon"], text: bi("你可以祝福最近的皈依者。若如此做，此牌转化并移至底部。", "You may bless the nearest worshiper. If so, this moves to the bottom, transformed.") },
    7: { n: [5, 4], aspects: ["moon"], essence: true, text: bi("当此牌被吞噬时，其上方所有牌也被虚空吞噬。", "When this is consumed, all cards above this are also consumed by the void.") },
    8: { n: [6, 8], aspects: ["moon"], text: bi("若此牌与具有月亮属性的神相邻，遮蔽前六张牌中的任意另一位已揭示神。然后该神被其相邻的一位神吞噬。若刚被遮蔽的神旁没有神，它仍保持遮蔽，但不会被吞噬。", "If this is next to a god with a lunar aspect, veil any other unveiled god from among the top six cards. Then that god is consumed by a god next to it. If no gods are next to the god that was veiled, it is still veiled, but not consumed.") },
    9: { n: [3, 6], aspects: ["sun"], essence: true, text: bi("当一位神试图吞噬此牌时，改为由虚空吞噬底部三张牌。若此牌位于底部三张之中，也会被吞噬。", "When a god attempts to consume this, instead the bottom three cards are consumed by the void. If this is in the bottom three, this is consumed, too.") },
    10: { n: [4, 7], aspects: ["moon"], text: bi("若此牌与具有月亮属性的神相邻，前四张牌中的任意一位神吞噬其所有相邻牌。然后将一名皈依者移至牌堆顶部。若此牌已被吞噬，则无法将皈依者移至牌堆顶部。", "If this is next to a god with a lunar aspect, any god from among the top four cards consumes every card next to it. Then, move a worshiper to the top of the deck. If this has been consumed, it cannot move a worshiper to the top of the deck.") },
    11: { n: [2, 4], t: [4, 2], aspects: ["sun", "skull"], text: bi("若此牌与具有太阳属性的神相邻，此牌吞噬前四张牌中的任意两张，然后转化。转化后，此牌可以再次行动。", "If this is next to a god with a solar aspect, this consumes any two cards from among the top four, then transforms. After transforming, this may act again.") },
    12: { n: [6, 3], t: [2, 1], aspects: ["skull"], essence: true, text: bi("当此牌吞噬一位或多位神时，此牌转化。", "When this consumes one or more gods, this transforms.") },
    13: { n: [4, 7], t: [2, 1], aspects: ["sun"], essence: true, text: bi("当一位神试图吞噬此牌时，改为由此牌吞噬其所有相邻牌，然后转化。", "When a god attempts to consume this, instead, this consumes every card next to itself, then transforms.") },
    14: { n: [3, 5], aspects: ["sun"], text: bi("若此牌与具有太阳属性的神相邻，将底部三张牌中的任意一张移至牌堆顶部。然后祝福最近的皈依者。", "If this is next to a god with a solar aspect, move any card from among the bottom three to the top of the deck. Then, bless the nearest worshiper.") },
    15: { n: [6, 4], t: [5, 1], aspects: ["sun", "skull"], text: bi("若此牌在本次行动开始时已揭示，则吞噬前六张牌中的任意一张。然后此牌转化并移至底部。", "If this began unveiled, this consumes any card from among the top six. Then, this moves to the bottom, transformed.") },
    16: { n: [6, 5], aspects: [], essence: true, text: bi("当此牌吞噬一位或多位神时，祝福任意皈依者。然后将该皈依者移至底部。", "When this consumes one or more gods, bless any worshiper. Then, move that worshiper to the bottom.") },
    17: { n: [7, 5], t: [3, 2], aspects: [], text: bi("若离此牌最近的三张牌均为已揭示神，此牌转化并移至底部。", "If the three cards nearest to this are all unveiled gods, this moves to the bottom, transformed.") },
    18: { n: [4, 3], aspects: [], text: bi("若任意位置有一对相邻遮蔽神，选择其中一对。查看两张牌后，你必须揭示一张或两张。以此方式揭示的一位神吞噬其所有相邻牌。否则，诅咒最近的皈依者。", "If there is a pair of veiled gods next to each other, anywhere, choose one such pair. After peeking at both these gods, you must unveil one or both. Then a god unveiled this way consumes every card next to it. Otherwise, curse the nearest worshiper.") },
    19: { n: [5, 3], aspects: ["moon"], text: bi("若此牌在本次行动开始时已揭示，每位与皈依者相邻的神都被其相邻的一位神吞噬。若某位神与皈依者相邻、但未与另一位神相邻，则不会被吞噬。", "If this began unveiled, every god next to a worshiper is consumed by a god next to it. Any god that is next to a worshiper but not another god is not consumed.") },
    20: { n: [1, 3], aspects: ["moon", "skull"], text: bi("若此牌在本次行动开始时已揭示，将其移至任意皈依者旁并诅咒该皈依者。然后此牌吞噬任意一张相邻牌。移动结束时，此牌可以位于皈依者正上方或正下方。", "If this began unveiled, this moves to be next to any worshiper. This curses that worshiper. Then this consumes any one card next to itself. This may end its move either directly above or directly below a worshiper.") },
    21: { n: [1, 1], aspects: [], text: bi("当此牌被揭示时，诅咒最近的皈依者。然后遮蔽此牌，并在不查看的情况下将其移至牌堆中部附近的随机位置。", "When this is unveiled, curse the nearest worshiper. Then veil this and move it to a random location near the middle of the deck, without looking.") },
    22: { n: [5, 4], aspects: ["moon"], essence: true, text: bi("当一位神试图吞噬此牌时，改为由虚空吞噬与此牌相邻的每位神，并祝福最近的皈依者。若此牌旁没有神，则此牌仍会被吞噬。若此牌被吞噬，则不会祝福皈依者。", "When a god attempts to consume this, instead every god next to this is consumed by the void, and the nearest worshiper is blessed. If no gods are next to this, then this is still consumed. If this is consumed, no worshiper will be blessed.") },
    23: { n: [8, 6], t: [3, 2], aspects: ["moon", "skull"], text: bi("若此牌与具有月亮属性的神相邻，此牌吞噬该神。然后此牌转化并移至底部。", "If this is next to a god with a lunar aspect, this consumes that god. Then this moves to the bottom, transformed.") },
    24: { n: [7, 5], aspects: ["sun", "skull"], text: bi("若此牌与一对都具有太阳属性的神相邻，吞噬任意一位已揭示神。", "If this is next to a pair of gods that both have a solar aspect, consume any unveiled god.") },
    25: { n: [7, 8], aspects: ["skull"], text: bi("若此牌与遮蔽神相邻，吞噬该遮蔽神，然后祝福最近的皈依者。否则，将一名皈依者移至此牌正下方，再由虚空吞噬底部五张牌中的三张。", "If this is next to a veiled god, this consumes that veiled god. Then bless the nearest worshiper. Otherwise, move a worshiper to be directly beneath this. Then three cards from among the bottom five are consumed by the void.") },
    26: { n: [4, 2], aspects: ["sun", "skull"], text: bi("若此牌与具有太阳属性的神相邻，此牌吞噬所有遮蔽神。", "If this is next to a god with a solar aspect, this consumes all veiled gods.") },
    27: { n: [3, 6], aspects: ["sun", "skull"], text: bi("若此牌与不具有太阳属性的神相邻，此牌吞噬该神。遮蔽神没有属性，因此会被此牌吞噬。", "If this is next to a god without a solar aspect, this consumes that god. Veiled gods have no aspects. This will consume veiled gods.") },
    28: { n: [6, 5], aspects: ["moon", "skull"], text: bi("若此牌与具有月亮属性的神相邻，此牌吞噬该神。然后将任意一张牌移至牌堆顶部或底部。", "If this is next to a god with a lunar aspect, this consumes that god. Then move any card to the top or to the bottom of the deck.") },
    29: { n: [9, 5], aspects: ["moon", "skull"], text: bi("若没有神具有太阳属性，由虚空吞噬底部五张牌中的三、四或五张。否则，此牌吞噬前三张牌中的一张。", "If no gods have a solar aspect, three, four, or five cards from among the bottom five are consumed by the void. Otherwise, this consumes one card from among the top three.") },
  };

  const TRANSFORMED_TEXTS = {
    3: bi("若此牌在本次行动开始时已揭示，将其移至牌堆底部。然后此牌吞噬离自己最近的三张牌。", "If this began unveiled, this moves to the bottom of the deck. Then this consumes the three cards nearest to itself."),
    5: bi("若所有已揭示神都具有太阳属性，除本牌外的所有神均被虚空吞噬。否则，诅咒最近的皈依者，并吞噬一位具有太阳属性的神。", "If every unveiled god has a solar aspect, all gods other than this are consumed by the void. Otherwise, this curses the nearest worshiper and consumes a god with a solar aspect."),
    6: bi("若此牌在本次行动开始时已揭示，反复吞噬最近的牌，直到吞噬了两位具有月亮属性的神。", "If this began unveiled, this consumes the nearest card, repeatedly, until this has consumed two gods with a lunar aspect."),
    11: bi("若此牌与具有月亮属性的神相邻，此牌向下越过任意张牌。然后吞噬其所有相邻牌，并转化。", "If this is next to a god with a lunar aspect, this moves down past any number of cards. Then, this consumes every card next to itself, and transforms."),
    12: bi("若此牌在本次行动开始时已揭示，吞噬前四张牌中的两张。", "If this began unveiled, this consumes two cards from among the top four."),
    13: bi("若此牌与具有骷髅属性的神相邻，吞噬除此牌外所有具有骷髅属性的神。", "If this is next to a god with a skull aspect, this consumes every other god with a skull aspect."),
    15: bi("若此牌在本次行动开始时已揭示，选择底部六张牌中的任意一位神，使其吞噬所有相邻牌。然后此牌转化并移至底部。", "If this began unveiled, any god from among the bottom six cards consumes every card next to it. Then, this moves to the bottom, transformed."),
    17: bi("若此牌与已揭示神相邻，反复吞噬最近的已揭示神，直到与皈依者或遮蔽神相邻才停止。", "If this is next to an unveiled god, this consumes the nearest unveiled god, repeatedly, and stops only after it is next to a worshiper or veiled god."),
    23: bi("若此牌在本次行动开始时已揭示，选择前六张牌中的任意一位神，使其吞噬所有相邻牌。即使此牌已被吞噬，所选择的神仍会吞噬其所有相邻牌。", "If this began unveiled, any god from among the top six cards consumes every card next to itself. The chosen god will consume every card next to itself even if this has been consumed."),
  };

  Object.entries(TRANSFORMED_TEXTS).forEach(([id, text]) => {
    GODS[id].transformedText = text;
  });

  const WORSHIPERS = {
    haruspex: {
      title: bi("经文占卜师", "The Haruspex of Scriptures"), hp: 3, n: [4, 1],
      asset: "worshiper-haruspex.webp", backAsset: "worshiper-haruspex-back.webp",
      states: {
        4: { side: "front", rotated: true, text: bi("若前三张牌中有已揭示神：前三张牌中的一位已揭示神吞噬其所有相邻神。本回合此皈依者下潜时仍会受到诅咒。", "If any unveiled gods are among the top three cards: An unveiled god from among the top three cards consumes every god next to itself. This turn, the worshiper will be cursed when it is submerged.") },
        3: { side: "front", rotated: false, text: bi("若此牌位于顶部，且你选择下潜三张或更多牌：本回合此皈依者下潜时，改为祝福而非诅咒。", "If this is on top and you choose to submerge three or more cards: Bless this worshiper instead of cursing it this turn.") },
        2: { side: "back", rotated: false, text: bi("若此牌位于顶部，且你选择下潜三张或更多牌：本回合此皈依者下潜时，改为祝福而非诅咒。", "If this is on top and you choose to submerge three or more cards: Bless this worshiper instead of cursing it this turn.") },
        1: { side: "back", rotated: true, text: bi("若此牌位于顶部，且你选择下潜三张或更多牌：本回合此皈依者下潜时，改为祝福而非诅咒。", "If this is on top and you choose to submerge three or more cards: Bless this worshiper instead of cursing it this turn.") },
      },
    },
    pretender: {
      title: bi("自神僭称者", "The Autotheistic Pretender"), hp: 4, n: [3, 2],
      asset: "worshiper-pretender.webp", backAsset: "worshiper-pretender-back.webp",
      states: {},
    },
    mizaru: {
      title: bi("米扎鲁，博学僧", "Mizaru, the Learned Monk"), hp: 4, n: [1, 9],
      asset: "worshiper-mizaru.webp", backAsset: "worshiper-mizaru-back.webp",
      states: {},
    },
    kikazaru: {
      title: bi("基卡扎鲁，虔信僧", "Kikazaru, the Pious Monk"), hp: 4, n: [3, 7],
      asset: "worshiper-kikazaru.webp", backAsset: "worshiper-kikazaru-back.webp",
      states: {},
    },
    iwazaru: {
      title: bi("伊瓦扎鲁，静默僧", "Iwazaru, the Quiet Monk"), hp: 4, n: [2, 8],
      asset: "worshiper-iwazaru.webp", backAsset: "worshiper-iwazaru-back.webp",
      states: {},
    },
    spirit: {
      title: bi("灵魂向导", "The Spirit Guide"), hp: 2, n: [4, 1],
      asset: "worshiper-spirit-guide.webp", backAsset: "worshiper-spirit-guide-back.webp",
      states: {},
    },
    poet: {
      title: bi("诗人", "The Poet"), hp: 2, n: [5, 3],
      asset: "worshiper-poet.webp", backAsset: "worshiper-poet-back.webp",
      states: {
        4: { side: "front", rotated: false, text: bi("若所有神均已揭示：遮蔽任意一位神，然后该神被其相邻的一位神吞噬。", "If all gods are unveiled: Veil any one god, then that god is consumed by a god next to it.") },
        3: { side: "front", rotated: false, text: bi("若所有神均已揭示：遮蔽任意一位神，然后该神被其相邻的一位神吞噬。", "If all gods are unveiled: Veil any one god, then that god is consumed by a god next to it.") },
        2: { side: "front", rotated: true, text: bi("若此牌位于顶部：你可以查看任意一位遮蔽神，并可以将其揭示。", "If this is on top: You may peek at any one veiled god. You may unveil that god.") },
        1: { side: "back", rotated: true, text: bi("当此牌将受到诅咒时：若灵魂向导尚未被吞噬，此牌改为受到祝福而非诅咒。", "When this would be cursed: If The Spirit Guide has not been consumed, this is blessed instead of being cursed.") },
      },
    },
  };

  const pretenderText = bi("若此牌位于顶部：将此牌视为相邻神的复制。若该神处于遮蔽状态，将其揭示。若相邻神发生改变，此牌再次行动。每次行动时，此牌可将任意一位神视为皈依者。此牌尝试诅咒时改为吞噬；尝试祝福时受到祝福；且不能转化。", "If this is on top: Treat this as a copy of the god next to this. If that god is veiled, unveil it. If the next god changes, this acts again. Each time this acts, this may treat any one god as a worshiper. This consumes when attempting to curse, is blessed when attempting to bless, and cannot transform.");
  const spiritText = bi("若此牌位于顶部：与任意一位已揭示神交换在牌堆中的位置。", "If this is on top: This exchanges positions in the deck with any unveiled god.");
  const monkTexts = {
    mizaru: {
      normal: bi("若此牌与一位既无太阳也无月亮属性的神相邻：该神吞噬其下方三张牌。", "If this is next to a god with neither a solar aspect nor a lunar aspect: That god consumes the three cards beneath itself."),
      final: bi("若此牌与一位既无太阳也无月亮属性的神相邻：祝福最近的另一名皈依者三次，并将该皈依者移至底部。然后与此牌相邻的神吞噬其所有相邻牌。", "If this is next to a god with neither a solar aspect nor a lunar aspect: Bless the nearest other worshiper three times and move that worshiper to the bottom. Then the god next to this consumes all cards next to itself."),
    },
    kikazaru: {
      normal: bi("若此牌与具有太阳属性的神相邻：该神吞噬其下方三张牌。", "If this is next to a god with a solar aspect: That god consumes the three cards beneath itself."),
      final: bi("若此牌与具有太阳属性的神相邻：祝福最近的另一名皈依者三次，并将该皈依者移至底部。然后与此牌相邻的神吞噬其所有相邻牌。", "If this is next to a god with a solar aspect: Bless the nearest other worshiper three times and move that worshiper to the bottom. Then the god next to this consumes all cards next to itself."),
    },
    iwazaru: {
      normal: bi("若此牌与具有月亮属性的神相邻：该神吞噬其下方三张牌。", "If this is next to a god with a lunar aspect: That god consumes the three cards beneath itself."),
      final: bi("若此牌与具有月亮属性的神相邻：祝福最近的另一名皈依者三次，并将该皈依者移至底部。然后与此牌相邻的神吞噬其所有相邻牌。", "If this is next to a god with a lunar aspect: Bless the nearest other worshiper three times and move that worshiper to the bottom. Then the god next to this consumes all cards next to itself."),
    },
  };

  WORSHIPERS.pretender.states = {
    4: { side: "front", rotated: false, text: pretenderText },
    3: { side: "front", rotated: true, text: pretenderText },
    2: { side: "back", rotated: false, text: pretenderText },
    1: { side: "back", rotated: true, text: pretenderText },
  };
  ["mizaru", "kikazaru", "iwazaru"].forEach((kind) => {
    WORSHIPERS[kind].states = {
      4: { side: "front", rotated: false, text: monkTexts[kind].normal },
      3: { side: "front", rotated: true, text: monkTexts[kind].normal },
      2: { side: "back", rotated: false, text: monkTexts[kind].normal },
      1: { side: "back", rotated: true, text: monkTexts[kind].final },
    };
  });
  WORSHIPERS.spirit.states = {
    4: { side: "back", rotated: true, text: spiritText },
    3: { side: "back", rotated: false, text: spiritText },
    2: { side: "front", rotated: false, text: spiritText },
    1: { side: "front", rotated: true, text: spiritText },
  };
  Object.values(WORSHIPERS).forEach((def) => {
    def.text = def.states[def.hp].text;
    def.transformedText = def.states[1].text;
  });

  const WORSHIPER_SETS = {
    haruspex: ["haruspex"],
    pretender: ["pretender"],
    monks: ["mizaru", "kikazaru", "iwazaru"],
    poet: ["poet", "spirit"],
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function rng(seed) {
    let x = seed >>> 0;
    return function () {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      return ((x >>> 0) / 4294967296);
    };
  }

  function shuffle(list, seed) {
    const out = list.slice();
    const rand = rng(seed);
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function newGame(options = {}) {
    const seed = Number(options.seed || Date.now()) >>> 0;
    const set = options.set || "haruspex";
    const gods = shuffle(Array.from({ length: 29 }, (_, i) => createGod(i + 1)), seed);
    const worshipers = (WORSHIPER_SETS[set] || WORSHIPER_SETS.haruspex).map(createWorshiper);
    const state = {
      version: SAVE_VERSION,
      seed,
      set,
      deck: gods.concat(worshipers),
      consumed: [],
      log: [],
      phase: "advance",
      pending: null,
      result: null,
      undo: [],
      turn: 1,
      _serial: 0,
      _actChain: null,
      resolution: null,
    };
    log(state, bi(
      `新游戏开始。随机种子 ${seed}，皈依者：${setLabel(set, "zh")}。`,
      `New game started. Seed ${seed}; worshiper set: ${setLabel(set, "en")}.`
    ));
    advance(state);
    return state;
  }

  function createGod(id) {
    return { uid: `g${id}`, type: "god", id, veiled: true, transformed: false, beganUnveiled: false };
  }

  function createWorshiper(kind) {
    const def = WORSHIPERS[kind];
    return { uid: `w-${kind}`, type: "worshiper", kind, hp: def.hp, maxHp: 4 };
  }

  const SET_LABELS = {
    haruspex: bi("经文占卜师", "The Haruspex of Scriptures"),
    pretender: bi("自神僭称者", "The Autotheistic Pretender"),
    monks: bi("三位僧侣", "The Three Monks"),
    poet: bi("诗人与灵魂向导", "The Poet and the Spirit Guide"),
  };

  function setLabel(set, locale = "zh") {
    return localize(SET_LABELS[set] || bi(set, set), locale);
  }

  function cardLabel(card, locale = "zh") {
    if (!card) return locale === "en" ? "None" : "无";
    if (card.type === "god") {
      if (locale === "en") return `God #${card.id}${card.transformed ? " (transformed)" : ""}`;
      return `神祇 #${card.id}${card.transformed ? "（已转化）" : ""}`;
    }
    return localize(WORSHIPERS[card.kind].title, locale);
  }

  function publicCardLabel(card, context = {}, locale = "zh") {
    if (!card) return locale === "en" ? "None" : "无";
    if (card.type === "worshiper") return localize(WORSHIPERS[card.kind].title, locale);
    const forceReveal = context.reveal || context.peekUids?.includes(card.uid);
    if (card.veiled && !forceReveal) {
      if (context.zone === "bottom" && Number.isFinite(context.bottomPosition)) {
        return locale === "en" ? `Veiled god, ${ordinal(context.bottomPosition + 1)} from bottom` : `底部第 ${context.bottomPosition + 1} 张遮蔽神`;
      }
      if (Number.isFinite(context.position)) return locale === "en" ? `Veiled god, position ${context.position + 1}` : `第 ${context.position + 1} 张遮蔽神`;
      return locale === "en" ? "Veiled god" : "遮蔽神";
    }
    return cardLabel(card, locale);
  }

  function publicCardBi(card, context = {}) {
    return bi(publicCardLabel(card, context, "zh"), publicCardLabel(card, context, "en"));
  }

  function ordinal(number) {
    const mod100 = number % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${number}th`;
    return `${number}${{ 1: "st", 2: "nd", 3: "rd" }[number % 10] || "th"}`;
  }

  function cardAsset(card) {
    if (!card) return "";
    if (card.type === "worshiper") {
      const def = WORSHIPERS[card.kind];
      const state = worshiperState(card);
      return cardAssetPath(state.side === "back" ? def.backAsset : def.asset);
    }
    if (card.veiled) return cardAssetPath("god-back.webp");
    return cardAssetPath(`god-${String(card.id).padStart(2, "0")}.webp`);
  }

  function publicCardAsset(card, context = {}) {
    if (!card) return "";
    if (card.type === "worshiper") return cardAsset(card);
    if (card.veiled && !context.reveal && !context.peekUids?.includes(card.uid)) return cardAssetPath("god-back.webp");
    return cardAssetPath(`god-${String(card.id).padStart(2, "0")}.webp`);
  }

  function cardAssetPath(filename) {
    return `assets/cards/${filename}?v=${CARD_ASSET_VERSION}`;
  }

  function worshiperState(card) {
    if (!card || card.type !== "worshiper") return null;
    const def = WORSHIPERS[card.kind];
    const rawHp = Number(card.hp);
    const hp = Math.max(1, Math.min(4, Number.isFinite(rawHp) ? rawHp : def.hp));
    return def.states[hp] || def.states[def.hp];
  }

  function publicCardRotated(card, context = {}) {
    if (!card) return false;
    if (card.type === "worshiper") return !!worshiperState(card)?.rotated;
    const hidden = card.veiled && !context.reveal && !context.peekUids?.includes(card.uid);
    return !hidden && !!card.transformed;
  }

  function numbers(card) {
    if (!card) return [];
    if (card.type === "worshiper") return WORSHIPERS[card.kind]?.n || [];
    if (card.type !== "god" || card.veiled) return [];
    const def = GODS[card.id];
    return card.transformed && def.t ? def.t : def.n;
  }

  function aspects(card) {
    if (!card || card.type !== "god" || card.veiled) return [];
    return GODS[card.id].aspects || [];
  }

  function publicNumbers(card, context = {}) {
    if (!card) return [];
    if (card.type === "worshiper") return numbers(card);
    if (card.type !== "god") return [];
    if (card.veiled && !context.reveal && !context.peekUids?.includes(card.uid)) return [];
    return numbers({ ...card, veiled: false });
  }

  function publicAspects(card, context = {}) {
    if (!card || card.type !== "god") return [];
    if (card.veiled && !context.reveal && !context.peekUids?.includes(card.uid)) return [];
    return GODS[card.id].aspects || [];
  }

  function publicText(card, context = {}) {
    if (!card) return bi("", "");
    if (card.type === "worshiper") return worshiperState(card)?.text || bi("", "");
    if (card.type !== "god") return bi("", "");
    if (card.veiled && !context.reveal && !context.peekUids?.includes(card.uid)) {
      return bi("遮蔽神没有公开的数字、属性或能力。", "A veiled god has no public numbers, aspects, or ability.");
    }
    const def = GODS[card.id];
    return card.transformed && def.transformedText ? def.transformedText : def.text;
  }

  function optionLabel(state, cardOrUid, prefix = bi("", ""), suffix = bi("", "")) {
    const card = typeof cardOrUid === "string" ? byUid(state, cardOrUid) : cardOrUid;
    const pos = card ? state.deck.findIndex((c) => c.uid === card.uid) : null;
    return bi(
      `${localize(prefix, "zh")}${publicCardLabel(card, { position: pos }, "zh")}${localize(suffix, "zh")}`,
      `${localize(prefix, "en")}${publicCardLabel(card, { position: pos }, "en")}${localize(suffix, "en")}`
    );
  }

  function cardsLabel(state, cards, context = {}) {
    return bi(
      cards.map((card) => publicCardLabel(card, { ...context, position: indexByUid(state, card.uid) }, "zh")).join(" + "),
      cards.map((card) => publicCardLabel(card, { ...context, position: indexByUid(state, card.uid) }, "en")).join(" + ")
    );
  }

  function publicStepCardLabel(state, card, locale = "zh") {
    return publicCardLabel(card, { position: card ? indexByUid(state, card.uid) : null }, locale);
  }

  function hasAspect(card, aspect) {
    return aspects(card).includes(aspect);
  }

  function log(state, message) {
    const normalized = message && typeof message === "object" ? message : bi(String(message), String(message));
    state.log.unshift({ turn: state.turn, message: normalized });
    state.log = state.log.slice(0, 160);
  }

  function pushUndo(state) {
    if (!isRecoverableState(state)) return false;
    const snapshot = clone({ ...state, undo: [] });
    state.undo.unshift(snapshot);
    state.undo = state.undo.slice(0, 40);
    return true;
  }

  function undo(state) {
    const remaining = Array.isArray(state?.undo) ? state.undo.slice() : [];
    while (remaining.length) {
      const previous = remaining.shift();
      if (!isRecoverableState(previous)) continue;
      previous.undo = remaining;
      return resume(previous) || state;
    }
    if (state && Array.isArray(state.undo)) state.undo = [];
    return state;
  }

  function god18ConsumeChoiceStep(sourceUids) {
    return {
      type: "god18ChooseConsumer",
      sourceUids: sourceUids.slice(),
      focusUids: sourceUids.slice(),
      prompt: bi("下一步：完成揭示后，选择其中一位神吞噬其所有相邻牌。", "Next: after unveiling, choose one of those gods to consume all adjacent cards."),
    };
  }

  function repairLegacyGod18ConsumePending(state) {
    if (state.pending?.kind !== "god18Consume" || !Array.isArray(state.resolution?.queue)) return false;
    const sourceUids = unique(state.pending.options?.map((option) => option.payload?.sourceUid).filter(Boolean) || []);
    const queuedRevealUids = state.resolution.queue.filter((step) => step.type === "reveal").map((step) => step.uid);
    if (sourceUids.length < 2 || !sourceUids.every((uid) => queuedRevealUids.includes(uid))) return false;
    state.pending = null;
    state.resolution.queue.push(god18ConsumeChoiceStep(sourceUids));
    return true;
  }

  function refreshDerivedPending(state) {
    if (!Object.prototype.hasOwnProperty.call(state, "_actChain")) state._actChain = null;
    if (!Object.prototype.hasOwnProperty.call(state, "resolution")) state.resolution = null;
    if (state.pending && state.pending.kind !== "submerge" && !state._actChain && state.deck[0]) {
      state._actChain = { actorUid: state.deck[0].uid, used: [topActionKey(state)] };
    }
    repairLegacyGod18ConsumePending(state);
    pruneUnexecutableResolutionSteps(state);
    state._deferOutcome = (!!state.pending || !!state.resolution) && state.pending?.kind !== "submerge";
    if (state.pending?.kind === "submerge") enterSubmerge(state);
    return state;
  }

  function isRecoverableState(candidate) {
    try {
      validateStateShape(candidate, false);
    } catch {
      return false;
    }
    return candidate.deck.length > 0
      && candidate.deck.some((card) => card.type === "worshiper");
  }

  function isAllowedTerminalState(candidate) {
    try {
      validateStateShape(candidate, false);
    } catch {
      return false;
    }
    if (candidate.result) return true;
    return candidate.pending?.kind === "step"
      && candidate.resolution?.queue?.[0]?.type === "outcome";
  }

  function recoverFromHistory(state) {
    const remaining = Array.isArray(state?.undo) ? state.undo.slice() : [];
    while (remaining.length) {
      const recovered = remaining.shift();
      if (!isRecoverableState(recovered)) continue;
      recovered.undo = remaining;
      return recovered;
    }
    return null;
  }

  function resume(state) {
    if (!state || typeof state !== "object") return null;
    let current = state;
    if (!isRecoverableState(current) && !isAllowedTerminalState(current)) {
      current = recoverFromHistory(current);
      if (!current) return null;
    }
    refreshDerivedPending(current);
    if (current.result || current.pending) return current;
    return advance(current);
  }

  function advance(state) {
    if (state.result || state.pending) return state;
    if (state.resolution) return stageResolution(state);
    if (!state.deck.length) return queueOutcome(state, "loss", bi("牌堆已空。", "The deck is empty."));
    const top = state.deck[0];
    state.phase = "act";
    if (top.type === "god" && top.veiled) {
      top.beganUnveiled = false;
      state._actChain = { actorUid: top.uid, used: [], beganUnveiled: false };
      beginResolution(state, bi(`揭示 ${publicCardLabel(top, { position: 0 }, "zh")}`, `Unveil ${publicCardLabel(top, { position: 0 }, "en")}`), top.uid);
      queueStep(state, {
        type: "reveal", uid: top.uid, focusUids: [top.uid],
        prompt: bi(`下一步：揭示顶部的遮蔽神。`, `Next: unveil the veiled god on top.`),
      });
      return stageResolution(state);
    }
    const actionKey = topActionKey(state);
    syncActChain(state, top.uid);
    top.beganUnveiled = state._actChain.beganUnveiled !== false;
    if (state._actChain.used.includes(actionKey)) return queueEnterSubmerge(state);
    beginResolution(state, publicText(top), top.uid);
    state._deferOutcome = true;
    const acted = runTopAct(state);
    if (acted) state._actChain.used.push(actionKey);
    if (state.pending) return state;
    if (!acted) {
      state.resolution = null;
      return queueEnterSubmerge(state);
    }
    return stageResolution(state);
  }

  function beginResolution(state, label, actorUid) {
    if (state.resolution) return state.resolution;
    state.resolution = { actorUid, label, queue: [], stepIndex: 0, triggeredEssences: {} };
    state._deferOutcome = true;
    return state.resolution;
  }

  function queueStep(state, step) {
    if (!state.resolution) beginResolution(state, bi("结算", "Resolution"), step.sourceUid || step.uid || state.deck[0]?.uid);
    state.resolution.queue.push(step);
  }

  const SPATIAL_ATTEMPT_TYPES = new Set([
    "consumeBelowCount",
    "consumeNearestCount",
    "consumeNearestUnveiled",
    "consumeUntilLunar",
  ]);

  function spatialAttemptTargetIndex(state, step) {
    if (!SPATIAL_ATTEMPT_TYPES.has(step?.type)) return undefined;
    const sourceIndex = indexByUid(state, step.sourceUid);
    if (sourceIndex < 0) return null;
    if (step.type === "consumeNearestCount") return nearestIndices(state, sourceIndex, 1)[0] ?? null;
    if (step.type === "consumeNearestUnveiled") {
      return neighborIndices(state, sourceIndex).find((index) => state.deck[index].type === "god" && !state.deck[index].veiled) ?? null;
    }
    return sourceIndex < state.deck.length - 1 ? sourceIndex + 1 : null;
  }

  function pruneUnexecutableResolutionSteps(state) {
    if (!Array.isArray(state.resolution?.queue)) return false;
    let pruned = false;
    while (state.resolution.queue.length) {
      const step = state.resolution.queue[0];
      const missingRequirement = step.requiresUid && !byUid(state, step.requiresUid);
      const spatialTarget = spatialAttemptTargetIndex(state, step);
      if (!missingRequirement && spatialTarget !== null) break;
      state.resolution.queue.shift();
      pruned = true;
    }
    if (pruned && state.pending?.kind === "step") state.pending = null;
    return pruned;
  }

  function queueGod21RevealEssence(state, card) {
    if (card?.type !== "god" || card.id !== 21 || !state.resolution) return;
    state.resolution.queue.unshift(
      { type: "curseNearest", sourceUid: card.uid, focusUids: [card.uid], prompt: bi("下一步：神祇 #21 诅咒最近的皈依者。", "Next: God #21 curses the nearest worshiper.") },
      { type: "veil", uid: card.uid, focusUids: [card.uid], prompt: bi("下一步：神祇 #21 重新遮蔽。", "Next: veil God #21 again.") },
      { type: "move", uid: card.uid, to: randomMiddleIndex(state), focusUids: [card.uid], prompt: bi("下一步：将神祇 #21 移到牌堆中部附近。", "Next: move God #21 near the middle of the deck.") }
    );
  }

  function claimResolutionTrigger(state, key) {
    if (!state.resolution) return true;
    if (!state.resolution.triggeredEssences || typeof state.resolution.triggeredEssences !== "object") {
      state.resolution.triggeredEssences = {};
    }
    if (state.resolution.triggeredEssences[key]) return false;
    state.resolution.triggeredEssences[key] = true;
    return true;
  }

  function stageResolution(state) {
    if (!state.resolution) return advance(state);
    pruneUnexecutableResolutionSteps(state);
    const step = state.resolution.queue[0];
    if (!step) {
      state.resolution = null;
      state._deferOutcome = false;
      return finishResolution(state);
    }
    state.pending = {
      kind: "step",
      prompt: step.prompt || bi("下一步", "Next step"),
      buttonLabel: bi("下一步", "Next"),
      focusUids: step.focusUids || [step.sourceUid, step.targetUid, step.uid].filter(Boolean),
      sourceUid: step.sourceUid || null,
      targetUid: step.targetUid || null,
      stepType: step.type,
    };
    saveState(state);
    return state;
  }

  function finishResolution(state) {
    if (!state.deck.length) return queueOutcome(state, "loss", bi("牌堆已空。", "The deck is empty."));
    if (!state.deck.some((card) => card.type === "worshiper")) return queueOutcome(state, "loss", bi("最后的皈依者被吞噬。", "The final worshiper was consumed."));
    const gods = state.deck.filter((card) => card.type === "god");
    if ((gods.length === 1 || (state.set === "pretender" && gods.length === 0)) && state.deck.some((card) => card.type === "worshiper")) {
      return queueOutcome(state, "win", gods.length === 1
        ? bi("只剩下一位神，且仍有皈依者存活。你赢了。", "Only one god remains and at least one worshiper survives. You win.")
        : bi("自神僭称者特例：零神结局也算胜利。", "Autotheistic Pretender exception: ending with zero gods also counts as a win."));
    }
    return advance(state);
  }

  function queueOutcome(state, type, message) {
    if (state.result) return state;
    beginResolution(state, bi("胜负判定", "Outcome"), state.deck[0]?.uid);
    queueStep(state, { type: "outcome", outcomeType: type, message, prompt: bi(`下一步：确认${type === "win" ? "胜利" : "失败"}。`, `Next: confirm ${type === "win" ? "victory" : "defeat"}.`) });
    return stageResolution(state);
  }

  function queueEnterSubmerge(state) {
    beginResolution(state, bi("进入下潜", "Enter submerge"), state.deck[0]?.uid);
    queueStep(state, { type: "enterSubmerge", focusUids: state.deck[0] ? [state.deck[0].uid] : [], prompt: bi("下一步：牌效结算结束，进入下潜。", "Next: the card effect is complete; enter submerge.") });
    return stageResolution(state);
  }

  function syncActChain(state, actorUid) {
    if (!state._actChain || state._actChain.actorUid !== actorUid) {
      state._actChain = { actorUid, used: [] };
      state._pretenderProxyUid = null;
    }
  }

  function topActionKey(state) {
    const top = state.deck[0];
    if (!top) return "none";
    if (top.type === "god") return `god:${top.id}:${top.transformed ? "transformed" : "normal"}`;
    if (top.kind === "pretender") return `worshiper:pretender:${state.deck[1]?.uid || "none"}`;
    if (["mizaru", "kikazaru", "iwazaru"].includes(top.kind)) return `worshiper:${top.kind}:${top.hp <= 1 ? "final" : "normal"}`;
    if (top.kind === "poet") return `worshiper:poet:${top.hp >= 3 ? "high" : top.hp}`;
    return `worshiper:${top.kind}:${top.hp}`;
  }

  function enterSubmerge(state) {
    state.phase = "submerge";
    state._pretenderProxyUid = null;
    const opts = submergeOptions(state);
    if (!opts.length) {
      return queueOutcome(state, "loss", bi("没有合法的下潜数字。", "There is no legal submerge number."));
    }
    state.pending = {
      kind: "submerge",
      prompt: bi("选择下潜张数，并决定原顶牌在移动牌组中的位置。", "Choose how many cards to submerge, then choose the original top card's position within that group."),
      options: opts.flatMap((count) => {
        const max = Math.min(count, state.deck.length);
        return Array.from({ length: max }, (_, pos) => ({
          label: bi(`下潜 ${count} 张，顶牌放第 ${pos + 1} 位`, `Submerge ${count}; place the top card in position ${pos + 1}`),
          payload: { count, topPos: pos },
        }));
      }),
    };
  }

  function submergeOptions(state) {
    const opts = new Set();
    numbers(state.deck[0]).forEach((n) => opts.add(n));
    if (state.deck[1]) numbers(state.deck[1]).slice(0, 1).forEach((n) => opts.add(n));
    return Array.from(opts).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  }

  function choose(state, optionIndex) {
    if (!state.pending) return state;
    const option = state.pending.options[optionIndex];
    if (!option) return state;
    pushUndo(state);
    const pending = state.pending;
    state.pending = null;
    if (pending.kind === "step") return state;
    if (pending.kind === "submerge") queueSubmerge(state, option.payload);
    else resolveChoice(state, pending.kind, option.payload);
    if (!state.pending && !state.result) stageResolution(state);
    saveState(state);
    return state;
  }

  function next(state) {
    if (state.pending?.kind !== "step" || !state.resolution?.queue.length || state.result) return state;
    pushUndo(state);
    state.pending = null;
    const step = state.resolution.queue.shift();
    state.resolution.stepIndex += 1;
    executeStep(state, step);
    if (!state.pending && !state.result) stageResolution(state);
    saveState(state);
    return state;
  }

  function executeStep(state, step) {
    if (step.requiresUid && !byUid(state, step.requiresUid)) return;
    if (step.type === "reveal") {
      const card = byUid(state, step.uid);
      if (card?.type === "god") {
        const wasVeiled = card.veiled;
        card.veiled = false;
        log(state, bi(`揭示 ${cardLabel(card, "zh")}。`, `Unveiled ${cardLabel(card, "en")}.`));
        if (wasVeiled) queueGod21RevealEssence(state, card);
      }
    }
    if (step.type === "pretenderReveal") {
      const card = byUid(state, step.uid);
      if (card?.type === "god") {
        const wasVeiled = card.veiled;
        card.veiled = false;
        log(state, bi("自神僭称者揭示相邻神。", "The Autotheistic Pretender unveiled the adjacent god."));
        if (wasVeiled) queueGod21RevealEssence(state, card);
        if (wasVeiled && state._actChain?.actorUid === step.actorUid) {
          state._actChain.pretenderJustRevealedUid = card.uid;
        }
      }
      if (state._actChain?.actorUid === step.actorUid) state._actChain.used = [];
    }
    if (step.type === "veil") {
      const card = byUid(state, step.uid);
      if (card?.type === "god") card.veiled = true;
    }
    if (step.type === "transform") {
      const card = byUid(state, step.uid);
      if (card?.type === "god") card.transformed = step.value == null ? !card.transformed : !!step.value;
    }
    if (step.type === "move") moveUidTo(state, step.uid, Math.max(0, Math.min(step.to, state.deck.length - 1)));
    if (step.type === "moveBottom") moveUidToBottom(state, step.uid);
    if (step.type === "moveTop") moveUidTo(state, step.uid, 0);
    if (step.type === "swap") swapUids(state, step.a, step.b);
    if (step.type === "bless") {
      const card = byUid(state, step.uid);
      if (card) blessWorshiper(state, null, card, { sourceUid: step.sourceUid });
    }
    if (step.type === "curse") {
      const card = byUid(state, step.uid);
      if (card) curseWorshiperCard(state, card, { sourceUid: step.sourceUid });
    }
    if (step.type === "curseNearest") {
      const index = indexByUid(state, step.sourceUid);
      if (index >= 0) curseNearestWorshiper(state, index, step.sourceUid);
    }
    if (step.type === "blessNearest") {
      const index = indexByUid(state, step.sourceUid);
      if (index >= 0) blessNearestWorshiper(state, index, step.sourceUid);
    }
    if (step.type === "consume") {
      if (step.sourceUid && !byUid(state, step.sourceUid)) {
        log(state, bi("吞噬者已不在牌堆中，本步骤跳过。", "The consuming card is no longer in the deck; this step was skipped."));
        return;
      }
      const beforeLength = state.resolution.queue.length;
      const result = consumeUid(state, step.targetUid, { sourceUid: step.sourceUid });
      const injected = Math.max(0, state.resolution.queue.length - beforeLength);
      if (result.consumed && step.afterSuccess?.length) state.resolution.queue.splice(injected, 0, ...step.afterSuccess);
      cancelQueuedStepsForConsumedCard(state, result.consumedUid);
    }
    if (step.type === "voidConsume") {
      const result = consumeUid(state, step.targetUid, { byVoid: true });
      cancelQueuedStepsForConsumedCard(state, result.consumedUid);
    }
    if (step.type === "consumeNearestCount") {
      const targetIndex = spatialAttemptTargetIndex(state, step);
      const beforeLength = state.resolution.queue.length;
      const result = targetIndex != null ? consumeAt(state, targetIndex, { sourceUid: step.sourceUid }) : { consumed: false };
      if (targetIndex != null && step.remaining > 1 && byUid(state, step.sourceUid)) {
        const injected = Math.max(0, state.resolution.queue.length - beforeLength);
        state.resolution.queue.splice(injected, 0, { ...step, remaining: step.remaining - 1 });
      }
      cancelQueuedStepsForConsumedCard(state, result.consumedUid);
    }
    if (step.type === "consumeBelowCount") {
      const targetIndex = spatialAttemptTargetIndex(state, step);
      const target = targetIndex != null ? state.deck[targetIndex] : null;
      const beforeLength = state.resolution.queue.length;
      const result = target ? consumeUid(state, target.uid, { sourceUid: step.sourceUid }) : { consumed: false };
      if (target && step.remaining > 1 && byUid(state, step.sourceUid)) {
        const injected = Math.max(0, state.resolution.queue.length - beforeLength);
        state.resolution.queue.splice(injected, 0, { ...step, remaining: step.remaining - 1 });
      }
      cancelQueuedStepsForConsumedCard(state, result.consumedUid);
    }
    if (step.type === "consumeUntilLunar") {
      const targetIndex = spatialAttemptTargetIndex(state, step);
      const target = targetIndex != null ? state.deck[targetIndex] : null;
      let lunar = step.lunar;
      const beforeLength = state.resolution.queue.length;
      let result = { consumed: false };
      if (target) {
        const wasLunar = target.type === "god" && hasAspect(target, "moon");
        result = consumeUid(state, target.uid, { sourceUid: step.sourceUid });
        if (result.consumed && wasLunar) lunar += 1;
      }
      if (target && lunar < 2 && byUid(state, step.sourceUid)) {
        const injected = Math.max(0, state.resolution.queue.length - beforeLength);
        state.resolution.queue.splice(injected, 0, { ...step, lunar });
      }
      cancelQueuedStepsForConsumedCard(state, result.consumedUid);
    }
    if (step.type === "consumeNearestUnveiled") {
      const targetIndex = spatialAttemptTargetIndex(state, step);
      const beforeLength = state.resolution.queue.length;
      const result = targetIndex != null ? consumeAt(state, targetIndex, { sourceUid: step.sourceUid }) : { consumed: false };
      if (targetIndex != null && byUid(state, step.sourceUid)) {
        const injected = Math.max(0, state.resolution.queue.length - beforeLength);
        state.resolution.queue.splice(injected, 0, { ...step });
      }
      cancelQueuedStepsForConsumedCard(state, result.consumedUid);
    }
    if (step.type === "consumeRelative") {
      const sourceIndex = indexByUid(state, step.sourceUid);
      const targetIndex = step.side === "above" ? sourceIndex - 1 : sourceIndex + 1;
      const result = sourceIndex >= 0 && targetIndex >= 0 && targetIndex < state.deck.length
        ? consumeAt(state, targetIndex, { sourceUid: step.sourceUid })
        : { consumed: false };
      cancelQueuedStepsForConsumedCard(state, result.consumedUid);
    }
    if (step.type === "consumeAdjacentCurrent") {
      const sourceIndex = indexByUid(state, step.sourceUid);
      if (sourceIndex >= 0) {
        const targets = neighborIndices(state, sourceIndex).filter((index) => !step.godsOnly || state.deck[index].type === "god").map((index) => state.deck[index].uid);
        const queued = targets.map((targetUid) => ({ type: "consume", sourceUid: step.sourceUid, targetUid, focusUids: [step.sourceUid, targetUid], prompt: bi("下一步：吞噬一张相邻牌。", "Next: consume an adjacent card.") }));
        state.resolution.queue.unshift(...queued);
      }
    }
    if (step.type === "god20Choose") {
      const sourceIndex = indexByUid(state, step.sourceUid);
      const targets = sourceIndex >= 0 ? neighborIndices(state, sourceIndex).map((index) => state.deck[index]) : [];
      state.pending = {
        kind: "god20Consume",
        prompt: bi("神祇 #20：选择一张相邻牌吞噬。", "God #20: Choose an adjacent card to consume."),
        options: targets.map((card) => ({ label: optionLabel(state, card, bi("吞噬 ", "Consume ")), payload: { targetUid: card.uid } })),
      };
    }
    if (step.type === "god25Choose") {
      const bottom = state.deck.slice(Math.max(0, state.deck.length - 5));
      const choices = combinations(bottom, 3, 3);
      if (choices.length) {
        state.pending = {
          kind: "god25Void",
          prompt: bi("神祇 #25：选择底部五张牌中的三张由虚空吞噬。", "God #25: Choose three of the bottom five cards to be consumed by the void."),
          options: choices.map((cards) => ({ label: cardsLabel(state, cards), payload: { uids: cards.map((card) => card.uid) } })),
        };
      } else {
        log(state, bi("底部五张牌中不足三张，神祇 #25 的虚空吞噬无法执行。", "Fewer than three cards remain among the bottom five, so God #25's void consumption cannot be carried out."));
      }
    }
    if (step.type === "god10MoveWorshiper") {
      const worshipers = state.deck.filter((card) => isWorshiperForAct(state, card));
      if (worshipers.length === 1) {
        queueStep(state, {
          type: "moveTop",
          uid: worshipers[0].uid,
          requiresUid: step.sourceUid,
          focusUids: [worshipers[0].uid],
          prompt: bi("下一步：将皈依者移至顶部。", "Next: move the worshiper to the top."),
        });
      } else if (worshipers.length > 1) {
        state.pending = {
          kind: "god10Worshiper",
          prompt: bi("神祇 #10：选择一名皈依者移到顶部。", "God #10: Choose a worshiper to move to the top."),
          options: worshipers.map((card) => ({
            label: optionLabel(state, card, bi("移动 ", "Move "), bi(" 到顶部", " to the top")),
            payload: { uid: card.uid, sourceUid: step.sourceUid },
          })),
        };
      }
    }
    if (step.type === "god18ChooseConsumer") openGod18ConsumeChoice(state, step.sourceUids || []);
    if (step.type === "god28Choose" && byUid(state, step.sourceUid)) {
      state.pending = {
        kind: "god28Move",
        prompt: bi("神祇 #28：将任意一张牌移至顶部或底部。", "God #28: Move any card to the top or bottom."),
        options: state.deck.flatMap((card) => [
          { label: optionLabel(state, card, bi("", ""), bi(" 到顶部", " to the top")), payload: { uid: card.uid, to: "top" } },
          { label: optionLabel(state, card, bi("", ""), bi(" 到底部", " to the bottom")), payload: { uid: card.uid, to: "bottom" } },
        ]),
      };
    }
    if (step.type === "announce" && step.message) log(state, step.message);
    if (step.type === "enterSubmerge") {
      state.resolution = null;
      state._deferOutcome = false;
      enterSubmerge(state);
    }
    if (step.type === "submergeReorder") applySubmergeReorder(state, step);
    if (step.type === "turn") {
      state.turn += 1;
      log(state, bi(`下潜 ${step.count} 张。`, `Submerged ${step.count} cards.`));
    }
    if (step.type === "outcome") {
      state.result = { type: step.outcomeType, message: step.message };
      log(state, step.message);
      state.resolution = null;
    }
  }

  function cancelQueuedStepsForConsumedCard(state, consumedUid) {
    if (!consumedUid || !state.resolution?.queue?.length) return;
    const consumptionSteps = new Set([
      "consume",
      "consumeAdjacentCurrent",
      "consumeBelowCount",
      "consumeNearestCount",
      "consumeNearestUnveiled",
      "consumeRelative",
      "consumeUntilLunar",
    ]);
    state.resolution.queue = state.resolution.queue.filter((queued) => {
      if (queued.requiresUid === consumedUid) return false;
      return queued.sourceUid !== consumedUid || !consumptionSteps.has(queued.type);
    });
  }

  function queueSubmerge(state, payload) {
    state.resolution = null;
    beginResolution(state, bi("下潜结算", "Submerge resolution"), state.deck[0]?.uid);
    const { count, topPos } = payload;
    if (count > state.deck.length) {
      state.deck.slice().forEach((card) => queueStep(state, { type: "voidConsume", targetUid: card.uid, focusUids: [card.uid], prompt: bi(`下一步：${publicCardLabel(card, {}, "zh")} 被虚空吞噬。`, `Next: ${publicCardLabel(card, {}, "en")} is consumed by the void.`) }));
      queueStep(state, { type: "outcome", outcomeType: "loss", message: bi("下潜张数超过剩余牌数，所有剩余牌被虚空吞噬。", "The submerge count exceeded the remaining deck; all remaining cards were consumed by the void."), prompt: bi("下一步：确认失败。", "Next: confirm defeat.") });
      return;
    }
    queueStep(state, { type: "submergeReorder", count, topPos, focusUids: state.deck.slice(0, count).map((card) => card.uid), prompt: bi(`下一步：下潜 ${count} 张，并将原顶牌放在第 ${topPos + 1} 位。`, `Next: submerge ${count} cards and place the original top card in position ${topPos + 1}.`) });
  }

  function applySubmergeReorder(state, payload) {
    const { count, topPos } = payload;
    state._actChain = null;
    const moving = state.deck.splice(0, count);
    const originalTop = moving.shift();
    moving.splice(Math.min(topPos, moving.length), 0, originalTop);
    moving.forEach((card) => {
      if (card.type === "worshiper") {
        if (card.kind === "haruspex" && originalTop.uid === card.uid && count >= 3 && card.hp <= 3) {
          queueStep(state, { type: "bless", uid: card.uid, focusUids: [card.uid], prompt: bi("下一步：经文占卜师因下潜三张或更多而受到祝福。", "Next: the Haruspex is blessed for submerging three or more cards.") });
        } else {
          queueStep(state, { type: "curse", uid: card.uid, focusUids: [card.uid], prompt: bi(`下一步：${cardLabel(card, "zh")} 因下潜受到诅咒。`, `Next: ${cardLabel(card, "en")} is cursed for submerging.`) });
        }
      }
    });
    state.deck.push(...moving);
    queueStep(state, { type: "turn", count, prompt: bi("下一步：完成下潜并进入下一回合。", "Next: finish submerging and begin the next turn.") });
  }

  function runTopAct(state, copiedEffect = null) {
    const card = state.deck[0];
    if (!card) return false;
    if (!copiedEffect && card.type === "worshiper") return runWorshiperAct(state, card);
    if (!copiedEffect && card.veiled) return false;
    const id = copiedEffect ? copiedEffect.id : card.id;
    const transformed = copiedEffect ? copiedEffect.transformed : card.transformed;
    const beganUnveiled = copiedEffect ? copiedEffect.beganUnveiled : card.beganUnveiled;
    if (id === 1 || id === 2) return act1(state);
    if (id === 3) return transformed ? (beganUnveiled ? act3t(state) : false) : act3(state);
    if (id === 4) return act4(state);
    if (id === 5) return transformed ? act5t(state) : act5(state);
    if (id === 6) return transformed ? (beganUnveiled ? act6t(state) : false) : act6(state);
    if (id === 8) return act8(state);
    if (id === 10) return act10(state);
    if (id === 11) return transformed ? act11t(state) : act11(state);
    if (id === 12) return transformed ? (beganUnveiled ? act12t(state) : false) : false;
    if (id === 13) return transformed ? act13t(state) : false;
    if (id === 14) return act14(state);
    if (id === 15) return beganUnveiled ? (transformed ? act15t(state) : act15(state)) : false;
    if (id === 17) return transformed ? act17t(state) : act17(state);
    if (id === 18) return act18(state);
    if (id === 19) return beganUnveiled ? act19(state) : false;
    if (id === 20) return beganUnveiled ? act20(state) : false;
    if (id === 23) return transformed ? (beganUnveiled ? act23t(state) : false) : act23(state);
    if (id === 24) return act24(state);
    if (id === 25) return act25(state);
    if (id === 26) return act26(state);
    if (id === 27) return act27(state);
    if (id === 28) return act28(state);
    if (id === 29) return act29(state);
    return false;
  }

  function neighborIndices(state, index) {
    return [index - 1, index + 1].filter((i) => i >= 0 && i < state.deck.length);
  }

  function nextToGodWith(state, index, aspect) {
    return neighborIndices(state, index).find((i) => state.deck[i].type === "god" && hasAspect(state.deck[i], aspect));
  }

  function act1(state) {
    const target = nextToGodWith(state, 0, "sun");
    if (target == null) return false;
    const options = [
      { label: optionLabel(state, state.deck[target], bi("吞噬 ", "Consume ")), payload: { mode: "consume", targetUid: state.deck[target].uid } },
    ];
    if (state.deck.length >= 3) {
      options.push({ label: bi("向下越过两张，然后吞噬上方牌", "Move down past two cards, then consume the card above"), payload: { mode: "move", side: "above" } });
    }
    if (state.deck.length >= 4) {
      options.push({ label: bi("向下越过两张，然后吞噬下方牌", "Move down past two cards, then consume the card below"), payload: { mode: "move", side: "below" } });
    }
    state.pending = {
      kind: "god1",
      prompt: bi("神祇 #1/#2：选择吞噬相邻太阳神，或向下移动两张后吞噬相邻牌。", "God #1/#2: Consume the adjacent solar god, or move down past two cards and consume an adjacent card."),
      options,
    };
    return true;
  }

  function act3(state) {
    const veiled = neighborIndices(state, 0).find((i) => state.deck[i].type === "god" && state.deck[i].veiled);
    if (veiled == null) return false;
    const card = state.deck[0];
    const target = state.deck[veiled];
    queueStep(state, { type: "moveBottom", uid: target.uid, focusUids: [card.uid, target.uid], prompt: bi("下一步：神祇 #3 将相邻遮蔽神移至底部。", "Next: God #3 moves the adjacent veiled god to the bottom.") });
    queueStep(state, { type: "transform", uid: card.uid, value: true, focusUids: [card.uid], prompt: bi("下一步：神祇 #3 转化。", "Next: transform God #3.") });
    queueStep(state, { type: "moveBottom", uid: card.uid, focusUids: [card.uid], prompt: bi("下一步：将神祇 #3 移至底部。", "Next: move God #3 to the bottom.") });
    return true;
  }

  function act3t(state) {
    if (!state.deck[0].beganUnveiled) return false;
    const card = state.deck[0];
    queueStep(state, { type: "moveBottom", uid: card.uid, focusUids: [card.uid], prompt: bi("下一步：将神祇 #3 移至底部。", "Next: move God #3 to the bottom.") });
    queueStep(state, { type: "consumeNearestCount", sourceUid: card.uid, remaining: 3, focusUids: [card.uid], prompt: bi("下一步：神祇 #3 吞噬离自己最近的牌。", "Next: God #3 consumes the nearest card.") });
    return true;
  }

  function act4(state) {
    const sourceUid = state.deck[0].uid;
    const worshiper = neighborIndices(state, 0).find((i) => isWorshiperForAct(state, state.deck[i]));
    if (worshiper == null) return false;
    const worshiperUid = state.deck[worshiper].uid;
    queueStep(state, { type: "moveBottom", uid: worshiperUid, focusUids: [sourceUid, worshiperUid], prompt: bi("下一步：神祇 #4 将相邻皈依者移至底部。", "Next: God #4 moves the adjacent worshiper to the bottom.") });
    queueStep(state, { type: "consumeNearestCount", sourceUid, remaining: 4, focusUids: [sourceUid], prompt: bi("下一步：神祇 #4 尝试吞噬离自己最近的牌。", "Next: God #4 attempts to consume the nearest card.") });
    return true;
  }

  function act5(state) {
    const targets = state.deck.slice(1, 4).filter((c) => c.type === "god");
    state.pending = {
      kind: "god5",
      prompt: bi("神祇 #5 可以吞噬前四张牌中的任意神。", "God #5 may consume any god among the top four cards."),
      options: [{ label: bi("不发动", "Do not use"), payload: { skip: true } }].concat(targets.map((c) => ({ label: optionLabel(state, c, bi("吞噬 ", "Consume ")), payload: { targetUid: c.uid } }))),
    };
    return true;
  }

  function act5t(state) {
    const unveiled = state.deck.filter((c) => c.type === "god" && !c.veiled);
    if (unveiled.length && unveiled.every((c) => hasAspect(c, "sun"))) {
      state.deck.slice().forEach((c) => {
        if (c.type === "god" && c.uid !== state.deck[0].uid) queueStep(state, { type: "voidConsume", targetUid: c.uid, focusUids: [c.uid], prompt: bi(`下一步：${publicStepCardLabel(state, c, "zh")} 被虚空吞噬。`, `Next: ${publicStepCardLabel(state, c, "en")} is consumed by the void.`) });
      });
      return true;
    }
    queueStep(state, { type: "curseNearest", sourceUid: state.deck[0].uid, focusUids: [state.deck[0].uid], prompt: bi("下一步：神祇 #5 诅咒最近的皈依者。", "Next: God #5 curses the nearest worshiper.") });
    const targets = state.deck.filter((c, i) => i > 0 && c.type === "god" && hasAspect(c, "sun"));
    if (targets.length) {
      state.pending = {
        kind: "god5t",
        prompt: bi("神祇 #5（已转化）：选择一位太阳神吞噬。", "God #5 (transformed): Choose a solar god to consume."),
        options: targets.map((c) => ({ label: optionLabel(state, c, bi("吞噬 ", "Consume ")), payload: { targetUid: c.uid } })),
      };
    }
    return true;
  }

  function act6(state) {
    const target = nearestWorshiperIndex(state, 0);
    if (target == null) return false;
    state.pending = {
      kind: "god6",
      prompt: bi("神祇 #6 可以祝福最近的皈依者，并转化后移至底部。", "God #6 may bless the nearest worshiper, then transform and move to the bottom."),
      options: [
        { label: bi("不发动", "Do not use"), payload: { skip: true } },
        { label: optionLabel(state, state.deck[target], bi("祝福 ", "Bless ")), payload: { targetUid: state.deck[target].uid } },
      ],
    };
    return true;
  }

  function act6t(state) {
    const sourceUid = state.deck[0].uid;
    queueStep(state, { type: "consumeUntilLunar", sourceUid, lunar: 0, focusUids: [sourceUid], prompt: bi("下一步：神祇 #6 吞噬最近的牌，直到吞噬两位月亮神。", "Next: God #6 consumes the nearest card until it has consumed two lunar gods.") });
    return true;
  }

  function act8(state) {
    if (nextToGodWith(state, 0, "moon") == null) return false;
    const targets = state.deck.slice(1, 6).filter((c) => c.type === "god" && !c.veiled);
    if (!targets.length) return false;
    state.pending = {
      kind: "god8",
      prompt: bi("神祇 #8：遮蔽前六张牌中的一位已揭示神，然后由相邻神吞噬它。", "God #8: Veil an unveiled god among the top six cards, then have an adjacent god consume it."),
      options: targets.map((c) => ({ label: optionLabel(state, c, bi("遮蔽并尝试吞噬 ", "Veil and attempt to consume ")), payload: { targetUid: c.uid } })),
    };
    return true;
  }

  function act10(state) {
    if (nextToGodWith(state, 0, "moon") == null) return false;
    const gods = state.deck.slice(0, 4).filter((c) => c.type === "god");
    state.pending = {
      kind: "god10",
      prompt: bi("神祇 #10：选择前四张牌中的一位神，使其吞噬所有相邻牌。", "God #10: Choose a god among the top four cards to consume every adjacent card."),
      options: gods.map((c) => ({ label: optionLabel(state, c, bi("", ""), bi(" 吞噬相邻牌", " consumes adjacent cards")), payload: { sourceUid: c.uid } })),
    };
    return true;
  }

  function act11(state) {
    if (nextToGodWith(state, 0, "sun") == null) return false;
    const cards = state.deck.slice(1, 4);
    const pairs = pairOptions(cards);
    if (!pairs.length) return false;
    state.pending = {
      kind: "god11",
      prompt: bi("神祇 #11：从前四张牌中选择两张要吞噬的牌。", "God #11: Choose two cards among the top four to consume."),
      options: pairs.map((pair) => ({ label: cardsLabel(state, pair), payload: { uids: pair.map((c) => c.uid) } })),
    };
    return true;
  }

  function act11t(state) {
    if (nextToGodWith(state, 0, "moon") == null) return false;
    state.pending = {
      kind: "god11t",
      prompt: bi("神祇 #11（已转化）：选择向下移动几张，再吞噬相邻牌。", "God #11 (transformed): Choose how many cards to move down, then consume adjacent cards."),
      options: Array.from({ length: state.deck.length }, (_, i) => ({ label: bi(`向下移动 ${i} 张`, `Move down ${i} cards`), payload: { down: i } })),
    };
    return true;
  }

  function act12t(state) {
    const cards = state.deck.slice(1, 4);
    const pairs = pairOptions(cards);
    if (!pairs.length) return false;
    state.pending = {
      kind: "god12t",
      prompt: bi("神祇 #12（已转化）：从前四张牌中选择两张要吞噬的牌。", "God #12 (transformed): Choose two cards among the top four to consume."),
      options: pairs.map((pair) => ({ label: cardsLabel(state, pair), payload: { uids: pair.map((c) => c.uid) } })),
    };
    return true;
  }

  function act13t(state) {
    if (nextToGodWith(state, 0, "skull") == null) return false;
    const sourceUid = state.deck[0].uid;
    state.deck.slice().forEach((c) => {
      if (c.type === "god" && c.uid !== sourceUid && hasAspect(c, "skull")) queueStep(state, { type: "consume", sourceUid, targetUid: c.uid, focusUids: [sourceUid, c.uid], prompt: bi(`下一步：神祇 #13 吞噬${cardLabel(c, "zh")}。`, `Next: God #13 consumes ${cardLabel(c, "en")}.`) });
    });
    return true;
  }

  function act14(state) {
    if (nextToGodWith(state, 0, "sun") == null) return false;
    const bottom = state.deck.slice(Math.max(0, state.deck.length - 3));
    state.pending = {
      kind: "god14",
      prompt: bi("神祇 #14：将底部三张牌中的一张移到顶部。", "God #14: Move one of the bottom three cards to the top."),
      options: bottom.map((c) => ({ label: optionLabel(state, c, bi("移动 ", "Move "), bi(" 到顶部", " to the top")), payload: { uid: c.uid } })),
    };
    return true;
  }

  function act15(state) {
    const targets = state.deck.slice(1, 6);
    state.pending = {
      kind: "god15",
      prompt: bi("神祇 #15：吞噬前六张牌中的任意一张。", "God #15: Consume any card among the top six."),
      options: targets.map((c) => ({ label: optionLabel(state, c, bi("吞噬 ", "Consume ")), payload: { targetUid: c.uid } })),
    };
    return true;
  }

  function act15t(state) {
    const gods = state.deck.slice(Math.max(0, state.deck.length - 6)).filter((c) => c.type === "god");
    if (!gods.length) return false;
    state.pending = {
      kind: "god15t",
      prompt: bi("神祇 #15（已转化）：选择底部六张牌中的神吞噬相邻牌。", "God #15 (transformed): Choose a god among the bottom six cards to consume adjacent cards."),
      options: gods.map((c) => ({ label: optionLabel(state, c, bi("", ""), bi(" 吞噬相邻牌", " consumes adjacent cards")), payload: { sourceUid: c.uid } })),
    };
    return true;
  }

  function act17(state) {
    const nearest = nearestIndices(state, 0, 3);
    if (nearest.length === 3 && nearest.every((i) => state.deck[i].type === "god" && !state.deck[i].veiled)) {
      const uid = state.deck[0].uid;
      queueStep(state, { type: "transform", uid, value: true, focusUids: [uid], prompt: bi("下一步：神祇 #17 转化。", "Next: transform God #17.") });
      queueStep(state, { type: "moveBottom", uid, focusUids: [uid], prompt: bi("下一步：将神祇 #17 移至底部。", "Next: move God #17 to the bottom.") });
      return true;
    }
    return false;
  }

  function act17t(state) {
    const sourceUid = state.deck[0].uid;
    const idx = indexByUid(state, sourceUid);
    const target = neighborIndices(state, idx).find((i) => state.deck[i].type === "god" && !state.deck[i].veiled);
    if (target == null) return false;
    queueStep(state, { type: "consumeNearestUnveiled", sourceUid, focusUids: [sourceUid, state.deck[target].uid], prompt: bi("下一步：神祇 #17 吞噬最近的已揭示神。", "Next: God #17 consumes the nearest unveiled god.") });
    return true;
  }

  function act18(state) {
    const pairs = [];
    for (let i = 0; i < state.deck.length - 1; i++) {
      if (state.deck[i].type === "god" && state.deck[i].veiled && state.deck[i + 1].type === "god" && state.deck[i + 1].veiled) {
        pairs.push([state.deck[i], state.deck[i + 1]]);
      }
    }
    if (!pairs.length) {
      queueStep(state, { type: "curseNearest", sourceUid: state.deck[0].uid, focusUids: [state.deck[0].uid], prompt: bi("下一步：神祇 #18 诅咒最近的皈依者。", "Next: God #18 curses the nearest worshiper.") });
      return true;
    }
    state.pending = {
      kind: "god18",
      prompt: bi("神祇 #18：选择一对相邻遮蔽神。查看两张后，再决定揭示一张或两张。", "God #18: Choose a pair of adjacent veiled gods. Peek at both, then unveil one or both."),
      options: pairs.map((pair) => {
        const a = indexByUid(state, pair[0].uid);
        const b = indexByUid(state, pair[1].uid);
        return { label: bi(`查看第 ${a + 1} / ${b + 1} 张相邻遮蔽神`, `Peek at adjacent veiled gods in positions ${a + 1} / ${b + 1}`), payload: { pairUids: pair.map((c) => c.uid) } };
      }),
    };
    return true;
  }

  function act19(state) {
    const attempts = [];
    state.deck.forEach((card, targetIndex) => {
      if (card.type !== "god") return;
      const neighbors = neighborIndices(state, targetIndex).map((i) => state.deck[i]);
      if (!neighbors.some((neighbor) => isWorshiperForAct(state, neighbor))) return;
      const source = neighbors.find((neighbor) => neighbor.type === "god");
      if (source) attempts.push({ targetUid: card.uid, sourceUid: source.uid });
    });
    const seen = new Set();
    attempts.forEach(({ targetUid, sourceUid }) => {
      if (seen.has(targetUid)) return;
      seen.add(targetUid);
      const target = byUid(state, targetUid);
      const source = byUid(state, sourceUid);
      queueStep(state, { type: "consume", sourceUid, targetUid, focusUids: [sourceUid, targetUid], prompt: bi(`下一步：${publicStepCardLabel(state, source, "zh")} 吞噬${publicStepCardLabel(state, target, "zh")}。`, `Next: ${publicStepCardLabel(state, source, "en")} consumes ${publicStepCardLabel(state, target, "en")}.`) });
    });
    return attempts.length > 0;
  }

  function act20(state) {
    const sourceUid = state.deck[0].uid;
    const worshipers = state.deck.filter((c) => c.uid !== sourceUid && isWorshiperForAct(state, c));
    if (!worshipers.length) return false;
    state.pending = {
      kind: "god20",
      prompt: bi("神祇 #20：移动到任意皈依者上方或下方，诅咒它，再吞噬一张相邻牌。", "God #20: Move above or below any worshiper, curse it, then consume one adjacent card."),
      options: worshipers.flatMap((w) => [
        { label: optionLabel(state, w, bi("移动到 ", "Move "), bi(" 上方", " above")), payload: { worshiperUid: w.uid, side: "above" } },
        { label: optionLabel(state, w, bi("移动到 ", "Move "), bi(" 下方", " below")), payload: { worshiperUid: w.uid, side: "below" } },
      ]),
    };
    return true;
  }

  function act23(state) {
    const sourceUid = state.deck[0].uid;
    const target = nextToGodWith(state, 0, "moon");
    if (target == null) return false;
    const targetUid = state.deck[target].uid;
    queueStep(state, { type: "consume", sourceUid, targetUid, focusUids: [sourceUid, targetUid], prompt: bi("下一步：神祇 #23 吞噬相邻月亮神。", "Next: God #23 consumes the adjacent lunar god.") });
    queueStep(state, { type: "transform", uid: sourceUid, value: true, focusUids: [sourceUid], prompt: bi("下一步：神祇 #23 转化。", "Next: transform God #23.") });
    queueStep(state, { type: "moveBottom", uid: sourceUid, focusUids: [sourceUid], prompt: bi("下一步：将神祇 #23 移至底部。", "Next: move God #23 to the bottom.") });
    return true;
  }

  function act23t(state) {
    const gods = state.deck.slice(0, 6).filter((c) => c.type === "god");
    state.pending = {
      kind: "god23t",
      prompt: bi("神祇 #23（已转化）：选择前六张牌中的神吞噬相邻牌。", "God #23 (transformed): Choose a god among the top six cards to consume adjacent cards."),
      options: gods.map((c) => ({ label: optionLabel(state, c, bi("", ""), bi(" 吞噬相邻牌", " consumes adjacent cards")), payload: { sourceUid: c.uid } })),
    };
    return true;
  }

  function act24(state) {
    const pair = state.deck.slice(1, 3);
    if (pair.length < 2 || !pair.every((card) => card.type === "god" && hasAspect(card, "sun"))) return false;
    const targets = state.deck.filter((c) => c.type === "god" && !c.veiled && c.uid !== state.deck[0].uid);
    state.pending = {
      kind: "god24",
      prompt: bi("神祇 #24：吞噬任意一位已揭示神。", "God #24: Consume any unveiled god."),
      options: targets.map((c) => ({ label: optionLabel(state, c, bi("吞噬 ", "Consume ")), payload: { targetUid: c.uid } })),
    };
    return true;
  }

  function act25(state) {
    const veiled = neighborIndices(state, 0).find((i) => state.deck[i].type === "god" && state.deck[i].veiled);
    if (veiled != null) {
      const sourceUid = state.deck[0].uid;
      const targetUid = state.deck[veiled].uid;
      queueStep(state, { type: "consume", sourceUid, targetUid, focusUids: [sourceUid, targetUid], prompt: bi("下一步：神祇 #25 吞噬相邻遮蔽神。", "Next: God #25 consumes the adjacent veiled god.") });
      queueStep(state, { type: "blessNearest", sourceUid, focusUids: [sourceUid], prompt: bi("下一步：神祇 #25 祝福最近的皈依者。", "Next: God #25 blesses the nearest worshiper.") });
      return true;
    }
    const sourceUid = state.deck[0].uid;
    const worshipers = state.deck.filter((c) => c.uid !== sourceUid && isWorshiperForAct(state, c));
    if (!worshipers.length) return false;
    state.pending = {
      kind: "god25",
      prompt: bi("神祇 #25：将一名皈依者移至此牌正下方，然后由虚空吞噬底部五张牌中的三张。", "God #25: Move a worshiper directly beneath this card, then have the void consume three of the bottom five cards."),
      options: worshipers.map((w) => ({ label: optionLabel(state, w, bi("移动 ", "Move ")), payload: { worshiperUid: w.uid } })),
    };
    return true;
  }

  function act26(state) {
    if (nextToGodWith(state, 0, "sun") == null) return false;
    const sourceUid = state.deck[0].uid;
    state.deck.slice().forEach((c) => {
      if (c.type === "god" && c.veiled) queueStep(state, { type: "consume", sourceUid, targetUid: c.uid, focusUids: [sourceUid, c.uid], prompt: bi(`下一步：神祇 #26 吞噬一位遮蔽神。`, `Next: God #26 consumes a veiled god.`) });
    });
    return true;
  }

  function act27(state) {
    const target = neighborIndices(state, 0).find((i) => state.deck[i].type === "god" && !hasAspect(state.deck[i], "sun"));
    if (target == null) return false;
    const sourceUid = state.deck[0].uid;
    const targetUid = state.deck[target].uid;
    queueStep(state, { type: "consume", sourceUid, targetUid, focusUids: [sourceUid, targetUid], prompt: bi("下一步：神祇 #27 吞噬相邻的无太阳属性神。", "Next: God #27 consumes the adjacent god without a solar aspect.") });
    return true;
  }

  function act28(state) {
    const target = nextToGodWith(state, 0, "moon");
    if (target == null) return false;
    state.pending = {
      kind: "god28",
      prompt: bi("神祇 #28：吞噬相邻月亮神，然后将任意一张牌移至顶部或底部。", "God #28: Consume the adjacent lunar god, then move any card to the top or bottom."),
      options: [{ label: optionLabel(state, state.deck[target], bi("吞噬 ", "Consume ")), payload: { targetUid: state.deck[target].uid, moveUid: null } }],
    };
    return true;
  }

  function act29(state) {
    const anySun = state.deck.some((c) => c.type === "god" && hasAspect(c, "sun"));
    if (!anySun) {
      const bottom = state.deck.slice(Math.max(0, state.deck.length - 5));
      const choices = combinations(bottom, 3, 5);
      if (!choices.length) return false;
      state.pending = {
        kind: "god29void",
        prompt: bi("神祇 #29：从底部五张牌中选择三、四或五张由虚空吞噬。", "God #29: Choose three, four, or five of the bottom five cards to be consumed by the void."),
        options: choices.map((cards) => ({ label: cardsLabel(state, cards), payload: { uids: cards.map((c) => c.uid) } })),
      };
      return true;
    }
    const targets = state.deck.slice(1, 3);
    state.pending = {
      kind: "god29",
      prompt: bi("神祇 #29：吞噬前三张牌中的一张。", "God #29: Consume one of the top three cards."),
      options: targets.map((c) => ({ label: optionLabel(state, c, bi("吞噬 ", "Consume ")), payload: { targetUid: c.uid } })),
    };
    return true;
  }

  function runWorshiperAct(state, card) {
    if (card.kind === "haruspex" && card.hp >= 4) {
      const gods = state.deck.slice(0, 3).filter((c) => c.type === "god" && !c.veiled);
      if (!gods.length) return false;
      state.pending = {
        kind: "haruspex4",
        prompt: bi("经文占卜师（4 生命值）：选择前三张牌中的一位已揭示神，使其吞噬相邻神。", "Haruspex (4 HP): Choose an unveiled god among the top three cards to consume adjacent gods."),
        options: gods.map((g) => ({ label: optionLabel(state, g, bi("", ""), bi(" 吞噬相邻神", " consumes adjacent gods")), payload: { sourceUid: g.uid } })),
      };
      return true;
    }
    if (card.kind === "spirit") {
      const gods = state.deck.filter((c) => c.type === "god" && !c.veiled);
      if (!gods.length) return false;
      state.pending = {
        kind: "spirit",
        prompt: bi("灵魂向导：与任意一位已揭示神交换位置。", "Spirit Guide: Exchange positions with any unveiled god."),
        options: gods.map((g) => ({ label: optionLabel(state, g, bi("交换 ", "Exchange with ")), payload: { targetUid: g.uid } })),
      };
      return true;
    }
    if (card.kind === "poet") return runPoet(state, card);
    if (card.kind === "pretender") return runPretender(state);
    if (["mizaru", "kikazaru", "iwazaru"].includes(card.kind)) return runMonk(state, card);
    return false;
  }

  function runPoet(state, card) {
    if (card.hp >= 3 && state.deck.filter((c) => c.type === "god").every((c) => !c.veiled)) {
      const gods = state.deck.filter((c) => c.type === "god");
      state.pending = {
        kind: "poetVeil",
        prompt: bi("诗人：所有神均已揭示。选择一位神将其遮蔽，并由相邻神吞噬。", "Poet: All gods are unveiled. Choose one to veil and have an adjacent god consume it."),
        options: gods.map((g) => ({ label: optionLabel(state, g, bi("遮蔽 ", "Veil ")), payload: { targetUid: g.uid } })),
      };
      return true;
    }
    if (card.hp === 2) {
      const veiled = state.deck.filter((c) => c.type === "god" && c.veiled);
      state.pending = {
        kind: "poetPeek",
        prompt: bi("诗人：查看一张遮蔽神，并选择是否揭示。", "Poet: Peek at a veiled god and choose whether to unveil it."),
        options: veiled.flatMap((g) => [
          { label: optionLabel(state, g, bi("查看但不揭示 ", "Peek without unveiling ")), payload: { targetUid: g.uid, unveil: false } },
          { label: optionLabel(state, g, bi("查看并揭示 ", "Peek and unveil ")), payload: { targetUid: g.uid, unveil: true } },
        ]),
      };
      return veiled.length > 0;
    }
    return false;
  }

  function runPretender(state) {
    const next = state.deck[1];
    if (!next || next.type !== "god") return false;
    if (next.veiled) {
      queueStep(state, { type: "pretenderReveal", uid: next.uid, actorUid: state.deck[0].uid, focusUids: [state.deck[0].uid, next.uid], prompt: bi("下一步：自神僭称者揭示相邻神。", "Next: the Autotheistic Pretender unveils the adjacent god.") });
      return true;
    }
    const beganUnveiled = state._actChain?.pretenderJustRevealedUid !== next.uid;
    if (state._actChain?.pretenderJustRevealedUid === next.uid) {
      delete state._actChain.pretenderJustRevealedUid;
    }
    const gods = state.deck.filter((card) => card.type === "god");
    state.pending = {
      kind: "pretenderProxy",
      prompt: bi(`自神僭称者复制神祇 #${next.id}。本次行动可将任意一位神视为皈依者。`, `The Autotheistic Pretender copies God #${next.id}. You may treat any one god as a worshiper for this act.`),
      options: [{ label: bi("不将神视为皈依者", "Do not treat a god as a worshiper"), payload: { copyUid: next.uid, proxyUid: null, beganUnveiled } }]
        .concat(gods.map((card) => ({ label: optionLabel(state, card, bi("将 ", "Treat "), bi(" 视为皈依者", " as a worshiper")), payload: { copyUid: next.uid, proxyUid: card.uid, beganUnveiled } }))),
    };
    return true;
  }

  function executePretenderCopy(state, copyUid, proxyUid, beganUnveiled = true) {
    const next = byUid(state, copyUid);
    const pretender = byUid(state, state._actChain?.actorUid);
    if (!next || !pretender || next.type !== "god" || pretender.kind !== "pretender") return false;
    state._pretenderProxyUid = proxyUid || null;
    log(state, bi(`自神僭称者复制神祇 #${next.id} 的牌效。`, `The Autotheistic Pretender copied God #${next.id}'s ability.`));
    return runTopAct(state, {
      id: next.id,
      transformed: !!next.transformed,
      beganUnveiled: !!beganUnveiled,
    });
  }

  function runMonk(state, card) {
    const idx = state.deck.findIndex((c) => c.uid === card.uid);
    const match = neighborIndices(state, idx).find((i) => {
      const c = state.deck[i];
      if (c.type !== "god") return false;
      if (card.kind === "mizaru") return !hasAspect(c, "sun") && !hasAspect(c, "moon");
      if (c.veiled) return false;
      if (card.kind === "kikazaru") return hasAspect(c, "sun");
      return hasAspect(c, "moon");
    });
    if (match == null) return false;
    if (card.hp > 1) {
      queueStep(state, { type: "consumeBelowCount", sourceUid: state.deck[match].uid, remaining: 3, focusUids: [card.uid, state.deck[match].uid], prompt: bi("下一步：相邻神吞噬自己下方的牌。", "Next: the adjacent god consumes the card beneath itself.") });
      return true;
    }
    const otherIndex = nearestIndices(state, idx, state.deck.length).find((i) => state.deck[i].type === "worshiper" && state.deck[i].uid !== card.uid);
    const other = otherIndex == null ? null : state.deck[otherIndex];
    if (other) {
      for (let i = 0; i < 3; i++) queueStep(state, { type: "bless", uid: other.uid, focusUids: [other.uid], prompt: bi(`下一步：祝福${cardLabel(other, "zh")}。`, `Next: bless ${cardLabel(other, "en")}.`) });
      queueStep(state, { type: "moveBottom", uid: other.uid, focusUids: [other.uid], prompt: bi("下一步：将该皈依者移至底部。", "Next: move that worshiper to the bottom.") });
    }
    const sourceUid = state.deck[match].uid;
    queueStep(state, { type: "consumeAdjacentCurrent", sourceUid, focusUids: [sourceUid], prompt: bi("下一步：相邻神按当前邻接关系准备吞噬所有相邻牌。", "Next: the adjacent god prepares to consume every card currently next to itself.") });
    return true;
  }

  function resolveChoice(state, kind, payload) {
    const actorUid = state._actChain?.actorUid || state.deck[0]?.uid;
    if (kind === "pretenderProxy") executePretenderCopy(state, payload.copyUid, payload.proxyUid, payload.beganUnveiled);
    if (kind === "god1") {
      if (payload.mode === "consume") queueStep(state, { type: "consume", sourceUid: actorUid, targetUid: payload.targetUid, focusUids: [actorUid, payload.targetUid], prompt: bi("下一步：吞噬相邻太阳神。", "Next: consume the adjacent solar god.") });
      else {
        queueStep(state, { type: "move", uid: actorUid, to: 2, focusUids: [actorUid], prompt: bi("下一步：将此牌向下越过两张牌。", "Next: move this card down past two cards.") });
        queueStep(state, { type: "consumeRelative", sourceUid: actorUid, side: payload.side, focusUids: [actorUid], prompt: bi(`下一步：吞噬${payload.side === "above" ? "上方" : "下方"}的相邻牌。`, `Next: consume the adjacent card ${payload.side === "above" ? "above" : "below"}.`) });
      }
    }
    if (kind === "god5" && !payload.skip) {
      queueStep(state, { type: "consume", sourceUid: actorUid, targetUid: payload.targetUid, focusUids: [actorUid, payload.targetUid], prompt: bi("下一步：神祇 #5 尝试吞噬所选神。", "Next: God #5 attempts to consume the chosen god."), afterSuccess: [
        { type: "transform", uid: actorUid, value: true, focusUids: [actorUid], prompt: bi("下一步：神祇 #5 转化。", "Next: transform God #5.") },
        { type: "moveBottom", uid: actorUid, focusUids: [actorUid], prompt: bi("下一步：将神祇 #5 移至底部。", "Next: move God #5 to the bottom.") },
      ] });
    }
    if (kind === "god5t") queueStep(state, { type: "consume", sourceUid: actorUid, targetUid: payload.targetUid, focusUids: [actorUid, payload.targetUid], prompt: bi("下一步：神祇 #5 吞噬所选太阳神。", "Next: God #5 consumes the chosen solar god.") });
    if (kind === "god6" && !payload.skip) {
      queueStep(state, { type: "bless", uid: payload.targetUid, sourceUid: actorUid, focusUids: [payload.targetUid], prompt: bi("下一步：祝福所选皈依者。", "Next: bless the chosen worshiper.") });
      queueStep(state, { type: "transform", uid: actorUid, value: true, focusUids: [actorUid], prompt: bi("下一步：神祇 #6 转化。", "Next: transform God #6.") });
      queueStep(state, { type: "moveBottom", uid: actorUid, focusUids: [actorUid], prompt: bi("下一步：将神祇 #6 移至底部。", "Next: move God #6 to the bottom.") });
    }
    if (kind === "god8") {
      const target = byUid(state, payload.targetUid);
      if (target) {
        queueStep(state, { type: "veil", uid: target.uid, focusUids: [target.uid], prompt: bi("下一步：遮蔽所选神。", "Next: veil the chosen god.") });
        chooseAdjacentConsumer(state, target.uid, "god8Consume");
        if (state.pending) return;
      }
    }
    if (kind === "god8Consume" || kind === "poetConsume") queueStep(state, { type: "consume", sourceUid: payload.sourceUid, targetUid: payload.targetUid, focusUids: [payload.sourceUid, payload.targetUid], prompt: bi("下一步：相邻神吞噬被遮蔽的神。", "Next: the adjacent god consumes the veiled god.") });
    if (kind === "god10") {
      queueStep(state, { type: "consumeAdjacentCurrent", sourceUid: payload.sourceUid, focusUids: [payload.sourceUid], prompt: bi("下一步：所选神准备吞噬所有相邻牌。", "Next: the chosen god prepares to consume every adjacent card.") });
      queueStep(state, {
        type: "god10MoveWorshiper",
        sourceUid: actorUid,
        requiresUid: actorUid,
        focusUids: [actorUid],
        prompt: bi("下一步：若神祇 #10 仍在牌堆中，选择一名皈依者移至顶部。", "Next: if God #10 remains in the deck, choose a worshiper to move to the top."),
      });
    }
    if (kind === "god10Worshiper") queueStep(state, {
      type: "moveTop",
      uid: payload.uid,
      requiresUid: payload.sourceUid || actorUid,
      focusUids: [payload.uid],
      prompt: bi("下一步：将所选皈依者移至顶部。", "Next: move the chosen worshiper to the top."),
    });
    if (kind === "god11" || kind === "god12t") {
      payload.uids.forEach((uid) => queueStep(state, { type: "consume", sourceUid: actorUid, targetUid: uid, focusUids: [actorUid, uid], prompt: bi("下一步：吞噬一张所选牌。", "Next: consume one selected card.") }));
    }
    if (kind === "god11") {
      queueStep(state, { type: "transform", uid: actorUid, value: true, focusUids: [actorUid], prompt: bi("下一步：神祇 #11 转化。", "Next: transform God #11.") });
    }
    if (kind === "god11t") {
      queueStep(state, { type: "move", uid: actorUid, to: Math.min(payload.down, state.deck.length - 1), focusUids: [actorUid], prompt: bi(`下一步：神祇 #11 向下移动 ${payload.down} 张。`, `Next: move God #11 down ${payload.down} cards.`) });
      queueStep(state, { type: "consumeAdjacentCurrent", sourceUid: actorUid, focusUids: [actorUid], prompt: bi("下一步：神祇 #11 准备吞噬相邻牌。", "Next: God #11 prepares to consume adjacent cards.") });
      queueStep(state, { type: "transform", uid: actorUid, focusUids: [actorUid], prompt: bi("下一步：神祇 #11 转化。", "Next: transform God #11.") });
    }
    if (kind === "god14") {
      queueStep(state, { type: "moveTop", uid: payload.uid, focusUids: [payload.uid], prompt: bi("下一步：将所选底牌移至顶部。", "Next: move the selected bottom card to the top.") });
      queueStep(state, { type: "blessNearest", sourceUid: actorUid, focusUids: [actorUid], prompt: bi("下一步：神祇 #14 祝福最近的皈依者。", "Next: God #14 blesses the nearest worshiper.") });
    }
    if (kind === "god15") {
      queueStep(state, { type: "consume", sourceUid: actorUid, targetUid: payload.targetUid, focusUids: [actorUid, payload.targetUid], prompt: bi("下一步：神祇 #15 吞噬所选牌。", "Next: God #15 consumes the selected card.") });
      queueStep(state, { type: "transform", uid: actorUid, value: true, focusUids: [actorUid], prompt: bi("下一步：神祇 #15 转化。", "Next: transform God #15.") });
      queueStep(state, { type: "moveBottom", uid: actorUid, focusUids: [actorUid], prompt: bi("下一步：将神祇 #15 移至底部。", "Next: move God #15 to the bottom.") });
    }
    if (kind === "god15t" || kind === "god23t" || kind === "haruspex4") {
      queueStep(state, { type: "consumeAdjacentCurrent", sourceUid: payload.sourceUid, godsOnly: kind === "haruspex4", focusUids: [payload.sourceUid], prompt: bi("下一步：所选神准备吞噬相邻牌。", "Next: the chosen god prepares to consume adjacent cards.") });
      if (kind === "god15t") {
        queueStep(state, { type: "transform", uid: actorUid, value: true, focusUids: [actorUid], prompt: bi("下一步：神祇 #15 转化。", "Next: transform God #15.") });
        queueStep(state, { type: "moveBottom", uid: actorUid, focusUids: [actorUid], prompt: bi("下一步：将神祇 #15 移至底部。", "Next: move God #15 to the bottom.") });
      }
    }
    if (kind === "god16Bless") {
      const worshiper = byUid(state, payload.uid);
      if (worshiper) {
        state.resolution.queue.unshift(
          { type: "bless", uid: worshiper.uid, sourceUid: payload.sourceUid, focusUids: [worshiper.uid], prompt: bi("下一步：神祇 #16 祝福所选皈依者。", "Next: God #16 blesses the chosen worshiper.") },
          { type: "moveBottom", uid: worshiper.uid, focusUids: [worshiper.uid], prompt: bi("下一步：将该皈依者移至底部。", "Next: move that worshiper to the bottom.") }
        );
      }
    }
    if (kind === "god18") {
      const pair = payload.pairUids.map((uid) => byUid(state, uid)).filter(Boolean);
      const peeked = cardsLabel(state, pair, { peekUids: payload.pairUids });
      state.pending = {
        kind: "god18Reveal",
        prompt: bi(`神祇 #18：你查看到 ${peeked.zh}。必须揭示一张或两张。`, `God #18: You peeked at ${peeked.en}. You must unveil one or both.`),
        options: [
          { label: bi(`揭示 ${publicCardLabel(pair[0], { peekUids: payload.pairUids }, "zh")}`, `Unveil ${publicCardLabel(pair[0], { peekUids: payload.pairUids }, "en")}`), payload: { uids: [pair[0].uid] } },
          { label: bi(`揭示 ${publicCardLabel(pair[1], { peekUids: payload.pairUids }, "zh")}`, `Unveil ${publicCardLabel(pair[1], { peekUids: payload.pairUids }, "en")}`), payload: { uids: [pair[1].uid] } },
          { label: bi(`揭示两张：${peeked.zh}`, `Unveil both: ${peeked.en}`), payload: { uids: pair.map((c) => c.uid) } },
        ],
        peekUids: payload.pairUids,
      };
      return;
    }
    if (kind === "god18Reveal") {
      payload.uids.forEach((uid) => queueStep(state, { type: "reveal", uid, focusUids: [uid], prompt: bi("下一步：揭示一位所选神。", "Next: unveil one selected god.") }));
      const sources = payload.uids.map((uid) => byUid(state, uid)).filter(Boolean);
      if (sources.length === 1) queueStep(state, { type: "consumeAdjacentCurrent", sourceUid: sources[0].uid, focusUids: [sources[0].uid], prompt: bi("下一步：被揭示的神准备吞噬相邻牌。", "Next: the unveiled god prepares to consume adjacent cards.") });
      else if (sources.length > 1) queueStep(state, god18ConsumeChoiceStep(sources.map((card) => card.uid)));
    }
    if (kind === "god18Consume") queueStep(state, { type: "consumeAdjacentCurrent", sourceUid: payload.sourceUid, focusUids: [payload.sourceUid], prompt: bi("下一步：所选神准备吞噬相邻牌。", "Next: the chosen god prepares to consume adjacent cards.") });
    if (kind === "god20") {
      const wIdx = indexByUid(state, payload.worshiperUid);
      queueStep(state, { type: "move", uid: actorUid, to: payload.side === "above" ? Math.max(0, wIdx - 1) : wIdx, focusUids: [actorUid, payload.worshiperUid], prompt: bi("下一步：神祇 #20 移动到所选皈依者旁。", "Next: God #20 moves next to the chosen worshiper.") });
      queueStep(state, { type: "curse", uid: payload.worshiperUid, sourceUid: actorUid, focusUids: [payload.worshiperUid], prompt: bi("下一步：神祇 #20 诅咒该皈依者。", "Next: God #20 curses that worshiper.") });
      queueStep(state, { type: "god20Choose", sourceUid: actorUid, focusUids: [actorUid], prompt: bi("下一步：选择神祇 #20 要吞噬的相邻牌。", "Next: choose the adjacent card God #20 will consume.") });
    }
    if (kind === "god20Consume") queueStep(state, { type: "consume", sourceUid: actorUid, targetUid: payload.targetUid, focusUids: [actorUid, payload.targetUid], prompt: bi("下一步：神祇 #20 吞噬所选相邻牌。", "Next: God #20 consumes the chosen adjacent card.") });
    if (kind === "god24" || kind === "god29") queueStep(state, { type: "consume", sourceUid: actorUid, targetUid: payload.targetUid, focusUids: [actorUid, payload.targetUid], prompt: bi("下一步：吞噬所选牌。", "Next: consume the selected card.") });
    if (kind === "god25") {
      queueStep(state, { type: "move", uid: payload.worshiperUid, to: 1, focusUids: [payload.worshiperUid], prompt: bi("下一步：将所选皈依者移到神祇 #25 下方。", "Next: move the chosen worshiper beneath God #25.") });
      queueStep(state, { type: "god25Choose", sourceUid: actorUid, focusUids: [actorUid], prompt: bi("下一步：选择底部五张中的三张牌。", "Next: choose three cards among the bottom five.") });
    }
    if (kind === "god25Void") payload.uids.forEach((uid) => queueStep(state, { type: "voidConsume", targetUid: uid, focusUids: [uid], prompt: bi("下一步：一张所选牌被虚空吞噬。", "Next: one selected card is consumed by the void.") }));
    if (kind === "god28") {
      queueStep(state, { type: "consume", sourceUid: actorUid, targetUid: payload.targetUid, focusUids: [actorUid, payload.targetUid], prompt: bi("下一步：神祇 #28 吞噬相邻月亮神。", "Next: God #28 consumes the adjacent lunar god.") });
      queueStep(state, { type: "god28Choose", sourceUid: actorUid, focusUids: [actorUid], prompt: bi("下一步：选择要移动到顶部或底部的牌。", "Next: choose a card to move to the top or bottom.") });
    }
    if (kind === "god28Move" || kind === "moveAny") {
      queueStep(state, { type: payload.to === "top" ? "moveTop" : "moveBottom", uid: payload.uid, focusUids: [payload.uid], prompt: bi(`下一步：将所选牌移至${payload.to === "top" ? "顶部" : "底部"}。`, `Next: move the selected card to the ${payload.to}.`) });
    }
    if (kind === "god29void") payload.uids.forEach((uid) => queueStep(state, { type: "voidConsume", targetUid: uid, focusUids: [uid], prompt: bi("下一步：一张所选牌被虚空吞噬。", "Next: one selected card is consumed by the void.") }));
    if (kind === "spirit") queueStep(state, { type: "swap", a: actorUid, b: payload.targetUid, focusUids: [actorUid, payload.targetUid], prompt: bi("下一步：灵魂向导与所选神交换位置。", "Next: the Spirit Guide exchanges positions with the chosen god.") });
    if (kind === "poetPeek") {
      const c = byUid(state, payload.targetUid);
      if (c) queueStep(state, payload.unveil
        ? { type: "reveal", uid: c.uid, focusUids: [c.uid], prompt: bi(`下一步：揭示${publicCardLabel(c, { reveal: true }, "zh")}。`, `Next: unveil ${publicCardLabel(c, { reveal: true }, "en")}.`) }
        : { type: "announce", message: bi(`诗人查看了 ${publicCardLabel(c, { reveal: true }, "zh")}，但未揭示。`, `The Poet peeked at ${publicCardLabel(c, { reveal: true }, "en")} without unveiling it.`), focusUids: [c.uid], prompt: bi("下一步：确认查看结果，不揭示该神。", "Next: acknowledge the peek without unveiling the god.") });
    }
    if (kind === "poetVeil") {
      const c = byUid(state, payload.targetUid);
      if (c) queueStep(state, { type: "veil", uid: c.uid, focusUids: [c.uid], prompt: bi("下一步：诗人遮蔽所选神。", "Next: the Poet veils the chosen god.") });
      const adjacentGods = chooseAdjacentConsumer(state, payload.targetUid, "poetConsume");
      if (state.pending) return;
      if (!adjacentGods) queueStep(state, {
        type: "announce",
        message: bi("所选神旁没有其他神，因此它保持遮蔽且不会被吞噬。", "No other god is next to the chosen god, so it remains veiled and is not consumed."),
        focusUids: [payload.targetUid],
        prompt: bi("下一步：确认所选神因没有相邻神而不被吞噬。", "Next: acknowledge that the chosen god is not consumed because no god is next to it."),
      });
    }
  }

  function openGod18ConsumeChoice(state, sourceUids) {
    const sources = unique(sourceUids).map((uid) => byUid(state, uid)).filter((card) => card?.type === "god");
    if (sources.length === 1) {
      queueStep(state, { type: "consumeAdjacentCurrent", sourceUid: sources[0].uid, focusUids: [sources[0].uid], prompt: bi("下一步：剩余的候选神准备吞噬相邻牌。", "Next: the remaining candidate god prepares to consume adjacent cards.") });
      return;
    }
    if (!sources.length) {
      log(state, bi("以神祇 #18 揭示的神均已不在牌堆中，无法吞噬相邻牌。", "None of the gods unveiled by God #18 remain in the deck, so no adjacent cards can be consumed."));
      return;
    }
    state.pending = {
      kind: "god18Consume",
      prompt: bi("神祇 #18：选择其中一位以此方式揭示的神吞噬其所有相邻牌。", "God #18: Choose one god unveiled this way to consume all adjacent cards."),
      options: sources.map((card) => ({ label: optionLabel(state, card, bi("由 ", "Have "), bi(" 吞噬相邻牌", " consume adjacent cards")), payload: { sourceUid: card.uid } })),
    };
  }

  function chooseAdjacentConsumer(state, targetUid, kind) {
    const targetIndex = indexByUid(state, targetUid);
    if (targetIndex < 0) return 0;
    const sources = neighborIndices(state, targetIndex)
      .map((i) => state.deck[i])
      .filter((card) => card.type === "god");
    if (sources.length === 1) {
      queueStep(state, { type: "consume", sourceUid: sources[0].uid, targetUid, focusUids: [sources[0].uid, targetUid], prompt: bi("下一步：相邻神执行吞噬。", "Next: the adjacent god performs the consumption.") });
      return 1;
    }
    if (sources.length > 1) {
      state.pending = {
        kind,
        prompt: bi("选择由哪一位相邻神执行吞噬。", "Choose which adjacent god performs the consumption."),
        options: sources.map((card) => ({
          label: optionLabel(state, card, bi("由 ", "Have "), bi(" 执行吞噬", " perform the consumption")),
          payload: { sourceUid: card.uid, targetUid },
        })),
      };
    }
    return sources.length;
  }

  function consumeAdjacentByUid(state, sourceUid, opts = {}) {
    const sourceIndex = indexByUid(state, sourceUid);
    return consumeAdjacent(state, sourceIndex, { ...opts, sourceUid });
  }

  function consumeAdjacent(state, sourceIndex, opts = {}) {
    if (sourceIndex < 0) return 0;
    let consumed = 0;
    const sourceUid = state.deck[sourceIndex]?.uid;
    const targets = neighborIndices(state, sourceIndex)
      .filter((i) => !opts.godsOnly || state.deck[i].type === "god")
      .map((i) => state.deck[i].uid);
    targets.forEach((uid) => {
      const idx = indexByUid(state, uid);
      const src = indexByUid(state, sourceUid);
      if (idx >= 0 && src >= 0 && consumeAt(state, idx, { sourceUid }).consumed) consumed += 1;
    });
    return consumed;
  }

  function consumeNearest(state, sourceIndex, count, opts = {}) {
    const sourceUid = state.deck[sourceIndex]?.uid;
    let consumed = 0;
    for (let step = 0; step < count; step++) {
      const src = indexByUid(state, sourceUid);
      const nearest = nearestIndices(state, src, 1)[0];
      if (nearest == null) break;
      if (consumeAt(state, nearest, { sourceUid, byVoid: opts.byVoid }).consumed) consumed += 1;
    }
    return consumed;
  }

  function consumeBelow(state, sourceIndex, count, opts = {}) {
    const sourceUid = state.deck[sourceIndex]?.uid;
    for (let i = 0; i < count; i++) {
      const src = indexByUid(state, sourceUid);
      const target = src + 1;
      if (target >= state.deck.length) break;
      consumeAt(state, target, { sourceUid, byVoid: opts.byVoid });
    }
  }

  function consumeUid(state, uid, opts = {}) {
    const idx = indexByUid(state, uid);
    if (idx < 0) return { consumed: false };
    return consumeAt(state, idx, opts);
  }

  function consumeAt(state, targetIndex, opts = {}) {
    if (targetIndex < 0 || targetIndex >= state.deck.length) return { consumed: false };
    const target = state.deck[targetIndex];
    const source = opts.sourceUid ? byUid(state, opts.sourceUid) : state.deck[opts.sourceIndex];
    const sourceIndex = source ? indexByUid(state, source.uid) : -1;
    const targetPublicLabel = publicCardBi(target, { position: targetIndex });
    const sourcePublicLabel = publicCardBi(source, { position: sourceIndex });
    if (!opts.byVoid && source?.type === "god" && target.type === "god" && !target.veiled) {
      if (target.id === 9) {
        log(state, bi("神祇 #9 替代吞噬：底部三张牌被虚空吞噬。", "God #9 replaced the consumption: the bottom three cards were consumed by the void."));
        const steps = state.deck.slice(Math.max(0, state.deck.length - 3)).map((card) => ({ type: "voidConsume", targetUid: card.uid, focusUids: [card.uid], prompt: bi("下一步：神祇 #9 的替代效果由虚空吞噬一张底牌。", "Next: God #9's replacement has the void consume a bottom card.") }));
        if (state.resolution) state.resolution.queue.unshift(...steps);
        else steps.forEach((step) => consumeUid(state, step.targetUid, { byVoid: true }));
        return { consumed: false, replacement: true };
      }
      if (target.id === 13 && !target.transformed) {
        log(state, bi("神祇 #13 替代吞噬：它吞噬相邻牌并转化。", "God #13 replaced the consumption: it consumed adjacent cards and transformed."));
        if (state.resolution) {
          const steps = neighborIndices(state, targetIndex).map((index) => ({ type: "consume", sourceUid: target.uid, targetUid: state.deck[index].uid, focusUids: [target.uid, state.deck[index].uid], prompt: bi("下一步：神祇 #13 吞噬一张相邻牌。", "Next: God #13 consumes an adjacent card.") }));
          steps.push({ type: "transform", uid: target.uid, value: true, focusUids: [target.uid], prompt: bi("下一步：神祇 #13 转化。", "Next: transform God #13.") });
          state.resolution.queue.unshift(...steps);
        } else {
          consumeAdjacent(state, targetIndex, { sourceIndex: targetIndex });
          const still = byUid(state, target.uid);
          if (still) still.transformed = true;
        }
        return { consumed: false, replacement: true };
      }
      if (target.id === 22) {
        const neighbors = neighborIndices(state, targetIndex).filter((i) => state.deck[i].type === "god");
        if (neighbors.length) {
          if (state.resolution) {
            const steps = neighbors.map((index) => ({ type: "voidConsume", targetUid: state.deck[index].uid, focusUids: [state.deck[index].uid], prompt: bi("下一步：神祇 #22 的替代效果由虚空吞噬一位相邻神。", "Next: God #22's replacement has the void consume an adjacent god.") }));
            steps.push({ type: "blessNearest", sourceUid: target.uid, focusUids: [target.uid], prompt: bi("下一步：神祇 #22 祝福最近的皈依者。", "Next: God #22 blesses the nearest worshiper.") });
            state.resolution.queue.unshift(...steps);
          } else {
            neighbors.map((i) => state.deck[i].uid).forEach((uid) => consumeUid(state, uid, { byVoid: true }));
            const currentTargetIndex = indexByUid(state, target.uid);
            if (currentTargetIndex >= 0) blessNearestWorshiper(state, currentTargetIndex, target.uid);
          }
          log(state, bi("神祇 #22 替代吞噬：相邻神被虚空吞噬。", "God #22 replaced the consumption: adjacent gods were consumed by the void."));
          return { consumed: false, replacement: true };
        }
      }
    }
    const [removed] = state.deck.splice(targetIndex, 1);
    state.consumed.unshift({ ...removed, by: opts.byVoid ? "void" : source ? source.uid : "unknown" });
    state.consumed[0].publicLabel = targetPublicLabel;
    log(state, bi(
      `${targetPublicLabel.zh} 被${opts.byVoid ? "虚空" : sourcePublicLabel.zh}吞噬。`,
      `${targetPublicLabel.en} was consumed by ${opts.byVoid ? "the void" : sourcePublicLabel.en}.`
    ));
    if (removed.type === "worshiper") checkLoss(state);
    if (removed.type === "god") {
      if (!removed.veiled && removed.id === 7) {
        const above = state.deck.slice(0, targetIndex).map((c) => c.uid);
        if (state.resolution) state.resolution.queue.unshift(...above.map((uid) => ({ type: "voidConsume", targetUid: uid, focusUids: [uid], prompt: bi("下一步：神祇 #7 的精华使一张上方牌被虚空吞噬。", "Next: God #7's essence has the void consume a card above it.") })));
        else above.forEach((uid) => consumeUid(state, uid, { byVoid: true }));
      }
      if (!opts.byVoid && source?.type === "god") {
        const src = byUid(state, source.uid);
        if (src?.id === 12) {
          if (state.resolution) state.resolution.queue.unshift({ type: "transform", uid: src.uid, value: true, focusUids: [src.uid], prompt: bi("下一步：神祇 #12 因吞噬神而转化。", "Next: God #12 transforms after consuming a god.") });
          else src.transformed = true;
        }
        if (src?.id === 16 && claimResolutionTrigger(state, `god16:${src.uid}`)) {
          const worshipers = state.deck.filter((card) => isWorshiperForAct(state, card));
          if (worshipers.length === 1) {
            if (state.resolution) state.resolution.queue.unshift(
              { type: "bless", uid: worshipers[0].uid, sourceUid: src.uid, focusUids: [worshipers[0].uid], prompt: bi("下一步：神祇 #16 祝福皈依者。", "Next: God #16 blesses the worshiper.") },
              { type: "moveBottom", uid: worshipers[0].uid, focusUids: [worshipers[0].uid], prompt: bi("下一步：将该皈依者移至底部。", "Next: move that worshiper to the bottom.") }
            );
            else {
              blessWorshiper(state, null, worshipers[0], { sourceUid: src.uid });
              moveUidToBottom(state, worshipers[0].uid);
            }
          } else if (worshipers.length > 1 && !state.pending) {
            state.pending = {
              kind: "god16Bless",
              prompt: bi("神祇 #16：选择任意一名皈依者祝福并移至底部。", "God #16: Choose any worshiper to bless and move to the bottom."),
              options: worshipers.map((card) => ({ label: optionLabel(state, card), payload: { uid: card.uid, sourceUid: src.uid } })),
            };
          }
        }
      }
    }
    checkWin(state);
    return { consumed: true, consumedUid: removed.uid };
  }

  function blessNearestWorshiper(state, index, sourceUid = null) {
    const w = nearestWorshiperIndex(state, index);
    if (w != null) blessWorshiper(state, w, state.deck[w], { sourceUid });
  }

  function curseNearestWorshiper(state, index, sourceUid = null) {
    const pretender = activePretender(state);
    if (pretender && pretender.uid === sourceUid && state._pretenderProxyUid) {
      const proxy = byUid(state, state._pretenderProxyUid);
      if (proxy) {
        curseWorshiperCard(state, proxy, { sourceUid });
        return;
      }
    }
    const w = nearestWorshiperIndex(state, index);
    if (w != null) curseWorshiperCard(state, state.deck[w], { sourceUid });
  }

  function blessWorshiper(state, index, card, opts = {}) {
    const pretender = activePretender(state);
    if (pretender && pretender.uid === opts.sourceUid && card?.uid !== pretender.uid) card = pretender;
    if (!card || card.type !== "worshiper") return;
    card.hp = Math.min(card.maxHp, card.hp + 1);
    log(state, bi(`${cardLabel(card, "zh")} 受祝福，生命值 ${card.hp}。`, `${cardLabel(card, "en")} was blessed; HP ${card.hp}.`));
  }

  function curseWorshiperCard(state, card, opts = {}) {
    const pretender = activePretender(state);
    if (pretender && pretender.uid === opts.sourceUid && card) {
      consumeUid(state, card.uid, { sourceUid: pretender.uid });
      return;
    }
    if (!card || card.type !== "worshiper") return;
    if (card.kind === "poet" && card.hp <= 1 && state.deck.some((c) => c.kind === "spirit")) {
      blessWorshiper(state, null, card);
      return;
    }
    card.hp -= 1;
    log(state, bi(`${cardLabel(card, "zh")} 被诅咒，生命值 ${card.hp}。`, `${cardLabel(card, "en")} was cursed; HP ${card.hp}.`));
    if (card.hp <= 0) {
      if (state.resolution) state.resolution.queue.unshift({ type: "voidConsume", targetUid: card.uid, focusUids: [card.uid], prompt: bi(`下一步：${cardLabel(card, "zh")} 因生命值归零被虚空吞噬。`, `Next: ${cardLabel(card, "en")} is consumed by the void after reaching zero HP.`) });
      else consumeUid(state, card.uid, { byVoid: true });
    }
  }

  function nearestWorshiperIndex(state, index) {
    let best = null;
    let bestDist = Infinity;
    state.deck.forEach((c, i) => {
      if (!isWorshiperForAct(state, c)) return;
      const d = Math.abs(i - index);
      if (d < bestDist || (d === bestDist && i < best)) {
        best = i;
        bestDist = d;
      }
    });
    return best;
  }

  function activePretender(state) {
    const actor = byUid(state, state._actChain?.actorUid);
    if (actor?.kind === "pretender") return actor;
    return null;
  }

  function isWorshiperForAct(state, card) {
    return !!card && (card.type === "worshiper" || card.uid === state._pretenderProxyUid);
  }

  function nearestIndices(state, index, count) {
    return state.deck
      .map((c, i) => ({ i, d: Math.abs(i - index) }))
      .filter((x) => x.i !== index)
      .sort((a, b) => a.d - b.d || a.i - b.i)
      .slice(0, count)
      .map((x) => x.i);
  }

  function moveIndexToBottom(state, index) {
    moveIndexTo(state, index, state.deck.length - 1);
  }

  function moveUidToBottom(state, uid) {
    const idx = indexByUid(state, uid);
    if (idx >= 0) moveIndexToBottom(state, idx);
  }

  function moveUidTo(state, uid, target) {
    const idx = indexByUid(state, uid);
    if (idx >= 0) moveIndexTo(state, idx, target);
  }

  function moveIndexTo(state, index, target) {
    const [card] = state.deck.splice(index, 1);
    const next = Math.max(0, Math.min(target, state.deck.length));
    state.deck.splice(next, 0, card);
  }

  function moveFirstWorshiperToTop(state) {
    const idx = state.deck.findIndex((c) => c.type === "worshiper");
    if (idx >= 0) moveIndexTo(state, idx, 0);
  }

  function swapUids(state, a, b) {
    const ia = indexByUid(state, a);
    const ib = indexByUid(state, b);
    if (ia >= 0 && ib >= 0) [state.deck[ia], state.deck[ib]] = [state.deck[ib], state.deck[ia]];
  }

  function randomMiddleIndex(state) {
    const rand = rng(state.seed + state.turn + state._serial++);
    const mid = Math.floor(state.deck.length / 2);
    return Math.max(1, Math.min(state.deck.length - 1, mid + Math.floor(rand() * 5) - 2));
  }

  function byUid(state, uid) {
    return state.deck.find((c) => c.uid === uid);
  }

  function indexByUid(state, uid) {
    return state.deck.findIndex((c) => c.uid === uid);
  }

  function pairOptions(cards) {
    const out = [];
    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) out.push([cards[i], cards[j]]);
    }
    return out;
  }

  function combinations(cards, min, max) {
    const out = [];
    function rec(start, chosen) {
      if (chosen.length >= min && chosen.length <= max) out.push(chosen.slice());
      if (chosen.length === max) return;
      for (let i = start; i < cards.length; i++) {
        chosen.push(cards[i]);
        rec(i + 1, chosen);
        chosen.pop();
      }
    }
    rec(0, []);
    return out;
  }

  function unique(list) {
    return Array.from(new Set(list));
  }

  function checkWin(state) {
    if (state._deferOutcome) return;
    if (state.result) return;
    const gods = state.deck.filter((c) => c.type === "god");
    const worshipers = state.deck.filter((c) => c.type === "worshiper");
    if (gods.length === 1 && worshipers.length > 0) {
      state.result = { type: "win", message: bi("只剩下一位神，且仍有皈依者存活。你赢了。", "Only one god remains and at least one worshiper survives. You win.") };
      log(state, state.result.message);
    }
    if (state.set === "pretender" && gods.length === 0 && worshipers.length > 0) {
      state.result = { type: "win", message: bi("自神僭称者特例：零神结局也算胜利。", "Autotheistic Pretender exception: ending with zero gods also counts as a win.") };
      log(state, state.result.message);
    }
  }

  function checkLoss(state) {
    if (state._deferOutcome) return;
    if (state.result) return;
    const worshipers = state.deck.filter((c) => c.type === "worshiper");
    if (!worshipers.length) lose(state, bi("最后的皈依者被吞噬。", "The final worshiper was consumed."));
  }

  function lose(state, message) {
    const normalized = message && typeof message === "object" ? message : bi(String(message), String(message));
    state.result = { type: "loss", message: normalized };
    log(state, bi(`失败：${normalized.zh}`, `Defeat: ${normalized.en}`));
    saveState(state);
    return state;
  }

  function settleOutcome(state) {
    checkLoss(state);
    if (!state.result) checkWin(state);
  }

  function saveFileError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  function isPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function validateCardShape(card) {
    if (!isPlainObject(card) || typeof card.uid !== "string" || !card.uid) {
      throw saveFileError("INVALID_STATE", "A card has an invalid UID.");
    }
    if (card.type === "god") {
      if (!Number.isInteger(card.id) || !GODS[card.id] || typeof card.veiled !== "boolean") {
        throw saveFileError("UNKNOWN_CARD", "The save contains an unknown or invalid god card.");
      }
      return;
    }
    if (card.type === "worshiper") {
      if (!WORSHIPERS[card.kind] || !Number.isFinite(card.hp) || !Number.isFinite(card.maxHp)) {
        throw saveFileError("UNKNOWN_CARD", "The save contains an unknown or invalid worshiper card.");
      }
      return;
    }
    throw saveFileError("UNKNOWN_CARD", "The save contains an unknown card type.");
  }

  function validateStateShape(candidate, validateUndo = true) {
    if (!isPlainObject(candidate)) throw saveFileError("INVALID_STATE", "The game state is not an object.");
    if (candidate.version !== SAVE_VERSION) {
      throw saveFileError("INCOMPATIBLE_GAME_VERSION", "The save was created by an incompatible game version.");
    }
    if (!Object.prototype.hasOwnProperty.call(WORSHIPER_SETS, candidate.set)) {
      throw saveFileError("INVALID_STATE", "The save uses an unknown worshiper set.");
    }
    if (!Number.isInteger(candidate.seed) || candidate.seed < 0 || candidate.seed > 0xffffffff
      || !Number.isInteger(candidate.turn) || candidate.turn < 1 || typeof candidate.phase !== "string") {
      throw saveFileError("INVALID_STATE", "The save has invalid game counters.");
    }
    if (!Array.isArray(candidate.deck) || !Array.isArray(candidate.consumed)
      || !Array.isArray(candidate.log) || !Array.isArray(candidate.undo)) {
      throw saveFileError("INVALID_STATE", "The save is missing required game collections.");
    }
    const cards = candidate.deck.concat(candidate.consumed);
    cards.forEach(validateCardShape);
    const uids = cards.map((card) => card.uid);
    if (new Set(uids).size !== uids.length) {
      throw saveFileError("DUPLICATE_UID", "The save contains duplicate card UIDs.");
    }
    if (candidate.pending != null) {
      if (!isPlainObject(candidate.pending) || typeof candidate.pending.kind !== "string"
        || (candidate.pending.options != null && !Array.isArray(candidate.pending.options))) {
        throw saveFileError("INVALID_STATE", "The save has an invalid pending choice.");
      }
    }
    if (candidate.resolution != null) {
      if (!isPlainObject(candidate.resolution) || !Array.isArray(candidate.resolution.queue)
        || candidate.resolution.queue.some((step) => !isPlainObject(step) || typeof step.type !== "string")) {
        throw saveFileError("INVALID_STATE", "The save has an invalid resolution queue.");
      }
    }
    if (candidate.result != null && !isPlainObject(candidate.result)) {
      throw saveFileError("INVALID_STATE", "The save has an invalid outcome.");
    }
    if (validateUndo) candidate.undo.slice(0, 8).forEach((snapshot) => validateStateShape(snapshot, false));
  }

  function serializeState(state, exportedAt = new Date().toISOString()) {
    const game = clone({ ...state, pending: state.pending, undo: state.undo.slice(0, 8) });
    validateStateShape(game);
    return JSON.stringify({
      format: SAVE_FILE_FORMAT,
      formatVersion: SAVE_FILE_FORMAT_VERSION,
      exportedAt,
      game,
    }, null, 2);
  }

  function deserializeState(text) {
    let envelope;
    try {
      envelope = JSON.parse(String(text));
    } catch {
      throw saveFileError("INVALID_JSON", "The selected file is not valid JSON.");
    }
    if (!isPlainObject(envelope) || envelope.format !== SAVE_FILE_FORMAT || !isPlainObject(envelope.game)) {
      throw saveFileError("INVALID_FORMAT", "The selected file is not a Monotheism save.");
    }
    if (envelope.formatVersion !== SAVE_FILE_FORMAT_VERSION) {
      throw saveFileError("UNSUPPORTED_FORMAT_VERSION", "The save-file format version is not supported.");
    }
    if (typeof envelope.exportedAt !== "string" || !Number.isFinite(Date.parse(envelope.exportedAt))) {
      throw saveFileError("INVALID_FORMAT", "The save has an invalid export timestamp.");
    }
    validateStateShape(envelope.game);
    const restored = clone({ ...envelope.game, undo: envelope.game.undo.slice(0, 8) });
    const resumed = resume(restored);
    if (!resumed) throw saveFileError("INVALID_STATE", "The save cannot be restored to a playable state.");
    return { state: resumed, exportedAt: envelope.exportedAt };
  }

  function saveState(state) {
    if (typeof localStorage === "undefined") return;
    const serializable = clone({ ...state, pending: state.pending, undo: state.undo.slice(0, 8) });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  }

  function loadState() {
    if (typeof localStorage === "undefined") return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const state = JSON.parse(raw);
      if (state.version !== SAVE_VERSION) return null;
      return resume(state);
    } catch {
      return null;
    }
  }

  return {
    bi,
    localize,
    GODS,
    WORSHIPERS,
    WORSHIPER_SETS,
    SET_LABELS,
    STORAGE_KEY,
    newGame,
    advance,
    resume,
    next,
    choose,
    undo,
    saveState,
    loadState,
    serializeState,
    deserializeState,
    cardLabel,
    setLabel,
    cardAsset,
    publicCardLabel,
    publicCardBi,
    publicCardAsset,
    publicCardRotated,
    numbers,
    aspects,
    publicNumbers,
    publicAspects,
    publicText,
    submergeOptions,
    _test: {
      createGod,
      createWorshiper,
      consumeAt,
      consumeUid,
      blessWorshiper,
      curseWorshiperCard,
      checkWin,
      checkLoss,
      log,
    },
  };
});
