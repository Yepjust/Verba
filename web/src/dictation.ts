import { trapFocus } from "./a11y";
import { dictationScore } from "./api";
import { MediaController, formatTime, parseTime, type MediaState, type SourceKind } from "./media";
import {
  DEFAULT_LISTEN_SECONDS,
  DEFAULT_TYPE_SECONDS,
  getDictationDefaults,
  getYouTubeCaptions,
  setYouTubeCaptions,
} from "./dictationDefaults";
import { onUiLanguage, t } from "./i18n";
import type { Shell } from "./shell";
import {
  chunkBoundary,
  cycleRangeEnd,
  isAtSegmentEnd,
  resolveChunkStart,
  typingOutcome,
  typingRatio,
  typingRemainingMs,
} from "./dictation/cycle";
import { createExercise, type Exercise } from "./dictation/exercise";
import { resultsHtml } from "./dictation/results";
import { clampSeconds, stepSeconds } from "./dictation/step";
import type { Attempt, MismatchKind } from "./types";

const KIND_LABEL: Record<MismatchKind, string> = {
  missing: "Missing word",
  extra: "Extra word",
  wrong_word: "Wrong word",
  accent: "Accent",
  case: "Capitalisation",
  punctuation: "Punctuation",
};

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing element #${id}`);
  return node as T;
}

