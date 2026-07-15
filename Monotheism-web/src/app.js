(function () {
  "use strict";

  const G = window.Monotheism;
  const Motion = window.MonotheismMotion;
  const MAX_SAVE_FILE_BYTES = 2 * 1024 * 1024;
  const UI_LANGUAGE_STORAGE_KEY = "monotheism-ui-language";
  const UI_LANGUAGES = new Set(["en", "bilingual"]);
  let state = G.loadState() || G.newGame({ set: "haruspex" });
  let uiLanguage = loadUiLanguage();
  let seedEdited = false;
  let selectedSubmergeCount = null;
  let selectedEffectUids = [];
  let effectSelectionKey = "";
  let cardDetailOpener = null;
  let infoDialogOpener = null;
  let stepBusy = false;
  let undoQueued = false;
  let undoInProgress = false;
  let pendingRestore = null;
  let progressFileMessage = null;
  let deckResizeObserver = null;
  let deckFitRaf = 0;
  let quickJumpDrag = null;
  let quickJumpWasMoved = false;
  let quickJumpPositioned = false;
  let quickJumpResizeRaf = 0;

  const $ = (id) => document.getElementById(id);
  const els = {};

  function normalizeUiLanguage(value) {
    return UI_LANGUAGES.has(value) ? value : "en";
  }

  function loadUiLanguage() {
    try {
      return normalizeUiLanguage(globalThis.localStorage?.getItem(UI_LANGUAGE_STORAGE_KEY));
    } catch {
      return "en";
    }
  }

  function saveUiLanguage() {
    try {
      globalThis.localStorage?.setItem(UI_LANGUAGE_STORAGE_KEY, uiLanguage);
    } catch {
      // The language still applies for this page when storage is unavailable.
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.body.classList.remove("game-interaction-locked", "motion-running");
    [
      "setSelect", "languageSelect", "seedInput", "newGameBtn", "newGameMenu", "newGameConfirmBtn", "undoBtn", "result",
      "exportProgressBtn", "restoreProgressBtn", "progressFileInput", "progressFileStatus",
      "restoreProgressDialog", "restoreProgressCancelBtn", "restoreProgressConfirmBtn",
      "restoreSummarySet", "restoreSummaryTurn", "restoreSummaryDeck", "restoreSummaryCards", "restoreSummaryPhase", "restoreSummaryTime",
      "deckCount", "godCount", "worshiperCount", "turn", "topCard", "deckStack",
      "actionTitle", "submergeCounts", "submergePreview", "submergeHint", "choices",
      "worshipers", "consumed", "consumedCount", "log",
      "worshiperSummaryCount", "worshiperSummaryDetail", "consumedSummaryDetail", "logSummaryCount", "logSummaryDetail",
      "worshipersDialog", "consumedDialog", "logDialog",
      "cardDetailDialog", "cardDetailClose", "cardDetailImage", "cardDetailTitle", "cardDetailMeta", "cardDetailEffects",
      "quickJumpControls",
    ].forEach((id) => (els[id] = $(id)));

    applyUiLanguage(uiLanguage, { persist: false, rerender: false });
    els.setSelect.value = state.set || "haruspex";
    els.languageSelect.value = uiLanguage;
    els.seedInput.value = state.seed || "";
    els.languageSelect.addEventListener("change", () => {
      applyUiLanguage(els.languageSelect.value);
    });
    els.seedInput.addEventListener("input", () => {
      seedEdited = true;
    });
    els.newGameBtn.addEventListener("click", () => {
      setNewGameMenuOpen(els.newGameMenu.hidden);
    });
    els.newGameConfirmBtn.addEventListener("click", async () => {
      const requestedSeed = parseSeed(els.seedInput.value);
      const seed = seedEdited && requestedSeed !== null ? requestedSeed : randomSeed(state.seed);
      selectedSubmergeCount = null;
      resetEffectSelection();
      const set = els.setSelect.value;
      setNewGameMenuOpen(false);
      const changed = await transitionState(() => G.newGame({ set, seed }), { type: "newGame" });
      if (changed) {
        els.seedInput.value = state.seed;
        seedEdited = false;
        els.newGameBtn.focus({ preventScroll: true });
      }
    });
    els.exportProgressBtn.addEventListener("click", exportProgressFile);
    els.restoreProgressBtn.addEventListener("click", () => {
      els.progressFileInput.value = "";
      els.progressFileInput.click();
    });
    els.progressFileInput.addEventListener("change", handleProgressFile);
    els.restoreProgressCancelBtn.addEventListener("click", () => els.restoreProgressDialog.close());
    els.restoreProgressConfirmBtn.addEventListener("click", confirmProgressRestore);
    els.restoreProgressDialog.addEventListener("click", (event) => {
      if (event.target === els.restoreProgressDialog) els.restoreProgressDialog.close();
    });
    els.restoreProgressDialog.addEventListener("close", () => {
      pendingRestore = null;
      if (els.newGameBtn?.isConnected) els.newGameBtn.focus({ preventScroll: true });
    });
    document.addEventListener("click", (event) => {
      if (els.newGameMenu.hidden || event.target.closest(".new-game-control")) return;
      setNewGameMenuOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || els.newGameMenu.hidden) return;
      event.preventDefault();
      setNewGameMenuOpen(false, true);
    });
    els.undoBtn.addEventListener("click", requestUndo);
    document.querySelectorAll("[data-info-dialog]").forEach((button) => {
      button.addEventListener("click", () => {
        const dialog = $(button.dataset.infoDialog);
        if (!dialog) return;
        infoDialogOpener = button;
        dialog.showModal();
      });
    });
    document.querySelectorAll(".info-dialog").forEach((dialog) => {
      dialog.querySelector("[data-info-dialog-close]")?.addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener("close", () => {
        if (!els.cardDetailDialog.open && infoDialogOpener?.isConnected) infoDialogOpener.focus();
      });
    });
    els.cardDetailClose.addEventListener("click", () => els.cardDetailDialog.close());
    els.cardDetailDialog.addEventListener("click", (event) => {
      if (event.target === els.cardDetailDialog) els.cardDetailDialog.close();
    });
    els.cardDetailDialog.addEventListener("close", () => {
      const opener = cardDetailOpener;
      cardDetailOpener = null;
      if (opener?.isConnected) opener.focus();
    });
    document.addEventListener("click", handleCardClick, true);
    document.addEventListener("dblclick", handleCardDoubleClick);
    document.addEventListener("keydown", handleCardKeydown);
    setupQuickJumpControls();
    setupDeckFitting();
    render();
  });

  function quickJumpScrollTarget(destination, scrollHeight, viewportHeight) {
    const maximum = Math.max(0, scrollHeight - viewportHeight);
    if (destination === "middle") return maximum / 2;
    if (destination === "bottom") return maximum;
    return 0;
  }

  function clampQuickJumpPosition(left, top, width, height, viewportWidth, viewportHeight, margin = 10) {
    const maximumLeft = Math.max(margin, viewportWidth - width - margin);
    const maximumTop = Math.max(margin, viewportHeight - height - margin);
    return {
      left: Math.min(maximumLeft, Math.max(margin, left)),
      top: Math.min(maximumTop, Math.max(margin, top)),
    };
  }

  function setupQuickJumpControls() {
    const controls = els.quickJumpControls;
    if (!controls) return;

    controls.querySelectorAll("[data-quick-jump]").forEach((button) => {
      button.addEventListener("click", (event) => {
        if (quickJumpWasMoved) {
          event.preventDefault();
          quickJumpWasMoved = false;
          return;
        }
        const scroller = document.scrollingElement || document.documentElement;
        const target = quickJumpScrollTarget(button.dataset.quickJump, scroller.scrollHeight, window.innerHeight);
        const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
        window.scrollTo({ top: target, left: 0, behavior });
      });
    });

    controls.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || quickJumpDrag) return;
      const rect = controls.getBoundingClientRect();
      quickJumpDrag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        left: rect.left,
        top: rect.top,
        moved: false,
        captureTarget: event.target,
      };
      quickJumpDrag.captureTarget.setPointerCapture(event.pointerId);
      controls.classList.add("dragging");
    });

    controls.addEventListener("pointermove", (event) => {
      if (!quickJumpDrag || event.pointerId !== quickJumpDrag.pointerId) return;
      const deltaX = event.clientX - quickJumpDrag.startX;
      const deltaY = event.clientY - quickJumpDrag.startY;
      if (!quickJumpDrag.moved && Math.hypot(deltaX, deltaY) < 6) return;
      quickJumpDrag.moved = true;
      event.preventDefault();
      positionQuickJumpControls(quickJumpDrag.left + deltaX, quickJumpDrag.top + deltaY);
    });

    const finishDrag = (event) => {
      if (!quickJumpDrag || event.pointerId !== quickJumpDrag.pointerId) return;
      const moved = quickJumpDrag.moved;
      const captureTarget = quickJumpDrag.captureTarget;
      quickJumpDrag = null;
      controls.classList.remove("dragging");
      if (captureTarget.hasPointerCapture(event.pointerId)) captureTarget.releasePointerCapture(event.pointerId);
      if (moved) {
        quickJumpWasMoved = true;
        setTimeout(() => {
          quickJumpWasMoved = false;
        }, 0);
      }
    };

    controls.addEventListener("pointerup", finishDrag);
    controls.addEventListener("pointercancel", finishDrag);
    window.addEventListener("resize", scheduleQuickJumpClamp);
    window.visualViewport?.addEventListener("resize", scheduleQuickJumpClamp);
  }

  function positionQuickJumpControls(left, top) {
    const controls = els.quickJumpControls;
    if (!controls) return;
    const position = clampQuickJumpPosition(
      left,
      top,
      controls.offsetWidth,
      controls.offsetHeight,
      document.documentElement.clientWidth,
      window.innerHeight
    );
    controls.style.left = `${position.left}px`;
    controls.style.top = `${position.top}px`;
    controls.style.right = "auto";
    quickJumpPositioned = true;
  }

  function scheduleQuickJumpClamp() {
    if (!quickJumpPositioned || !window.matchMedia("(max-width: 720px)").matches) return;
    if (quickJumpResizeRaf) cancelAnimationFrame(quickJumpResizeRaf);
    quickJumpResizeRaf = requestAnimationFrame(() => {
      quickJumpResizeRaf = 0;
      const rect = els.quickJumpControls.getBoundingClientRect();
      positionQuickJumpControls(rect.left, rect.top);
    });
  }

  function setNewGameMenuOpen(open, restoreFocus = false) {
    els.newGameMenu.hidden = !open;
    els.newGameBtn.setAttribute("aria-expanded", String(open));
    if (open) requestAnimationFrame(() => els.setSelect.focus({ preventScroll: true }));
    else if (restoreFocus) setTimeout(() => els.newGameBtn.focus({ preventScroll: true }), 0);
  }

  function applyUiLanguage(language, { persist = true, rerender = true } = {}) {
    uiLanguage = normalizeUiLanguage(language);
    if (persist) saveUiLanguage();
    document.documentElement.lang = uiLanguage === "en" ? "en" : "zh-CN";
    document.body.dataset.language = uiLanguage;

    document.querySelectorAll("[data-ui-en]").forEach((element) => {
      const text = { zh: element.dataset.uiZh || element.dataset.uiEn, en: element.dataset.uiEn };
      element.innerHTML = staticLocalizedHtml(text);
    });
    document.querySelectorAll("option[data-option-en]").forEach((option) => {
      option.textContent = inlineLocalizedText({ zh: option.dataset.optionZh || option.dataset.optionEn, en: option.dataset.optionEn });
    });
    document.querySelectorAll("[data-placeholder-en]").forEach((element) => {
      element.placeholder = primaryLocalizedText({ zh: element.dataset.placeholderZh || element.dataset.placeholderEn, en: element.dataset.placeholderEn });
    });
    document.querySelectorAll("[data-aria-en]").forEach((element) => {
      element.setAttribute("aria-label", inlineLocalizedText({ zh: element.dataset.ariaZh || element.dataset.ariaEn, en: element.dataset.ariaEn }));
    });

    if (els.languageSelect) els.languageSelect.value = uiLanguage;
    if (progressFileMessage && els.progressFileStatus) els.progressFileStatus.textContent = inlineLocalizedText(progressFileMessage);
    if (pendingRestore && els.restoreProgressDialog?.open) populateRestoreSummary(pendingRestore);
    if (rerender && els.deckStack) render();
  }

  function staticLocalizedHtml(value) {
    const text = asBi(value);
    if (uiLanguage === "en") return `<span class="localized-primary" lang="en">${escapeHtml(text.en)}</span>`;
    return `<span class="zh">${escapeHtml(text.zh)}</span><small class="en" lang="en">${escapeHtml(text.en)}</small>`;
  }

  function primaryLocalizedText(value) {
    const text = asBi(value);
    return uiLanguage === "en" ? text.en : text.zh;
  }

  function inlineLocalizedText(value) {
    const text = asBi(value);
    return uiLanguage === "en" ? text.en : `${text.zh} / ${text.en}`;
  }

  function viewCardText(value) {
    const text = asBi(value);
    return inlineLocalizedText(G.bi(`查看 ${text.zh}`, `View ${text.en}`));
  }

  function setProgressFileStatus(message, tone = "") {
    progressFileMessage = asBi(message);
    els.progressFileStatus.textContent = inlineLocalizedText(progressFileMessage);
    els.progressFileStatus.dataset.tone = tone;
  }

  function exportProgressFile() {
    try {
      const exportedAt = new Date().toISOString();
      const json = G.serializeState(state, exportedAt);
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = exportedAt.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z").replace("T", "-");
      link.href = url;
      link.download = `monotheism-turn-${state.turn}-${stamp}.json`;
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      setProgressFileStatus(G.bi("进度 JSON 已导出。", "Progress JSON exported."), "success");
    } catch {
      setProgressFileStatus(G.bi("无法导出当前进度。", "Unable to export progress."), "error");
    }
  }

  async function handleProgressFile() {
    const file = els.progressFileInput.files?.[0];
    els.progressFileInput.value = "";
    if (!file) return;
    if (file.size > MAX_SAVE_FILE_BYTES) {
      setProgressFileStatus(G.bi("文件超过 2 MB，未读取。", "File exceeds 2 MB."), "error");
      return;
    }
    try {
      const parsed = G.deserializeState(await file.text());
      pendingRestore = parsed;
      populateRestoreSummary(parsed);
      setProgressFileStatus(G.bi("进度文件校验通过。", "Save file validated."), "success");
      setNewGameMenuOpen(false);
      els.restoreProgressDialog.showModal();
      requestAnimationFrame(() => els.restoreProgressConfirmBtn.focus({ preventScroll: true }));
    } catch (error) {
      pendingRestore = null;
      setProgressFileStatus(importErrorMessage(error?.code), "error");
    }
  }

  function populateRestoreSummary(parsed) {
    const imported = parsed.state;
    const gods = imported.deck.filter((card) => card.type === "god").length;
    const worshipers = imported.deck.filter((card) => card.type === "worshiper").length;
    els.restoreSummarySet.textContent = inlineLocalizedText(G.bi(G.setLabel(imported.set, "zh"), G.setLabel(imported.set, "en")));
    els.restoreSummaryTurn.textContent = String(imported.turn);
    els.restoreSummaryDeck.textContent = inlineLocalizedText(G.bi(`${imported.deck.length} 张`, `${imported.deck.length} cards`));
    els.restoreSummaryCards.textContent = `${gods} / ${worshipers}`;
    els.restoreSummaryPhase.textContent = inlineLocalizedText(G.bi(restorePhaseLabel(imported, "zh"), restorePhaseLabel(imported, "en")));
    els.restoreSummaryTime.textContent = new Date(parsed.exportedAt).toLocaleString(uiLanguage === "en" ? "en-US" : "zh-CN", { hour12: false });
  }

  function restorePhaseLabel(imported, locale) {
    if (imported.result) {
      if (imported.result.type === "win") return locale === "en" ? "Victory" : "胜利";
      return locale === "en" ? "Defeat" : "失败";
    }
    if (imported.pending?.kind === "step") return locale === "en" ? "Resolution" : "逐步结算";
    if (imported.pending?.kind === "submerge") return locale === "en" ? "Submerge" : "下潜";
    if (imported.pending) return locale === "en" ? "Awaiting choice" : "等待选择";
    return locale === "en" ? "Preparing action" : "准备行动";
  }

  function importErrorMessage(code) {
    const messages = {
      INVALID_JSON: G.bi("JSON 文件格式错误。", "Invalid JSON file."),
      INVALID_FORMAT: G.bi("这不是 Monotheism 进度文件。", "Not a Monotheism save file."),
      UNSUPPORTED_FORMAT_VERSION: G.bi("不支持此进度文件版本。", "Unsupported save-file version."),
      INCOMPATIBLE_GAME_VERSION: G.bi("进度来自不兼容的游戏版本。", "Incompatible game version."),
      DUPLICATE_UID: G.bi("进度中存在重复卡牌。", "Duplicate cards in save."),
      UNKNOWN_CARD: G.bi("进度中存在未知卡牌。", "Unknown card in save."),
      INVALID_STATE: G.bi("进度数据不完整或已损坏。", "Save data is incomplete or damaged."),
    };
    return messages[code] || G.bi("无法恢复此进度文件。", "Unable to restore this save file.");
  }

  async function confirmProgressRestore() {
    const restore = pendingRestore;
    if (!restore) return;
    pendingRestore = null;
    els.restoreProgressDialog.close();
    Motion?.cancel?.();
    clearQueuedUndo();
    selectedSubmergeCount = null;
    resetEffectSelection();
    const changed = await transitionState(() => {
      G.saveState(restore.state);
      return restore.state;
    }, { type: "restore" });
    if (!changed) return;
    els.setSelect.value = state.set;
    els.seedInput.value = state.seed;
    seedEdited = false;
    setProgressFileStatus(G.bi("进度已恢复。", "Progress restored."), "success");
  }

  function render(options = {}) {
    syncSubmergeSelection();
    syncEffectSelection();
    document.body.dataset.phase = state.result?.type || state.phase;
    renderStatus();
    renderCards();
    renderActionZone();
    renderLists();
    renderLog();
    scheduleFitDeckGrid();
    if (!options.deferFocus) focusResolutionTarget();
  }

  async function transitionState(mutate, action = {}, trigger = null) {
    if (stepBusy) return false;
    stepBusy = true;
    let stateCommitted = false;
    try {
      document.body.classList.add("game-interaction-locked");
      setTransitionTriggerBusy(trigger, true);
      let before = null;
      try {
        before = Motion?.capture(els.deckStack, state) || null;
      } catch (error) {
        console.warn("Card motion snapshot failed; continuing without animation.", error);
      }
      const nextState = mutate();
      if (nextState) state = nextState;
      stateCommitted = true;
      render({ deferFocus: true });
      fitDeckGrid();
      try {
        const after = Motion?.capture(els.deckStack, state);
        if (Motion && before && after) await Motion.play(before, after, action);
      } catch (error) {
        console.warn("Card motion failed; state change was still applied.", error);
        cancelMotionSafely();
      }
      return true;
    } catch (error) {
      console.error("Game transition failed; restoring the current interaction state.", error);
      cancelMotionSafely();
      try {
        render({ deferFocus: true });
        fitDeckGrid();
      } catch (renderError) {
        console.error("Game transition recovery render failed.", renderError);
      }
      return stateCommitted;
    } finally {
      cancelMotionSafely();
      stepBusy = false;
      document.body.classList.remove("game-interaction-locked");
      setTransitionTriggerBusy(trigger, false);
      const nextButton = els.choices?.querySelector("[data-next-step]");
      setTransitionTriggerBusy(nextButton, false);
      focusResolutionTarget();
      if (nextButton) requestAnimationFrame(() => nextButton.focus({ preventScroll: true }));
      if (undoQueued && action.type !== "undo") queueMicrotask(performUndo);
    }
  }

  function setTransitionTriggerBusy(button, busy) {
    if (!button) return;
    try {
      button.disabled = busy;
      if (busy) button.setAttribute("aria-busy", "true");
      else button.removeAttribute("aria-busy");
    } catch (error) {
      console.warn("Unable to update transition control state.", error);
    }
  }

  function cancelMotionSafely() {
    try {
      Motion?.cancel?.();
    } catch (error) {
      console.warn("Unable to fully clean up card motion.", error);
    }
  }

  function requestUndo() {
    if (!state.undo.length || undoInProgress) return;
    selectedSubmergeCount = null;
    resetEffectSelection();
    if (stepBusy) {
      if (undoQueued) return;
      undoQueued = true;
      els.undoBtn.classList.add("undo-queued");
      els.undoBtn.setAttribute("aria-busy", "true");
      Motion?.cancel?.();
      return;
    }
    void performUndo();
  }

  async function performUndo() {
    if (undoInProgress || !state.undo.length) {
      clearQueuedUndo();
      return;
    }
    undoInProgress = true;
    clearQueuedUndo();
    try {
      await transitionState(() => {
        const previous = G.undo(state);
        G.saveState(previous);
        return previous;
      }, { type: "undo" });
    } finally {
      undoInProgress = false;
    }
  }

  function clearQueuedUndo() {
    undoQueued = false;
    els.undoBtn?.classList.remove("undo-queued");
    els.undoBtn?.removeAttribute("aria-busy");
  }

  function renderStatus() {
    els.deckCount.textContent = state.deck.length;
    els.godCount.textContent = state.deck.filter((c) => c.type === "god").length;
    els.worshiperCount.textContent = state.deck.filter((c) => c.type === "worshiper").length;
    els.turn.textContent = state.turn;
    els.undoBtn.disabled = !state.undo.length;

    if (state.result) {
      const prefix = state.result.type === "win" ? G.bi("胜利", "Victory") : G.bi("失败", "Defeat");
      const message = asBi(state.result.message);
      els.result.hidden = false;
      els.result.className = `result ${state.result.type}`;
      els.result.innerHTML = biHtml(G.bi(`${prefix.zh}：${message.zh}`, `${prefix.en}: ${message.en}`));
    } else {
      els.result.hidden = true;
    }
  }

  function renderCards() {
    els.topCard.innerHTML = "";
    els.deckStack.innerHTML = state.deck.length ? state.deck.map((card, i) => `
      <li class="hand-card" style="--i:${i}">
        ${cardFigure(card, false)}
      </li>`).join("") : `<li class="empty">${biHtml(G.bi("牌堆为空", "The deck is empty"))}</li>`;
  }

  function cardFigure(card, large) {
    const position = state.deck.findIndex((c) => c.uid === card.uid);
    const context = { position, peekUids: state.pending?.peekUids || [] };
    const titleContext = large ? context : { peekUids: context.peekUids };
    const title = G.publicCardBi(card, titleContext);
    const nums = G.publicNumbers(card, context);
    const aspects = G.publicAspects(card, context);
    const imageClass = G.publicCardRotated(card, context) ? "card-image-rotated" : "";
    const meta = card.type === "worshiper"
      ? G.bi(`生命值 ${card.hp}/${card.maxHp}`, `HP ${card.hp}/${card.maxHp}`)
      : card.veiled
        ? G.bi("遮蔽", "Veiled")
        : G.bi(`${nums.join(" / ") || "-"} ${aspects.map(icon).join(" ")}`, `${nums.join(" / ") || "-"} ${aspects.map(icon).join(" ")}`);
    const positionNumber = position + 1;
    const positionLabel = inlineLocalizedText(G.bi(`位置 ${positionNumber}`, `Position ${positionNumber}`));
    const positionBadge = large ? "" : `<span class="card-position" title="${escapeHtml(positionLabel)}" aria-label="${escapeHtml(positionLabel)}">${positionNumber}</span>`;
    const stepClass = state.pending?.kind === "step"
      ? card.uid === state.pending.sourceUid ? " step-source"
        : card.uid === state.pending.targetUid ? " step-target"
          : state.pending.focusUids?.includes(card.uid) ? " step-focus" : ""
      : "";
    const submergeClass = submergeCardClass(position);
    return `
      <figure class="card ${large ? "large" : ""}${card.transformed ? " transformed" : ""}${card.veiled ? " veiled" : ""}${stepClass}${submergeClass}" data-card-uid="${escapeHtml(card.uid)}" role="button" tabindex="0" aria-label="${escapeHtml(viewCardText(title))}" title="${escapeHtml(inlineLocalizedText(title))}">
        <img class="${imageClass}" src="${G.publicCardAsset(card, context)}" alt="${escapeHtml(inlineLocalizedText(title))}" draggable="false">
        <figcaption>${positionBadge}<span class="card-copy">${biHtml(title, "card-name")}${biHtml(meta, "card-meta")}</span></figcaption>
      </figure>`;
  }

  function submergeCardClass(position) {
    const submerge = state.pending?.kind === "submerge" ? state.pending : null;
    if (!submerge || position < 0) return "";
    const counts = submergeCounts(submerge);
    const previewCount = selectedSubmergeCount || counts[counts.length - 1] || 0;
    if (position >= previewCount) return "";
    const active = selectedSubmergeCount !== null && position < selectedSubmergeCount;
    return `${active ? " submerge-choice" : " submerge-card-preview"}${position === 0 ? " submerge-origin" : ""}`;
  }

  function renderActionZone() {
    const pending = state.pending;
    const submerge = pending?.kind === "submerge" ? pending : null;
    els.choices.classList.toggle("resolution-choices", pending?.kind === "step");
    renderSubmergeCountButtons(submerge);

    if (!pending) {
      els.actionTitle.innerHTML = biHtml(G.bi("当前操作", "Current action"));
      els.submergeHint.innerHTML = biHtml(G.bi("正在准备下一阶段", "Preparing the next phase"), "compact");
      els.choices.hidden = true;
      els.choices.innerHTML = "";
      els.submergePreview.hidden = true;
      els.submergePreview.innerHTML = "";
      return;
    }

    if (pending.kind === "step") {
      renderResolutionStep(pending);
      return;
    }

    if (!submerge) {
      renderEffectChoices(pending);
      return;
    }

    els.actionTitle.innerHTML = biHtml(G.bi("下潜预览", "Submerge preview"));
    els.choices.hidden = true;
    els.choices.innerHTML = "";
    els.submergePreview.hidden = true;
    els.submergePreview.innerHTML = "";
    const counts = submergeCounts(submerge);
    const previewCount = selectedSubmergeCount || counts[counts.length - 1] || 0;

    if (selectedSubmergeCount === null) {
      els.submergeHint.innerHTML = biHtml(G.bi(
        `选择下潜张数；牌堆会高亮前 ${previewCount} 张`,
        `Choose a submerge count; the first ${previewCount} cards will highlight`
      ), "compact");
      return;
    }

    els.submergeHint.innerHTML = biHtml(G.bi(
      `下潜 ${selectedSubmergeCount} 张；点击主牌堆高亮位置放置原顶牌`,
      `Submerge ${selectedSubmergeCount}; click a highlighted deck position for the original top card`
    ), "compact");
  }

  function renderSubmergeCountButtons(pending) {
    const counts = pending ? submergeCounts(pending) : [];
    const slots = Array.from({ length: 3 }, (_, index) => counts[index] ?? null);
    els.submergeCounts.innerHTML = slots.map((count) => {
      const selected = count !== null && count === selectedSubmergeCount;
      const label = count === null
        ? inlineLocalizedText(G.bi("无可用下潜数字", "No available submerge value"))
        : inlineLocalizedText(G.bi(`下潜 ${count} 张`, `Submerge ${count} cards`));
      return `<button type="button" class="submerge-count${selected ? " selected" : ""}" ${count === null ? "disabled" : `data-submerge-count="${count}"`} aria-label="${escapeHtml(label)}" aria-pressed="${selected}">${count ?? "—"}</button>`;
    }).join("");
    els.submergeCounts.querySelectorAll("[data-submerge-count]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedSubmergeCount = Number(btn.dataset.submergeCount);
        render();
      });
    });
  }

  function renderEffectChoices(pending) {
    els.actionTitle.innerHTML = biHtml(G.bi("当前选择", "Current choice"));
    els.submergeHint.innerHTML = biHtml(G.bi("请完成牌效选择", "Complete the card-effect choice"), "compact");
    els.submergePreview.hidden = true;
    els.submergePreview.innerHTML = "";
    els.choices.hidden = false;

    const visualChoice = visualChoiceModel(pending);
    if (visualChoice) {
      renderVisualChoice(visualChoice);
      return;
    }

    els.choices.innerHTML = `
      <p>${biHtml(pending.prompt)}</p>
      <div class="choice-grid">
        ${pending.options.map((opt, i) => `<button class="choice" data-choice="${i}">${biHtml(opt.label)}</button>`).join("")}
      </div>`;
    els.choices.querySelectorAll("[data-choice]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await transitionState(() => G.choose(state, Number(btn.dataset.choice)), { type: "choice" });
      });
    });
  }

  function renderVisualChoice(model) {
    if (model.type === "multi") {
      renderMultiCardChoice(model);
      return;
    }
    if (model.type === "pairs") {
      renderPairCardChoice(model);
      return;
    }
    renderCardActionChoice(model);
  }

  function renderMultiCardChoice(model) {
    const selectedCount = selectedEffectUids.length;
    const validCount = model.allowedCounts.includes(selectedCount);
    const countText = model.min === model.max
      ? G.bi(`已选择 ${selectedCount}/${model.max} 张`, `Selected ${selectedCount}/${model.max} cards`)
      : G.bi(`已选择 ${selectedCount} 张，可选 ${model.allowedCounts.join(" / ")} 张`, `Selected ${selectedCount}; choose ${model.allowedCounts.join(" / ")} cards`);
    els.choices.innerHTML = `
      <div class="card-picker">
        <p>${biHtml(model.prompt)}</p>
        <div class="card-picker-bar">
          ${biHtml(countText, "picker-count")}
          <button type="button" class="card-pick-confirm primary" data-confirm-selection ${validCount ? "" : "disabled"}>${biHtml(G.bi("确认", "Confirm"))}</button>
        </div>
        <div class="card-pick-grid multi">
          ${model.cards.map((card) => cardChoiceButton(card, {
            selected: selectedEffectUids.includes(card.uid),
            disabled: !selectedEffectUids.includes(card.uid) && selectedCount >= model.max,
            uid: card.uid,
            action: selectedEffectUids.includes(card.uid) ? G.bi("已选择", "Selected") : G.bi("选择", "Select"),
          })).join("")}
        </div>
      </div>`;
    els.choices.querySelectorAll("[data-pick-uid]").forEach((btn) => {
      btn.addEventListener("click", () => toggleEffectUid(btn.dataset.pickUid, model.max));
    });
    const confirm = els.choices.querySelector("[data-confirm-selection]");
    confirm?.addEventListener("click", async () => {
      const optionIndex = optionIndexForUidSet(model.pending, selectedEffectUids);
      if (optionIndex < 0) return;
      resetEffectSelection();
      await transitionState(() => G.choose(state, optionIndex), { type: "choice" });
    });
  }

  function renderPairCardChoice(model) {
    els.choices.innerHTML = `
      <div class="card-picker">
        <p>${biHtml(model.prompt)}</p>
        <div class="card-pair-grid">
          ${model.options.map((option) => `
            <button type="button" class="card-pair-option" data-choice="${option.index}" aria-label="${escapeHtml(inlineLocalizedText(option.label))}">
              <span class="pair-cards">${option.cards.map((card) => cardChoiceFigure(card)).join("")}</span>
              ${biHtml(G.bi("查看这对", "Peek this pair"), "card-action-label")}
            </button>`).join("")}
        </div>
      </div>`;
    els.choices.querySelectorAll("[data-choice]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await transitionState(() => G.choose(state, Number(btn.dataset.choice)), { type: "choice" });
      });
    });
  }

  function renderCardActionChoice(model) {
    els.choices.innerHTML = `
      <div class="card-picker">
        <p>${biHtml(model.prompt)}</p>
        ${model.utilityOptions.length ? `<div class="choice-grid utility">${model.utilityOptions.map((option) => `<button class="choice" data-choice="${option.index}">${biHtml(option.label)}</button>`).join("")}</div>` : ""}
        <div class="card-pick-grid">
          ${model.groups.map((group) => group.options.length === 1 ? cardActionSingleButton(group) : `
            <div class="card-action-option multi-action">
              ${cardChoiceFigure(group.card)}
              <div class="card-action-buttons">
                ${group.options.map((option) => `<button type="button" class="card-action-button" data-choice="${option.index}">${biHtml(option.action)}</button>`).join("")}
              </div>
            </div>`).join("")}
        </div>
      </div>`;
    els.choices.querySelectorAll("[data-choice]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        resetEffectSelection();
        await transitionState(() => G.choose(state, Number(btn.dataset.choice)), { type: "choice" });
      });
    });
  }

  function cardChoiceButton(card, opts) {
    const selected = opts.selected ? " selected" : "";
    return `<button type="button" class="card-choice-button${selected}" data-pick-uid="${escapeHtml(opts.uid)}" aria-pressed="${opts.selected}" ${opts.disabled ? "disabled" : ""}>
      ${cardChoiceFigure(card)}
      ${biHtml(opts.action, "card-action-label")}
    </button>`;
  }

  function cardActionSingleButton(group) {
    const option = group.options[0];
    return `<button type="button" class="card-action-option single-action" data-choice="${option.index}">
      ${cardChoiceFigure(group.card)}
      ${biHtml(option.action, "card-action-label")}
    </button>`;
  }

  function cardChoiceFigure(card) {
    const position = state.deck.findIndex((candidate) => candidate.uid === card.uid);
    const context = { position, peekUids: state.pending?.peekUids || [] };
    const title = G.publicCardBi(card, context);
    const imageClass = G.publicCardRotated(card, context) ? "card-image-rotated" : "";
    const badge = position >= 0 ? `<span class="pick-position">${position + 1}</span>` : "";
    return `<span class="action-card-figure" data-card-uid="${escapeHtml(card.uid)}" title="${escapeHtml(inlineLocalizedText(title))}">
      <img class="${imageClass}" src="${G.publicCardAsset(card, context)}" alt="${escapeHtml(inlineLocalizedText(title))}" draggable="false">
      <span class="action-card-caption">${badge}${biHtml(title, "action-card-name")}</span>
    </span>`;
  }

  function visualChoiceModel(pending) {
    if (!pending?.options?.length) return null;
    return multiCardChoiceModel(pending)
      || pairCardChoiceModel(pending)
      || cardActionChoiceModel(pending);
  }

  function multiCardChoiceModel(pending) {
    const multiKinds = new Set(["god11", "god12t", "god18Reveal", "god25Void", "god29void"]);
    if (!multiKinds.has(pending.kind)) return null;
    const uidOptions = pending.options
      .map((option, index) => ({ index, uids: option.payload?.uids || [] }))
      .filter((option) => option.uids.length);
    if (!uidOptions.length || uidOptions.length !== pending.options.length) return null;
    const allowedCounts = Array.from(new Set(uidOptions.map((option) => option.uids.length))).sort((a, b) => a - b);
    const cards = cardsFromUids(unique(uidOptions.flatMap((option) => option.uids)));
    if (!cards.length) return null;
    return {
      type: "multi",
      pending,
      prompt: pending.prompt,
      cards,
      allowedCounts,
      min: allowedCounts[0],
      max: allowedCounts[allowedCounts.length - 1],
      key: effectChoiceKey(pending),
    };
  }

  function pairCardChoiceModel(pending) {
    if (pending.kind !== "god18") return null;
    const options = pending.options.map((option, index) => {
      const cards = cardsFromUids(option.payload?.pairUids || []);
      return cards.length ? { index, cards, label: asBi(option.label) } : null;
    }).filter(Boolean);
    return options.length ? { type: "pairs", prompt: pending.prompt, options } : null;
  }

  function cardActionChoiceModel(pending) {
    const utilityOptions = [];
    const grouped = new Map();
    pending.options.forEach((option, index) => {
      const uid = optionCardUid(pending.kind, option);
      const card = uid ? cardByUid(uid) : null;
      if (!card) {
        utilityOptions.push({ index, label: option.label });
        return;
      }
      if (!grouped.has(uid)) grouped.set(uid, { card, options: [] });
      grouped.get(uid).options.push({ index, action: optionActionLabel(pending.kind, option) });
    });
    const groups = Array.from(grouped.values());
    if (!groups.length) return null;
    return { type: "actions", prompt: pending.prompt, utilityOptions, groups };
  }

  function optionCardUid(kind, option) {
    const payload = option.payload || {};
    if (kind === "pretenderProxy") return payload.proxyUid || null;
    if (kind === "god20") return payload.worshiperUid || null;
    if (kind === "poetPeek") return payload.targetUid || null;
    if (kind === "god28Move") return payload.uid || null;
    if (payload.uid) return payload.uid;
    if (payload.sourceUid && !["god8Consume", "poetConsume"].includes(kind)) return payload.sourceUid;
    if (payload.targetUid) return payload.targetUid;
    if (payload.sourceUid) return payload.sourceUid;
    if (payload.worshiperUid) return payload.worshiperUid;
    return null;
  }

  function optionActionLabel(kind, option) {
    const payload = option.payload || {};
    const labels = {
      god5: G.bi("吞噬", "Consume"),
      god5t: G.bi("吞噬", "Consume"),
      god6: G.bi("祝福", "Bless"),
      god8: G.bi("遮蔽", "Veil"),
      god8Consume: G.bi("执行吞噬", "Consume"),
      god10: G.bi("吞噬相邻牌", "Consume adjacent"),
      god10Worshiper: G.bi("移到顶部", "Move top"),
      god14: G.bi("移到顶部", "Move top"),
      god15: G.bi("吞噬", "Consume"),
      god15t: G.bi("吞噬相邻牌", "Consume adjacent"),
      god16Bless: G.bi("祝福", "Bless"),
      god18Consume: G.bi("吞噬相邻牌", "Consume adjacent"),
      god20Consume: G.bi("吞噬", "Consume"),
      god23t: G.bi("吞噬相邻牌", "Consume adjacent"),
      god24: G.bi("吞噬", "Consume"),
      god25: G.bi("移到下方", "Move below"),
      god29: G.bi("吞噬", "Consume"),
      haruspex4: G.bi("吞噬相邻神", "Consume adjacent gods"),
      poetVeil: G.bi("遮蔽", "Veil"),
      poetConsume: G.bi("执行吞噬", "Consume"),
      pretenderProxy: G.bi("视为皈依者", "Treat as worshiper"),
      spirit: G.bi("交换", "Exchange"),
    };
    if (kind === "god20") return payload.side === "above" ? G.bi("上方", "Above") : G.bi("下方", "Below");
    if (kind === "god28Move") return payload.to === "top" ? G.bi("顶部", "Top") : G.bi("底部", "Bottom");
    if (kind === "poetPeek") return payload.unveil ? G.bi("查看并揭示", "Peek + unveil") : G.bi("只查看", "Peek");
    return labels[kind] || option.label;
  }

  function syncEffectSelection() {
    const model = multiCardChoiceModel(state.pending);
    if (!model) {
      resetEffectSelection();
      return;
    }
    if (effectSelectionKey !== model.key) {
      selectedEffectUids = [];
      effectSelectionKey = model.key;
      return;
    }
    const allowed = new Set(model.cards.map((card) => card.uid));
    selectedEffectUids = selectedEffectUids.filter((uid) => allowed.has(uid));
  }

  function resetEffectSelection() {
    selectedEffectUids = [];
    effectSelectionKey = "";
  }

  function toggleEffectUid(uid, max) {
    if (selectedEffectUids.includes(uid)) {
      selectedEffectUids = selectedEffectUids.filter((candidate) => candidate !== uid);
    } else if (selectedEffectUids.length < max) {
      selectedEffectUids = selectedEffectUids.concat(uid);
    }
    render();
  }

  function optionIndexForUidSet(pending, uids) {
    const selected = uidSetKey(uids);
    return pending.options.findIndex((option) => uidSetKey(option.payload?.uids || []) === selected);
  }

  function effectChoiceKey(pending) {
    return `${pending?.kind || ""}|${(pending?.options || []).map((option) => JSON.stringify(option.payload || {})).join("|")}`;
  }

  function uidSetKey(uids) {
    return uids.slice().sort().join("|");
  }

  function cardsFromUids(uids) {
    return unique(uids)
      .map((uid) => cardByUid(uid))
      .filter(Boolean)
      .sort((a, b) => state.deck.findIndex((card) => card.uid === a.uid) - state.deck.findIndex((card) => card.uid === b.uid));
  }

  function cardByUid(uid) {
    return state.deck.find((card) => card.uid === uid) || state.consumed.find((card) => card.uid === uid);
  }

  function renderResolutionStep(pending) {
    els.actionTitle.innerHTML = biHtml(G.bi("结算步骤", "Resolution step"));
    els.submergeHint.innerHTML = biHtml(G.bi(`步骤 ${state.resolution?.stepIndex + 1 || 1}`, `Step ${state.resolution?.stepIndex + 1 || 1}`), "compact");
    els.submergePreview.hidden = true;
    els.submergePreview.innerHTML = "";
    els.choices.hidden = false;
    els.choices.innerHTML = `
      <div class="resolution-step">
        ${resolutionEffectPanelHtml(pending)}
        <button type="button" class="next-step primary" data-next-step>${biHtml(pending.prompt || pending.buttonLabel || G.bi("下一步", "Next"))}</button>
      </div>`;
    const button = els.choices.querySelector("[data-next-step]");
    setTransitionTriggerBusy(button, stepBusy);
    button.addEventListener("click", async () => {
      if (stepBusy || button.disabled) return;
      const step = state.resolution?.queue?.[0] || { type: state.pending?.stepType || "step" };
      await transitionState(() => G.next(state), step, button);
    });
    button.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      button.click();
    });
    if (!stepBusy) requestAnimationFrame(() => button.focus({ preventScroll: true }));
  }

  function resolutionEffectPanelHtml(pending) {
    const uid = pending.sourceUid || state.resolution?.actorUid || state.deck[0]?.uid;
    const card = uid ? cardByUid(uid) : state.deck[0];
    if (!card) {
      return `<section class="resolution-effect-panel"><p class="quiet">${biHtml(G.bi("没有可显示的牌效。", "No card effect to display."))}</p></section>`;
    }

    if (card.type === "god" && card.veiled) {
      return `
        <section class="resolution-effect-panel">
          <header class="resolution-effect-header">
            ${biHtml(G.bi("遮蔽神", "Veiled god"), "resolution-effect-title")}
          </header>
          <div class="resolution-effect-list">
            <p class="quiet">${biHtml(G.bi("揭示后显示牌效。", "The card effect will appear after this god is unveiled."))}</p>
          </div>
        </section>`;
    }

    const position = state.deck.findIndex((candidate) => candidate.uid === card.uid);
    const context = { position: position >= 0 ? position : undefined, reveal: true };
    const title = G.publicCardBi(card, context);

    if (card.type === "god") {
      const def = G.GODS[card.id];
      return `
        <section class="resolution-effect-panel">
          <header class="resolution-effect-header">
            ${biHtml(title, "resolution-effect-title")}
          </header>
          <div class="resolution-effect-list">
            ${resolutionEffectCardHtml(G.bi("转化前", "Before transformation"), def.text)}
            ${def.transformedText ? resolutionEffectCardHtml(G.bi("转化后", "After transformation"), def.transformedText) : ""}
          </div>
        </section>`;
    }

    const def = G.WORSHIPERS[card.kind];
    return `
      <section class="resolution-effect-panel">
        <header class="resolution-effect-header">
          ${biHtml(title, "resolution-effect-title")}
          <p class="resolution-effect-meta">${biHtml(G.bi(`生命值 ${card.hp}/${card.maxHp}`, `HP ${card.hp}/${card.maxHp}`), "compact")}</p>
        </header>
        <div class="resolution-effect-list">
          ${worshiperEffectGroups(def)
            .map((group) => resolutionEffectCardHtml(
              G.bi(`${group.hp.join(" / ")} 生命值`, `${group.hp.join(" / ")} HP`),
              group.text
            ))
            .join("")}
        </div>
      </section>`;
  }

  function resolutionEffectCardHtml(title, text) {
    return `
      <section class="resolution-effect-card">
        ${biHtml(title, "resolution-effect-card-title")}
        ${biHtml(text, "resolution-effect-text")}
      </section>`;
  }

  function focusResolutionTarget() {
    if (state.pending?.kind !== "step") return;
    requestAnimationFrame(() => {
      const target = document.querySelector(".deck-stack .step-target, .deck-stack .step-focus");
      target?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    });
  }

  function setupDeckFitting() {
    const host = els.deckStack.closest(".hand-zone");
    if (window.ResizeObserver && host) {
      deckResizeObserver = new ResizeObserver(scheduleFitDeckGrid);
      deckResizeObserver.observe(host);
    } else {
      window.addEventListener("resize", scheduleFitDeckGrid);
    }
  }

  function scheduleFitDeckGrid() {
    if (deckFitRaf) cancelAnimationFrame(deckFitRaf);
    deckFitRaf = requestAnimationFrame(() => {
      deckFitRaf = 0;
      fitDeckGrid();
    });
  }

  function calculateDeckFit(count, availableWidth, availableHeight) {
    const captionHeight = 38;
    const minCardWidth = 42;
    const maxCardWidth = 150;
    let best = null;
    const minColumns = Math.min(count, 4);
    const maxColumns = Math.min(count, 12);
    for (let columns = minColumns; columns <= maxColumns; columns += 1) {
      const rows = Math.ceil(count / columns);
      const gap = Math.max(5, Math.min(10, Math.floor(Math.min(availableWidth / 120, availableHeight / 90))));
      const widthBySpace = (availableWidth - gap * (columns - 1)) / columns;
      const widthByHeight = (availableHeight - gap * (rows - 1) - rows * captionHeight) / (rows * 1.4);
      const cardWidth = Math.min(maxCardWidth, widthBySpace, widthByHeight);
      if (cardWidth < minCardWidth) continue;
      const score = cardWidth * 100 - rows;
      if (!best || score > best.score) best = { columns, rows, gap, cardWidth, score };
    }

    if (!best) {
      const columns = Math.min(count, 6);
      const rows = Math.ceil(count / columns);
      const gap = 5;
      const widthBySpace = (availableWidth - gap * (columns - 1)) / columns;
      const widthByHeight = (availableHeight - gap * (rows - 1) - rows * captionHeight) / (rows * 1.4);
      best = {
        columns,
        rows,
        gap,
        cardWidth: Math.max(minCardWidth, Math.min(maxCardWidth, widthBySpace, widthByHeight)),
      };
    }
    return { ...best, minCardWidth, maxCardWidth };
  }

  function fitDeckGrid() {
    if (!els.deckStack || !state.deck.length) return;
    const host = els.deckStack.closest(".hand-zone");
    const desktop = window.matchMedia("(min-width: 1051px)").matches;
    if (!host || !desktop) {
      els.deckStack.style.removeProperty("--deck-columns");
      els.deckStack.style.removeProperty("--deck-card-width");
      els.deckStack.style.removeProperty("--deck-gap");
      els.deckStack.style.removeProperty("--deck-safe-pad");
      return;
    }

    const safePad = state.pending?.kind === "submerge" ? 16 : 4;
    els.deckStack.style.setProperty("--deck-safe-pad", `${safePad}px`);

    const availableWidth = Math.max(0, host.clientWidth - safePad * 2 - 4);
    const availableHeight = Math.max(0, host.clientHeight - safePad * 2 - 4);
    if (!availableWidth || !availableHeight) return;

    const best = calculateDeckFit(state.deck.length, availableWidth, availableHeight);
    const applyFit = (columns, cardWidth, gap) => {
      els.deckStack.style.setProperty("--deck-columns", String(columns));
      els.deckStack.style.setProperty("--deck-card-width", `${Math.floor(cardWidth)}px`);
      els.deckStack.style.setProperty("--deck-gap", `${gap}px`);
    };

    let fittedWidth = Math.floor(best.cardWidth);
    applyFit(best.columns, fittedWidth, best.gap);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const hostRect = host.getBoundingClientRect();
      const deckRect = els.deckStack.getBoundingClientRect();
      const widthScale = (hostRect.width - 2) / Math.max(deckRect.width, 1);
      const heightScale = (hostRect.height - 2) / Math.max(deckRect.height, 1);
      const scale = Math.min(widthScale, heightScale);
      if (scale >= 1 || fittedWidth <= best.minCardWidth) break;
      const nextWidth = Math.max(best.minCardWidth, Math.floor(fittedWidth * scale) - 1);
      fittedWidth = Math.min(fittedWidth - 1, nextWidth);
      applyFit(best.columns, fittedWidth, best.gap);
    }
  }

  function cardThumb(card, position) {
    const context = { position, peekUids: state.pending?.peekUids || [] };
    const title = G.publicCardBi(card, context);
    const imageClass = G.publicCardRotated(card, context) ? "card-image-rotated" : "";
    return `<img class="${imageClass}" data-card-uid="${escapeHtml(card.uid)}" src="${G.publicCardAsset(card, context)}" alt="${escapeHtml(inlineLocalizedText(title))}" draggable="false">${biHtml(title, "thumb-name")}`;
  }

  function submergeCounts(pending) {
    return Array.from(new Set(pending.options.map((option) => option.payload.count))).sort((a, b) => a - b);
  }

  function syncSubmergeSelection() {
    if (state.pending?.kind !== "submerge") {
      selectedSubmergeCount = null;
      return;
    }
    if (selectedSubmergeCount !== null && !submergeCounts(state.pending).includes(selectedSubmergeCount)) {
      selectedSubmergeCount = null;
    }
  }

  async function chooseSubmergePosition(topPos) {
    const optionIndex = state.pending?.options.findIndex((option) =>
      option.payload.count === selectedSubmergeCount && option.payload.topPos === topPos
    ) ?? -1;
    if (optionIndex < 0) return;
    selectedSubmergeCount = null;
    await transitionState(() => G.choose(state, optionIndex), { type: "choice" });
  }

  function renderLists() {
    const worshipers = state.deck.filter((c) => c.type === "worshiper");
    els.worshiperSummaryCount.textContent = worshipers.length;
    els.worshiperSummaryDetail.textContent = worshipers.length
      ? primaryLocalizedText(G.publicCardBi(worshipers[0]))
      : inlineLocalizedText(G.bi("无存活", "None alive"));
    els.worshipers.innerHTML = worshipers.length
      ? worshipers.map((w) => {
          const title = G.publicCardBi(w);
          return `<li>
            <img class="${G.publicCardRotated(w) ? "card-image-rotated" : ""}" data-card-uid="${escapeHtml(w.uid)}" role="button" tabindex="0" src="${G.publicCardAsset(w)}" alt="${escapeHtml(viewCardText(title))}">
            <div>${biHtml(title, "worshiper-name")}<meter min="0" max="${w.maxHp}" value="${w.hp}"></meter>${biHtml(G.bi(`生命值 ${w.hp}/${w.maxHp}`, `HP ${w.hp}/${w.maxHp}`), "hp")}</div>
          </li>`;
        }).join("")
      : `<li class="quiet">${biHtml(G.bi("没有存活的皈依者", "No surviving worshipers"))}</li>`;

    els.consumedCount.textContent = state.consumed.length;
    els.consumedSummaryDetail.textContent = state.consumed.length
      ? inlineLocalizedText(G.bi(`${state.consumed.length} 张`, `${state.consumed.length} cards`))
      : inlineLocalizedText(G.bi("暂无", "None"));
    els.consumed.innerHTML = state.consumed.length
      ? state.consumed.map((card) => {
          const hidden = card.type === "god" && card.veiled;
          const title = hidden ? G.bi("未知遮蔽神", "Unknown veiled god") : G.publicCardBi(card);
          const by = card.by === "void"
            ? G.bi("由虚空吞噬", "Consumed by the void")
            : card.by === "unknown"
              ? G.bi("吞噬来源未知", "Unknown source")
              : G.bi("由神祇吞噬", "Consumed by a god");
          return `<li class="consumed-card${hidden ? " hidden-card" : ""}">
            <img class="${G.publicCardRotated(card) ? "card-image-rotated" : ""}" data-card-uid="${escapeHtml(card.uid)}" role="button" tabindex="0" src="${G.publicCardAsset(card)}" alt="${escapeHtml(viewCardText(title))}">
            ${biHtml(title, "consumed-name")}${biHtml(by, "consumed-by")}
          </li>`;
        }).join("")
      : `<li class="quiet">${biHtml(G.bi("尚无已吞噬牌", "No consumed cards"))}</li>`;
  }

  function renderLog() {
    els.logSummaryCount.textContent = state.log.length;
    els.logSummaryDetail.textContent = state.log.length
      ? primaryLocalizedText(state.log[0].message)
      : inlineLocalizedText(G.bi("暂无", "None"));
    els.log.innerHTML = state.log.length
      ? state.log.map((entry) => `<li><b>${entry.turn}</b>${biHtml(entry.message)}</li>`).join("")
      : `<li class="quiet">${biHtml(G.bi("日志为空", "The log is empty"))}</li>`;
  }

  function handleCardClick(event) {
    const trigger = event.target.closest?.("[data-card-uid]");
    if (!trigger) return;
    const infoDialog = trigger.closest(".info-dialog");
    const insidePlacement = !!trigger.closest(".preview-placement");
    const insidePicker = !!trigger.closest(".card-picker");
    if (insidePlacement) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (insidePicker) return;
    event.preventDefault();
    event.stopPropagation();
    if (!infoDialog && chooseSubmergeFromCard(trigger.dataset.cardUid)) return;
    const opener = infoDialog?.open ? infoDialogOpener : trigger;
    if (infoDialog?.open) infoDialog.close();
    openCardDetail(trigger.dataset.cardUid, opener || trigger);
  }

  function handleCardDoubleClick(event) {
    const trigger = event.target.closest?.("[data-card-uid]");
    if (!trigger) return;
    event.preventDefault();
    event.stopPropagation();
    openCardDetail(trigger.dataset.cardUid, trigger);
  }

  function handleCardKeydown(event) {
    if (event.key === "Escape" && els.cardDetailDialog.open) {
      event.preventDefault();
      els.cardDetailDialog.close();
      return;
    }
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    const trigger = event.target.closest?.("[data-card-uid][tabindex]");
    if (!trigger) return;
    event.preventDefault();
    const infoDialog = trigger.closest(".info-dialog");
    if (!infoDialog && chooseSubmergeFromCard(trigger.dataset.cardUid)) return;
    const opener = infoDialog?.open ? infoDialogOpener : trigger;
    if (infoDialog?.open) infoDialog.close();
    openCardDetail(trigger.dataset.cardUid, opener || trigger);
  }

  function chooseSubmergeFromCard(uid) {
    if (state.pending?.kind !== "submerge" || selectedSubmergeCount === null) return false;
    const position = state.deck.findIndex((card) => card.uid === uid);
    if (position < 0 || position >= selectedSubmergeCount) return false;
    chooseSubmergePosition(position);
    return true;
  }

  function openCardDetail(uid, opener) {
    const card = state.deck.find((candidate) => candidate.uid === uid)
      || state.consumed.find((candidate) => candidate.uid === uid);
    if (!card) return;

    const position = state.deck.findIndex((candidate) => candidate.uid === uid);
    const context = { position: position >= 0 ? position : undefined, peekUids: state.pending?.peekUids || [] };
    const hidden = card.type === "god" && card.veiled && !context.peekUids.includes(card.uid);
    const title = G.publicCardBi(card, context);
    const def = card.type === "god" ? G.GODS[card.id] : G.WORSHIPERS[card.kind];

    els.cardDetailTitle.textContent = primaryLocalizedText(title);
    els.cardDetailImage.src = G.publicCardAsset(card, context);
    els.cardDetailImage.alt = primaryLocalizedText(title);
    els.cardDetailImage.classList.toggle("card-image-rotated", G.publicCardRotated(card, context));

    if (hidden) {
      els.cardDetailMeta.textContent = primaryLocalizedText(G.bi("遮蔽 · 信息不可查看", "Veiled · Information hidden"));
      els.cardDetailEffects.innerHTML = detailEffectHtml(
        G.bi("遮蔽牌", "Veiled card"),
        G.bi("此牌处于遮蔽状态，不能查看牌号、属性或效果。", "This card is veiled. Its number, aspects, and effect cannot be viewed.")
      );
    } else if (card.type === "god") {
      const nums = G.publicNumbers(card, context).join(" / ");
      const aspects = G.publicAspects(card, context).map(aspectLabel).join(" / ") || primaryLocalizedText(G.bi("无", "None"));
      els.cardDetailMeta.textContent = primaryLocalizedText(G.bi(
        `数字：${nums || "无"} · 属性：${aspects}${card.transformed ? " · 当前为转化面" : ""}`,
        `Numbers: ${nums || "None"} · Aspects: ${aspects}${card.transformed ? " · Transformed face active" : ""}`
      ));
      els.cardDetailEffects.innerHTML = detailEffectHtml(G.bi("原效果", "Original effect"), def.text)
        + (def.transformedText ? detailEffectHtml(G.bi("转化效果", "Transformed effect"), def.transformedText) : "");
    } else {
      els.cardDetailMeta.textContent = primaryLocalizedText(G.bi(
        `生命值：${card.hp}/${card.maxHp} · 数字：${def.n.join(" / ")} · 牌面标签：祝福 / 诅咒`,
        `HP: ${card.hp}/${card.maxHp} · Numbers: ${def.n.join(" / ")} · Face labels: Bless / Curse`
      ));
      els.cardDetailEffects.innerHTML = worshiperEffectGroups(def, card.hp)
        .map((group) => detailEffectHtml(
          G.bi(
            `${group.hp.join(" / ")} 生命值${group.current ? "（当前卡面）" : ""}`,
            `${group.hp.join(" / ")} HP${group.current ? " (current face)" : ""}`
          ),
          group.text
        ))
        .join("");
    }

    cardDetailOpener = opener;
    if (!els.cardDetailDialog.open) els.cardDetailDialog.showModal();
  }

  function detailEffectHtml(title, text) {
    return `<section class="card-detail-effect"><h3>${escapeHtml(primaryLocalizedText(title))}</h3><p>${escapeHtml(primaryLocalizedText(text))}</p></section>`;
  }

  function aspectLabel(aspect) {
    const labels = {
      sun: G.bi("太阳", "Sun"),
      moon: G.bi("月亮", "Moon"),
      skull: G.bi("骷髅", "Skull"),
    };
    return labels[aspect] ? primaryLocalizedText(labels[aspect]) : aspect;
  }

  function worshiperEffectGroups(def, currentHp = null) {
    const groups = [];
    [4, 3, 2, 1].forEach((hp) => {
      const text = def.states[hp].text;
      const existing = groups.find((group) => group.text.zh === text.zh && group.text.en === text.en);
      if (existing) existing.hp.push(hp);
      else groups.push({ hp: [hp], text });
    });
    groups.forEach((group) => {
      group.current = group.hp.includes(currentHp);
    });
    return groups.sort((a, b) => Number(b.current) - Number(a.current));
  }

  function phaseLabel() {
    if (state.result) return state.result.type === "win" ? G.bi("胜利", "Victory") : G.bi("失败", "Defeat");
    if (state.pending?.kind === "step") return G.bi("逐步结算", "Step resolution");
    if (state.pending?.kind === "submerge") return G.bi("下潜", "Submerge");
    if (state.pending) return G.bi("等待选择", "Awaiting choice");
    return G.bi("准备行动", "Preparing action");
  }

  function asBi(value) {
    if (value && typeof value === "object" && "zh" in value && "en" in value) return value;
    return G.bi(String(value ?? ""), String(value ?? ""));
  }

  function biHtml(value, className = "") {
    const text = asBi(value);
    if (uiLanguage === "en") {
      return `<span class="bi-text ${className}"><span class="localized-primary" lang="en">${escapeHtml(text.en)}</span></span>`;
    }
    return `<span class="bi-text ${className}"><span class="zh">${escapeHtml(text.zh)}</span><small class="en" lang="en">${escapeHtml(text.en)}</small></span>`;
  }

  function icon(name) {
    return { sun: "☼", moon: "☾", skull: "☠" }[name] || name;
  }

  function parseSeed(value) {
    const text = String(value ?? "").trim();
    if (!/^\d+$/.test(text)) return null;
    const seed = Number(text);
    return Number.isSafeInteger(seed) && seed >= 1 && seed <= 0xffffffff ? seed : null;
  }

  function randomSeed(previousSeed) {
    let seed;
    if (globalThis.crypto?.getRandomValues) {
      seed = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
    } else {
      seed = Date.now() >>> 0;
    }
    if (seed === 0) seed = 1;
    if (seed === previousSeed) seed = (seed % 0xffffffff) + 1;
    return seed;
  }

  function unique(list) {
    return Array.from(new Set(list));
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  window.render_game_to_text = () => JSON.stringify({
    turn: state.turn,
    phase: phaseLabel(),
    result: state.result,
    topCard: state.deck[0] ? G.publicCardBi(state.deck[0], { position: 0, peekUids: state.pending?.peekUids || [] }) : null,
    deckCount: state.deck.length,
    worshipers: state.deck.filter((c) => c.type === "worshiper").map((c) => ({ name: G.publicCardBi(c), hp: c.hp, maxHp: c.maxHp })),
    pending: state.pending ? { kind: state.pending.kind, prompt: state.pending.prompt, options: state.pending.options?.map((option) => option.label) || [] } : null,
  });
  window.advanceTime = () => {
    state = G.resume(state) || G.newGame({ set: state?.set || "haruspex" });
    render();
  };
})();
