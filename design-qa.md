# Monotheism Compact Table Design QA

- Source visual truth: `/Users/gaoping/Desktop/截屏2026-06-19 13.44.30.png` and `/var/folders/p0/tkspxc1n26s9x9w8pmcxfp940000gn/T/TemporaryItems/NSIRD_screencaptureui_XHST1t/截屏2026-06-19 13.38.43.png`
- Implementation screenshots: `/tmp/monotheism-compact-desktop-final.png`, `/tmp/monotheism-consumed-final.png`
- Focused comparison: `/tmp/monotheism-action-comparison-final.png`
- Viewport: 2048 x 1152 desktop; 390 x 844 mobile
- State: seed 27 initial submerge choice; seed 49 with 28 consumed veiled gods

**Findings**

- No actionable P0, P1, or P2 differences remain.
- Typography: existing bilingual system fonts, weights, line heights, and hierarchy are preserved; compact labels remain readable at both tested widths.
- Spacing and layout: the three count controls occupy stable circular slots beside the action title; the implementation intentionally uses a shorter preview panel than the annotated reference to reduce vertical travel.
- Colors and tokens: existing dark surfaces, gold accents, borders, focus color, and selected states remain consistent with the rest of the game.
- Image quality: all cards continue to use the existing full-color assets at their intended aspect ratio; veiled consumed gods use the official card back.
- Copy: the consumed area uses the rulebook-aligned “已吞噬牌 / Consumed cards” and “已移出游戏 / Removed from play” terminology.

**Open Questions**

- None.

**Implementation Checklist**

- Unified ordinary choices and two-stage submerge interaction in the table action zone.
- Kept three stable count slots with selected, disabled, hover, and keyboard-focus states.
- Moved all consumed cards beside the always-visible log and removed the old choice/log drawer.
- Protected veiled-card identity in thumbnails and details, including previously peeked cards.
- Verified desktop and mobile layouts without page-level horizontal overflow.

**Follow-up Polish**

- No blocking polish remains.

Patches made since the first QA pass: enlarged desktop count controls to 52 px, made result banners span the full status row, and updated cache versions.

final result: passed