function shortName(value: string, max = 18): string {
  const name = value.trim();
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

function newExercise(index: number): Exercise {
  const defaults = getDictationDefaults();
  return createExercise(`${t("Exercise")} ${index}`, defaults.listen, defaults.type);
}

export function createDictation(
  shell: Shell,
  handlers: { openSettings(): void },
): { init(): void } {
  const exBar = el<HTMLDivElement>("ex");
  const toolbar = {
    pc: el<HTMLButtonElement>("pc"),
    sub: el<HTMLButtonElement>("sub"),
    again: el<HTMLButtonElement>("again"),
    nw: el<HTMLButtonElement>("nw"),
    dsb: el<HTMLButtonElement>("dsb"),
    fs2: el<HTMLButtonElement>("fs2"),
  };
  const sidebar = {
    tgb: el<HTMLButtonElement>("tgb"),
    tgs: el<HTMLElement>("tgs"),
    srcsel: el<HTMLSelectElement>("srcsel"),
    srcl: el<HTMLDivElement>("srcl"),
    srcin: el<HTMLInputElement>("srcin"),
    caprow: el<HTMLDivElement>("caprow"),
    captoggle: el<HTMLButtonElement>("captoggle"),
    captx: el<HTMLElement>("captx"),
    srcf: el<HTMLDivElement>("srcf"),
    fl: el<HTMLInputElement>("fl"),
    flb: el<HTMLButtonElement>("flb"),
    start: el<HTMLInputElement>("tstart"),
    end: el<HTMLInputElement>("tend"),
    strict: el<HTMLSelectElement>("tstrict"),
    listen: el<HTMLInputElement>("tlisten"),
    type: el<HTMLInputElement>("ttype"),
    pane: document.querySelector<HTMLElement>("#d .pane") as HTMLElement,
  };
  const work = {
    rh: el<HTMLElement>("rh"),
    ty: el<HTMLTextAreaElement>("ty"),
    rs: el<HTMLDivElement>("rs"),
    mediahost: el<HTMLDivElement>("mediahost"),
  };
  const player = {
    b5: el<HTMLButtonElement>("b5"),
    rep: el<HTMLButtonElement>("rep"),
    pp: el<HTMLButtonElement>("pp"),
    f5: el<HTMLButtonElement>("f5"),
    lp: el<HTMLButtonElement>("lp"),
    spd: el<HTMLSelectElement>("spd"),
    pname: el<HTMLElement>("pname"),
    tm: el<HTMLElement>("tm"),
    track: el<HTMLElement>("tl"),
    tip: el<HTMLElement>("tt"),
    bar: el<HTMLElement>("tli"),
    u1: el<HTMLElement>("tlu1"),
    u2: el<HTMLElement>("tlu2"),
    ph: el<HTMLElement>("tlp"),
    seltx: el<HTMLElement>("seltx"),
    selbar: el<HTMLElement>("selbar"),
    auto: el<HTMLButtonElement>("auto"),
    pip: el<HTMLButtonElement>("pip"),
    cycann: el<HTMLElement>("cycann"),
  };
  const modal = {
    dlg: el<HTMLDivElement>("tdlg"),
    tg: el<HTMLTextAreaElement>("tg"),
    gc: el<HTMLElement>("tgc"),
    ok: el<HTMLButtonElement>("tok"),
    cn: el<HTMLButtonElement>("tcn"),
    fetch: el<HTMLButtonElement>("tfetch"),
  };

  const modalBox = modal.dlg.querySelector<HTMLElement>(".box");
  let modalTrap: (() => void) | null = null;
  let modalReturnFocus: HTMLElement | null = null;

  let exercises: Exercise[] = [newExercise(1)];
  let active = 0;
  let dragFrom = -1;
  let tgPrev = "";
  let resultAttempt: Attempt | null = null;

  let mediaState: MediaState | null = null;
  let mediaSource = "";
  let localVideoSource = false;
  let scrubbing = false;

  // Auto-pause cycle. "idle" means no countdown is running; "listening" is the
  // play chunk; "typing" is the wall-clock countdown that owns the pill.
  type CyclePhase = "idle" | "listening" | "typing";
  let cyclePhase: CyclePhase = "idle";
  let chunkStart = 0;
  let typingDeadline = 0;
  let typingTotal = 0;
  let cycleTimer: number | undefined;
  let segmentFinished = false;
  let anchorGuardUntil = 0;

  const autoOn = (): boolean => player.auto.classList.contains("on");
  const loopOn = (): boolean => player.lp.classList.contains("on");

  function announce(message: string): void {
    player.cycann.textContent = message;
  }

  const syncPlayerLabels = (): void => {
    if (cyclePhase === "typing") return;
    if (cyclePhase === "listening") {
      updateListeningDisplay();
      return;
    }
    if (segmentFinished) {
      player.seltx.textContent = t("Segment finished");
      return;
    }
    const state = mediaState;
    player.seltx.textContent =
      state && state.range.end > state.range.start && state.duration
        ? `${t("Selected").trim()} ${formatTime(state.range.end - state.range.start)} ${t("of")} ${formatTime(state.duration)}`
        : t("No segment selected");
  };

  const media = new MediaController(work.mediahost, (state) => {
    mediaState = state;
    const duration = state.duration || 0;
    player.tm.textContent = `${formatTime(state.current)} / ${formatTime(duration)}`;
    player.bar.style.width = duration ? `${(state.current / duration) * 100}%` : "0%";
    player.u1.style.left = duration ? `${(state.range.start / duration) * 100}%` : "0%";
    player.u2.style.left = duration ? `${(state.range.end / duration) * 100}%` : "100%";
    player.ph.style.left = duration ? `${(state.current / duration) * 100}%` : "0%";
    syncPlayerLabels();
    syncPipButton(state);
    player.pp.querySelector("use")?.setAttribute("href", state.playing ? "#ic-pause" : "#ic-play");
    driveCycle(state);
  });

  const current = (): Exercise => exercises[active];

  // ---- auto-pause cycle -----------------------------------------------------

  function clearCycleTimer(): void {
    if (cycleTimer !== undefined) {
      window.clearInterval(cycleTimer);
      cycleTimer = undefined;
    }
  }

  function resetCycle(): void {
    cyclePhase = "idle";
    segmentFinished = false;
    clearCycleTimer();
    player.selbar.style.width = "0%";
    syncPlayerLabels();
  }

  function startChunk(target?: number): void {
    if (!media.hasSource()) {
      resetCycle();
      return;
    }
    segmentFinished = false;
    cyclePhase = "listening";
    clearCycleTimer();
    player.selbar.style.width = "0%";
    chunkStart = target ?? media.currentTime();
    if (target !== undefined) anchorGuardUntil = Date.now() + 1200;
    syncPlayerLabels();
  }

  function resetChunkAfterSeek(target?: number): void {
    if (!autoOn()) return;
    if (media.isPlaying()) startChunk(target);
    else resetCycle();
  }

  function updateListeningDisplay(): void {
    if (cyclePhase !== "listening") return;
    const state = mediaState;
    if (!state) return;
    const rangeEnd = cycleRangeEnd(state.duration, state.range.end, state.range.start);
    if (rangeEnd <= state.range.start) return;
    const listen = current().listenSeconds;
    if (!Number.isFinite(listen) || listen <= 0) return;
    const boundary = chunkBoundary(chunkStart, listen, rangeEnd);
    const remaining = Math.max(0, boundary - state.current);
    player.seltx.textContent = `${t("Listen")} ${Math.ceil(remaining)} s`;
    player.selbar.style.width = `${Math.max(0, Math.min(1, remaining / listen)) * 100}%`;
  }

  function updateTypingDisplay(): void {
    if (cyclePhase !== "typing") return;
    const remaining = typingRemainingMs(typingDeadline, Date.now());
    player.seltx.textContent = `${t("Type")} ${Math.ceil(remaining / 1000)} s`;
    player.selbar.style.width = `${typingRatio(remaining, typingTotal) * 100}%`;
  }

  function beginTyping(): void {
    if (cyclePhase !== "listening") return;
    const seconds = current().typeSeconds;
    if (!Number.isFinite(seconds) || seconds <= 0) {
      resetCycle();
      return;
    }
    cyclePhase = "typing";
    segmentFinished = false;
    typingTotal = seconds * 1000;
    typingDeadline = Date.now() + typingTotal;
    media.pause();
    clearCycleTimer();
    cycleTimer = window.setInterval(tickTyping, 250);
    announce(t("Pause to type"));
    updateTypingDisplay();
  }

  function tickTyping(): void {
    if (cyclePhase !== "typing") return;
    if (typingDeadline - Date.now() <= 0) {
      finishTyping();
      return;
    }
    updateTypingDisplay();
  }

  function finishTyping(): void {
    if (cyclePhase !== "typing") return;
    clearCycleTimer();
    const state = mediaState;
    const duration = state?.duration ?? 0;
    const rangeEnd = cycleRangeEnd(
      duration,
      state?.range.end ?? 0,
      state?.range.start ?? 0,
    );
    const now = media.currentTime();
    const outcome = typingOutcome({
      current: now,
      rangeEnd,
      rangeStart: state?.range.start ?? 0,
      loop: loopOn(),
    });

    if (!autoOn()) {
      resetCycle();
      return;
    }
    if (outcome.atEnd) {
      if (outcome.wrap && state) {
        const start = outcome.start;
        media.seek(start);
        segmentFinished = false;
        cyclePhase = "listening";
        chunkStart = start;
        announce(t("Resuming"));
        media.play();
        syncPlayerLabels();
      } else {
        finishSegment();
      }
      return;
    }
    segmentFinished = false;
    cyclePhase = "listening";
    chunkStart = now;
    announce(t("Resuming"));
    media.play();
    syncPlayerLabels();
  }

  function finishSegment(): void {
    cyclePhase = "idle";
    clearCycleTimer();
    player.selbar.style.width = "0%";
    segmentFinished = true;
    announce(t("Segment finished"));
    syncPlayerLabels();
  }

  function driveCycle(state: MediaState): void {
    if (cyclePhase !== "listening") return;
    const duration = state.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const rangeEnd = cycleRangeEnd(duration, state.range.end, state.range.start);
    if (rangeEnd <= state.range.start) return;

    // A backward jump (e.g. the Loop wrap) starts a fresh chunk at the new
    // position instead of measuring the next boundary from the old one.
    chunkStart = resolveChunkStart(
      chunkStart,
      state.current,
      anchorGuardUntil,
      Date.now(),
    );

    // Reaching the segment end stops the cycle instead of starting a pause.
    if (isAtSegmentEnd(state.current, rangeEnd)) {
      if (loopOn()) {
        // Wrap to the segment start (or the media start when no End is set).
        const start = state.range.start;
        media.seek(start);
        chunkStart = start;
        media.play();
        return;
      }
      finishSegment();
      return;
    }

    if (!state.playing) return;
    const listen = current().listenSeconds;
    if (!Number.isFinite(listen) || listen <= 0) return;
    const boundary = chunkBoundary(chunkStart, listen, rangeEnd);
    if (state.current >= boundary) beginTyping();
  }

  function togglePlayback(): void {
    const wasPlaying = media.isPlaying();
    media.toggle();
    if (!autoOn()) return;
    if (wasPlaying) resetCycle();
    else startChunk();
  }


  // ---- progress scrubbing ---------------------------------------------------

  function scrubTo(event: PointerEvent): void {
    const state = mediaState;
    if (!state || !state.duration) return;
    const rect = player.track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const time = ratio * state.duration;
    media.seek(time);
    player.tip.textContent = formatTime(time);
    player.tip.style.left = `${ratio * rect.width}px`;
    player.tip.hidden = false;
    resetChunkAfterSeek(time);
  }

  // ---- exercise bar ---------------------------------------------------------

  function drawExBar(): void {
    exBar.replaceChildren();
    exercises.forEach((exercise, index) => {
      const chip = document.createElement("div");
      chip.className = `xc${index === active ? " on" : ""}`;
      chip.draggable = true;
      chip.tabIndex = 0;
      chip.title = t("Double-click or F2 to rename · drag to reorder");
      chip.innerHTML = `<svg class="i"><use href="#ic-mic"/></svg><span></span>`;
      (chip.querySelector("span") as HTMLElement).textContent = exercise.name;
      if (exercises.length > 1) {
        const close = document.createElement("span");
        close.className = "cx";
        close.title = t("Close exercise");
        close.innerHTML = `<svg class="i" style="width:12px;height:12px"><use href="#ic-x"/></svg>`;
        close.addEventListener("click", (event) => {
          event.stopPropagation();
          closeExercise(index);
        });
        close.addEventListener("dblclick", (event) => event.stopPropagation());
        chip.append(close);
      }
      chip.addEventListener("click", () => {
        if (index !== active) {
          save();
          active = index;
          load();
        }
      });
      chip.addEventListener("dblclick", () => rename(index, chip));
      chip.addEventListener("keydown", (event) => {
        if (event.key === "F2") rename(index, chip);
        if (event.key === "Enter") chip.click();
      });
      chip.addEventListener("dragstart", () => {
        dragFrom = index;
        chip.classList.add("dragging");
      });
      chip.addEventListener("dragend", () => {
        dragFrom = -1;
        drawExBar();
      });
      chip.addEventListener("dragover", (event) => {
        if (dragFrom < 0) return;
        event.preventDefault();
        const rect = chip.getBoundingClientRect();
        const right = event.clientX >= rect.left + rect.width / 2;
        chip.classList.toggle("ovl", !right);
        chip.classList.toggle("ovr", right);
      });
      chip.addEventListener("dragleave", () => chip.classList.remove("ovl", "ovr"));
      chip.addEventListener("drop", (event) => {
        event.preventDefault();
        if (dragFrom < 0) return;
        const rect = chip.getBoundingClientRect();
        let to = index + (event.clientX >= rect.left + rect.width / 2 ? 1 : 0);
        save();
        const moving = exercises.splice(dragFrom, 1)[0];
        if (dragFrom < to) to -= 1;
        exercises.splice(to, 0, moving);
        active = exercises.indexOf(moving);
        dragFrom = -1;
        load();
      });
      exBar.append(chip);
    });
  }

  function rename(index: number, chip: HTMLElement): void {
    const input = document.createElement("input");
    input.className = "in";
    input.style.cssText = "width:120px;height:24px";
    input.value = exercises[index].name;
    chip.draggable = false;
    chip.replaceChildren(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (save: boolean): void => {
      if (done) return;
      done = true;
      if (save && input.value.trim()) {
        exercises[index].name = input.value.trim().slice(0, 40);
      }
      drawExBar();
    };
    input.addEventListener("blur", () => finish(true));
    input.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Enter") finish(true);
      if (event.key === "Escape") finish(false);
    });
    input.addEventListener("click", (event) => event.stopPropagation());
  }

  function closeExercise(index: number): void {
    if (exercises.length < 2) return;
    if (index !== active) save();
    const wasActive = index === active;
    exercises.splice(index, 1);
    if (index < active) active -= 1;
    else if (wasActive) active = Math.min(index, exercises.length - 1);
    if (wasActive) load();
    else drawExBar();
  }

  // ---- persistence within the session --------------------------------------

  function readSeconds(
    input: HTMLInputElement,
    min: number,
    max: number,
    fallback: number,
  ): number {
    return clampSeconds(Number(input.value), min, max, fallback);
  }

  /** Reflect a seconds input in its steppers and clamp the +/- buttons. */
  function syncStep(input: HTMLInputElement): void {
    const value = Number(input.value);
    const min = Number(input.min);
    const max = Number(input.max);
    input.parentElement
      ?.querySelectorAll<HTMLButtonElement>(".stepbtn")
      .forEach((button) => {
        const step = Number(button.dataset.step);
        button.disabled = step < 0 ? value <= min : value >= max;
      });
  }

  /** Clamp a manually typed seconds value, then broadcast the settled value. */
  function commitStep(
    input: HTMLInputElement,
    fallback: number,
    defaultValue: number,
  ): void {
    const parsed = input.value.trim() === "" ? Number.NaN : Number(input.value);
    const min = Number(input.min);
    const max = Number(input.max);
    const base = Number.isFinite(fallback) && fallback > 0 ? fallback : defaultValue;
    const value = clampSeconds(parsed, min, max, base);
    input.value = String(value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    syncStep(input);
  }

  function save(): void {
    const exercise = current();
    exercise.typed = work.ty.value;
    exercise.strictness = sidebar.strict.selectedIndex === 1 ? "strict" : "lenient";
    exercise.auto = autoOn();
    exercise.listenSeconds = readSeconds(
      sidebar.listen,
      5,
      30,
      DEFAULT_LISTEN_SECONDS,
    );
    exercise.typeSeconds = readSeconds(
      sidebar.type,
      5,
      60,
      DEFAULT_TYPE_SECONDS,
    );
    exercise.start = sidebar.start.value;
    exercise.end = sidebar.end.value;
    exercise.sourceKind = currentSourceKind();
    exercise.sourceValue = sidebar.srcin.value;
  }

  function load(): void {
    const exercise = current();
    sidebar.srcsel.selectedIndex =
      exercise.sourceKind === "youtube" ? 0 : exercise.sourceKind === "file" ? 1 : 2;
    sidebar.srcin.value = exercise.sourceValue;
    const fileLabel = sidebar.flb.firstElementChild as HTMLElement;
    if (exercise.sourceKind === "file" && exercise.sourceName) {
      fileLabel.textContent = shortName(exercise.sourceName);
      sidebar.flb.title = exercise.sourceName;
    } else {
      fileLabel.textContent = t("Choose file.");
      sidebar.flb.title = "";
    }
    sidebar.start.value = exercise.start;
    sidebar.end.value = exercise.end;
    sidebar.strict.selectedIndex = exercise.strictness === "strict" ? 1 : 0;
    sidebar.listen.value = String(exercise.listenSeconds);
    sidebar.type.value = String(exercise.typeSeconds);
    syncStep(sidebar.listen);
    syncStep(sidebar.type);
    player.auto.classList.toggle("on", exercise.auto);
    player.auto.classList.toggle("t", exercise.auto);
    player.auto.setAttribute("aria-pressed", String(exercise.auto));
    syncSourceVisibility();
    work.ty.value = exercise.typed;
    backToEdit(false);
    updateTargetState();
    drawExBar();
    updateMedia();
  }

  // ---- target text ----------------------------------------------------------

  function updateTargetState(): void {
    const exercise = current();
    const confirmed = exercise.confirmed;
    const label = confirmed ? t("Confirmed") : t("Not confirmed");
    sidebar.tgs.classList.toggle("ok", confirmed);
    sidebar.tgs.classList.toggle("no", !confirmed);
    sidebar.tgs.innerHTML = `<svg class="i"><use href="#ic-${confirmed ? "chk" : "x"}" /></svg>`;
    sidebar.tgs.setAttribute("aria-label", label);
    sidebar.tgs.title = label;
    toolbar.sub.disabled = !exercise.confirmed;
    toolbar.sub.title = exercise.confirmed ? "" : t("Confirm the target text first");
    modal.ok.disabled = !modal.tg.value.trim();
    modal.gc.textContent = `${modal.tg.value.trim().split(/\s+/).filter(Boolean).length} ${t("words")}`;
  }

  function openTarget(): void {
    modal.tg.value = current().target;
    tgPrev = modal.tg.value;
    updateTargetState();
    modalReturnFocus = document.activeElement as HTMLElement | null;
    modal.dlg.hidden = false;
    modalTrap = modalBox ? trapFocus(modalBox) : null;
    modal.tg.focus();
  }

  /** Hide the dialog, release its focus trap and restore the previous focus. */
  function closeTarget(): void {
    modalTrap?.();
    modalTrap = null;
    modal.dlg.hidden = true;
    const previous = modalReturnFocus;
    modalReturnFocus = null;
    previous?.focus();
  }

  function confirmTarget(): void {
    const exercise = current();
    exercise.target = modal.tg.value;
    exercise.confirmed = true;
    closeTarget();
    updateTargetState();
  }

  function cancelTarget(): void {
    modal.tg.value = tgPrev;
    closeTarget();
    updateTargetState();
  }

  // ---- submit / results -----------------------------------------------------

  async function submit(): Promise<void> {
    const exercise = current();
    if (!exercise.confirmed) return;
    save();
    const attempt = await dictationScore(
      exercise.target,
      work.ty.value,
      exercise.strictness,
      exercise.maxScore,
    );
    exercise.attempts.push(attempt);
    resultAttempt = attempt;
    renderResults(attempt);
    work.ty.hidden = true;
    work.rs.hidden = false;
    work.rh.textContent = t("Results");
    toolbar.sub.hidden = true;
    toolbar.again.hidden = false;
  }

  function backToEdit(render = true): void {
    if (render) {
      work.ty.value = current().typed;
    }
    work.ty.hidden = false;
    work.rs.hidden = true;
    work.rh.textContent = t("Your dictation");
    toolbar.sub.hidden = false;
    toolbar.again.hidden = true;
    resultAttempt = null;
  }

  function renderResults(attempt: Attempt): void {
    const exercise = current();
    const first = exercise.attempts[0];
    work.rs.innerHTML = resultsHtml({
      attempt,
      attemptCount: exercise.attempts.length,
      firstScore: first ? first.score : attempt.score,
      typed: work.ty.value,
      target: exercise.target,
      labels: {
        kind: (kind) => t(KIND_LABEL[kind]),
        missing: t("Missing word"),
      },
      strings: {
        of: t("of"),
        wordsWrong: t("words wrong"),
        attempt: t("Attempt"),
        latestNote: t("(latest is official)"),
        latest: t("Latest (official)"),
        first: t("First"),
        yourDictation: t("Your dictation"),
        targetText: t("Target text"),
      },
    });
  }

  // ---- source / media -------------------------------------------------------

  function currentSourceKind(): SourceKind {
    return sidebar.srcsel.selectedIndex === 1
      ? "file"
      : sidebar.srcsel.selectedIndex === 2
        ? "url"
        : "youtube";
  }

  function syncCaptionToggle(): void {
    const on = getYouTubeCaptions();
    sidebar.captoggle.setAttribute("aria-checked", String(on));
    sidebar.captx.textContent = t(on ? "On" : "Off");
  }

  function syncSourceVisibility(): void {
    const kind = currentSourceKind();
    sidebar.srcl.hidden = kind === "file";
    sidebar.caprow.hidden = kind !== "youtube";
    sidebar.srcf.hidden = kind !== "file";
    sidebar.srcin.placeholder =
      kind === "youtube"
        ? t("Paste a YouTube link")
        : t("Paste a direct media URL (.mp3, .mp4…)");
  }

  /** Show Picture-in-Picture only for local video files the browser supports. */
  function syncPipButton(state: MediaState): void {
    player.pip.hidden = !(localVideoSource && media.canPictureInPicture());
    player.pip.classList.toggle("on", state.pip);
    player.pip.classList.toggle("t", state.pip);
    player.pip.setAttribute("aria-pressed", String(state.pip));
    work.mediahost.classList.toggle("is-pip", state.pip);
  }

  function updateMedia(): void {
    const kind = currentSourceKind();
    const exercise = current();
    localVideoSource = kind === "file" && exercise.sourceIsVideo;
    if (!localVideoSource) {
      player.pip.hidden = true;
      player.pip.classList.remove("on", "t");
      player.pip.setAttribute("aria-pressed", "false");
      work.mediahost.classList.remove("is-pip");
    }
    const value = kind === "file" ? exercise.sourceUrl : sidebar.srcin.value;
    if (!value) {
      media.destroy();
      mediaSource = "";
      work.mediahost.replaceChildren();
      player.pname.textContent = "Audio";
      player.pname.title = "";
      resetCycle();
      return;
    }
    const range = {
      start: parseTime(sidebar.start.value),
      end: parseTime(sidebar.end.value),
    };
    const source = `${kind}|${value}|${exercise.sourceIsVideo}`;
    if (source !== mediaSource) {
      media.load(kind, value, range, exercise.sourceIsVideo, getYouTubeCaptions());
      // A fresh element always starts outside PiP; clear any pressed state left
      // by the previous one until the new video reports in.
      player.pip.hidden = true;
      player.pip.classList.remove("on", "t");
      player.pip.setAttribute("aria-pressed", "false");
      work.mediahost.classList.remove("is-pip");
      mediaSource = source;
    } else {
      // Range edits must not reload the media element: reloading a file would
      // invalidate its object URL and stop playback.
      media.setRange(range);
    }
    const name =
      kind === "file"
        ? exercise.sourceName || "Audio file"
        : kind === "youtube"
          ? "YouTube"
          : value;
    player.pname.textContent = shortName(name);
    player.pname.title = name;
    resetCycle();
  }

  // ---- wiring ---------------------------------------------------------------

  function wire(): void {
    toolbar.pc.addEventListener("click", () => {
      const collapsed = document.querySelector(".dg")?.classList.toggle("cl");
      toolbar.pc.classList.toggle("on", !collapsed);
      toolbar.pc.setAttribute("aria-pressed", collapsed ? "false" : "true");
      toolbar.pc.title = collapsed ? t("Show Exercise panel") : t("Hide Exercise panel");
    });
    toolbar.sub.addEventListener("click", () => void submit());
    toolbar.again.addEventListener("click", () => backToEdit());
    toolbar.nw.addEventListener("click", () => {
      save();
      exercises.push(newExercise(exercises.length + 1));
      active = exercises.length - 1;
      load();
    });
    toolbar.fs2.addEventListener("click", () => {
      shell.toggleFullscreen();
      syncFsIcon();
    });
    toolbar.dsb.addEventListener("click", () => handlers.openSettings());
    new MutationObserver(syncFsIcon).observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });

    sidebar.tgb.addEventListener("click", openTarget);
    modal.ok.addEventListener("click", confirmTarget);
    modal.cn.addEventListener("click", cancelTarget);
    modal.fetch.addEventListener("click", () => {
      const url = "https://youtubetotranscript.com/";
      if (new URLSearchParams(window.location.search).has("desktop")) {
        // The desktop shell intercepts this navigation and opens the system browser.
        window.location.assign(url);
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    });
    modal.tg.addEventListener("input", updateTargetState);
    modal.dlg.addEventListener("mousedown", (event) => {
      if (event.target === modal.dlg) cancelTarget();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.dlg.hidden) cancelTarget();
    });

    sidebar.srcsel.addEventListener("change", () => {
      syncSourceVisibility();
      updateMedia();
    });
    sidebar.captoggle.addEventListener("click", () => {
      const on = !getYouTubeCaptions();
      setYouTubeCaptions(on);
      syncCaptionToggle();
      media.setCaptions(on);
    });
    sidebar.srcin.addEventListener("input", () => {
      current().sourceValue = sidebar.srcin.value;
      debounce(updateMedia);
    });
    sidebar.flb.addEventListener("click", () => sidebar.fl.click());
    sidebar.fl.addEventListener("change", () => {
      const file = sidebar.fl.files?.[0];
      if (!file) return;
      const exercise = current();
      exercise.sourceUrl = URL.createObjectURL(file);
      exercise.sourceName = file.name;
      exercise.sourceIsVideo = file.type.startsWith("video");
      const label = sidebar.flb.firstElementChild as HTMLElement;
      label.textContent = shortName(file.name);
      sidebar.flb.title = file.name;
      updateMedia();
    });
    sidebar.start.addEventListener("input", () => {
      current().start = sidebar.start.value;
      debounce(updateMedia);
    });
    sidebar.start.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      current().start = sidebar.start.value;
      updateMedia();
    });
    sidebar.end.addEventListener("input", () => {
      current().end = sidebar.end.value;
      debounce(updateMedia);
    });
    sidebar.end.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      current().end = sidebar.end.value;
      updateMedia();
    });
    sidebar.listen.addEventListener("input", () => {
      current().listenSeconds = readSeconds(sidebar.listen, 5, 30, DEFAULT_LISTEN_SECONDS);
      syncStep(sidebar.listen);
    });
    sidebar.listen.addEventListener("change", () =>
      commitStep(sidebar.listen, current().listenSeconds, DEFAULT_LISTEN_SECONDS),
    );
    sidebar.type.addEventListener("input", () => {
      current().typeSeconds = readSeconds(sidebar.type, 5, 60, DEFAULT_TYPE_SECONDS);
      syncStep(sidebar.type);
    });
    sidebar.type.addEventListener("change", () =>
      commitStep(sidebar.type, current().typeSeconds, DEFAULT_TYPE_SECONDS),
    );
    document.querySelectorAll<HTMLButtonElement>(".stepbtn").forEach((button) => {
      button.addEventListener("click", () => {
        const field = button.dataset.field;
        const input = field
          ? (document.getElementById(field) as HTMLInputElement | null)
          : null;
        if (!input) return;
        const step = Number(button.dataset.step);
        const min = Number(input.min);
        const max = Number(input.max);
        const next = stepSeconds(Number(input.value), step, min, max);
        input.value = String(next);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        syncStep(input);
      });
    });

    player.pp.addEventListener("click", togglePlayback);
    player.b5.addEventListener("click", () => {
      const from = media.currentTime();
      media.skip(-5);
      resetChunkAfterSeek(Math.max(0, from - 5));
    });
    player.f5.addEventListener("click", () => {
      const from = media.currentTime();
      media.skip(5);
      resetChunkAfterSeek(Math.max(0, from + 5));
    });
    player.rep.addEventListener("click", () => {
      media.restart();
      resetChunkAfterSeek(mediaState?.range.start ?? 0);
    });
    player.lp.addEventListener("click", () => {
      const on = player.lp.classList.toggle("on");
      player.lp.classList.toggle("t", on);
      player.lp.setAttribute("aria-pressed", String(on));
      media.setLoop(on);
    });
    player.auto.addEventListener("click", () => {
      const on = player.auto.classList.toggle("on");
      player.auto.classList.toggle("t", on);
      player.auto.setAttribute("aria-pressed", String(on));
      current().auto = on;
      if (on) {
        if (media.hasSource() && !media.isPlaying()) media.play();
        startChunk();
      } else {
        resetCycle();
      }
    });
    player.pip.addEventListener("click", () => void media.togglePictureInPicture());
    player.spd.addEventListener("change", () => {
      media.setSpeed(Number(player.spd.value.replace("×", "")) || 1);
    });

    player.track.addEventListener("pointerdown", (event) => {
      if (!mediaState || !mediaState.duration) return;
      event.preventDefault();
      scrubbing = true;
      scrubTo(event);
      player.track.setPointerCapture(event.pointerId);
    });
    player.track.addEventListener("pointermove", (event) => {
      if (scrubbing) scrubTo(event);
    });
    const endScrub = (event: PointerEvent): void => {
      if (!scrubbing) return;
      scrubbing = false;
      player.tip.hidden = true;
      if (player.track.hasPointerCapture(event.pointerId)) {
        player.track.releasePointerCapture(event.pointerId);
      }
    };
    player.track.addEventListener("pointerup", endScrub);
    player.track.addEventListener("pointercancel", endScrub);

    work.ty.addEventListener("input", () => {
      current().typed = work.ty.value;
    });

    document.addEventListener("keydown", (event) => {
      if (!document.getElementById("d")?.classList.contains("on")) return;
      if (!modal.dlg.hidden) return;
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        if (!toolbar.sub.hidden) void submit();
      } else if (event.key === "F7" || event.code === "Numpad4") {
        event.preventDefault();
        const from = media.currentTime();
        media.skip(-5);
        resetChunkAfterSeek(Math.max(0, from - 5));
      } else if (event.key === "F8" || event.code === "Numpad5") {
        event.preventDefault();
        togglePlayback();
      } else if (event.key === "F9" || event.code === "Numpad6") {
        event.preventDefault();
        const from = media.currentTime();
        media.skip(5);
        resetChunkAfterSeek(Math.max(0, from + 5));
      }
    });
  }

  let mediaDebounce: number | undefined;
  function debounce(fn: () => void): void {
    window.clearTimeout(mediaDebounce);
    mediaDebounce = window.setTimeout(fn, 400);
  }

  function syncFsIcon(): void {
    const on = document.body.classList.contains("fs");
    toolbar.fs2.querySelector("use")?.setAttribute("href", on ? "#ic-fx" : "#ic-fs");
  }

  return {
    init(): void {
      wire();
      syncCaptionToggle();
      syncSourceVisibility();
      sidebar.listen.value = String(current().listenSeconds);
      sidebar.type.value = String(current().typeSeconds);
      syncStep(sidebar.listen);
      syncStep(sidebar.type);
      updateTargetState();
      drawExBar();
      work.ty.value = "";
      syncPlayerLabels();
      // Re-translate dynamic surfaces when the UI language changes.
      onUiLanguage(() => {
        syncCaptionToggle();
        syncSourceVisibility();
        updateTargetState();
        drawExBar();
        if (cyclePhase === "typing") updateTypingDisplay();
        else syncPlayerLabels();
        if (resultAttempt) {
          renderResults(resultAttempt);
        } else {
          backToEdit(false);
        }
      });
    },
  };
}
