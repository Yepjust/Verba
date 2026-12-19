// Media playback for the Dictation tab. No audio is ever downloaded or
// extracted: YouTube plays through the official IFrame Player API; files and
// direct URLs use the browser's own <audio>/<video>.

import { getYouTubeOriginalLanguage } from "./api";

export type SourceKind = "youtube" | "file" | "url";

export interface MediaRange {
  start: number;
  end: number;
}

export interface MediaState {
  current: number;
  duration: number;
  playing: boolean;
  pip: boolean;
  range: MediaRange;
}

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  getOption(module: string, option: string): unknown;
  setOption(module: string, option: string, value: unknown): void;
  loadModule(module: string): void;
  destroy(): void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: Record<string, unknown>,
  ) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
    VERBA_API_BASE?: string;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT as YTNamespace);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.append(script);
  });
  return ytApiPromise;
}

export function parseTime(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const parts = trimmed.split(":").map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const originalLanguageCache = new Map<string, Promise<string | null>>();

function loadOriginalLanguage(videoId: string): Promise<string | null> {
  const cached = originalLanguageCache.get(videoId);
  if (cached) return cached;
  const pending = getYouTubeOriginalLanguage(videoId)
    .then((language) => {
      if (!language) originalLanguageCache.delete(videoId);
      return language;
    })
    .catch(() => {
      originalLanguageCache.delete(videoId);
      return null;
    });
  originalLanguageCache.set(videoId, pending);
  return pending;
}

/** Player options for embedded YouTube playback. Captions default to off. */
export function youtubePlayerVars(
  startSeconds: number,
  endSeconds: number,
  captions: boolean,
): Record<string, unknown> {
  return {
    start: Math.floor(startSeconds),
    end: Math.floor(endSeconds) || undefined,
    controls: 0,
    rel: 0,
    modestbranding: 1,
    cc_load_policy: captions ? 1 : 0,
  };
}

/** Keep only the fields the IFrame API accepts for a caption track. */
export function normalizeCaptionTrack(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.languageCode !== "string" || !raw.languageCode) return null;
  const track: Record<string, unknown> = { languageCode: raw.languageCode };
  if (typeof raw.kind === "string") track.kind = raw.kind;
  if (typeof raw.name === "string") track.name = raw.name;
  return track;
}

function baseLanguage(value: unknown): string {
  return String(value ?? "").toLowerCase().split("-")[0];
}

function isAutoCaption(track: Record<string, unknown>): boolean {
  return String(track.kind ?? "").toLowerCase() === "asr";
}

/**
 * Pick the video's original caption track, never a translation. When the
 * original language is known, matching tracks are preferred (manual over
 * auto-generated). Otherwise, auto-generated captions reveal the audio
 * language and guide the fallback selection.
 */
export function chooseCaptionTrack(
  value: unknown,
  originalLanguage: string | null = null,
): Record<string, unknown> | null {
  if (!Array.isArray(value)) return null;
  const tracks = value
    .map((item) => normalizeCaptionTrack(item))
    .filter((item): item is Record<string, unknown> => item !== null);
  if (tracks.length === 0) return null;
  if (originalLanguage) {
    const wanted = baseLanguage(originalLanguage);
    const matching = tracks.filter(
      (track) => baseLanguage(track.languageCode) === wanted,
    );
    if (matching.length > 0) {
      return matching.find((track) => !isAutoCaption(track)) ?? matching[0];
    }
  }
  const auto = tracks.filter(isAutoCaption);
  if (auto.length > 0) {
    const autoLanguages = new Set(auto.map((track) => baseLanguage(track.languageCode)));
    const manualMatch = tracks.find(
      (track) =>
        !isAutoCaption(track) && autoLanguages.has(baseLanguage(track.languageCode)),
    );
    if (manualMatch) return manualMatch;
    return auto[0];
  }
  return tracks.find((track) => !isAutoCaption(track)) ?? tracks[0];
}

function sameCaptionTrack(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  return (
    a.languageCode === b.languageCode &&
    String(a.kind ?? "").toLowerCase() === String(b.kind ?? "").toLowerCase()
  );
}

export function parseYouTubeId(input: string): string | null {
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{6,})/,
    /youtu\.be\/([A-Za-z0-9_-]{6,})/,
    /\/embed\/([A-Za-z0-9_-]{6,})/,
    /\/shorts\/([A-Za-z0-9_-]{6,})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(input);
    if (match) return match[1];
  }
  return null;
}

export class MediaController {
  private yt: YTPlayer | null = null;
  private ytReady = false;
  private ytGeneration = 0;
  private el: HTMLMediaElement | null = null;
  private ticker: number | undefined;
  private range: MediaRange = { start: 0, end: 0 };
  private loop = false;
  private speed = 1;
  private playing = false;
  private endGuardUntil = 0;
  private youtubeCaptions = false;
  private captionTrack: Record<string, unknown> | null = null;
  private captionTracks: Record<string, unknown>[] = [];
  private captionPending = false;
  private captionLoadRequested = false;
  private captionRetries = 0;
  private captionRetryTimer: number | undefined;
  private captionEpoch = 0;
  private originalCaptionLanguage: string | null = null;
  private youtubeVideoId: string | null = null;
  private captionLanguageRequested = false;

  /** The YouTube player only exposes its API once `onReady` has fired. */
  private readyYt(): YTPlayer | null {
    return this.yt && this.ytReady ? this.yt : null;
  }

  constructor(
    private host: HTMLElement,
    private onUpdate: (state: MediaState) => void,
  ) {}

  load(
    kind: SourceKind,
    value: string,
    range: MediaRange,
    isVideo = false,
    captions = false,
  ): void {
    this.destroyPlayer();
    this.range = range;
    this.youtubeCaptions = captions;
    this.captionTrack = null;
    this.captionTracks = [];
    this.captionPending = false;
    this.captionLoadRequested = false;
    this.originalCaptionLanguage = null;
    this.youtubeVideoId = null;
    this.captionLanguageRequested = false;
    if (kind === "youtube") this.loadYouTube(value);
    else this.loadElement(kind, value, isVideo);
  }

  /** Toggle captions on the live player without reloading or seeking it. */
  setCaptions(enabled: boolean): void {
    if (this.youtubeCaptions === enabled) return;
    if (!enabled) {
      const yt = this.readyYt();
      if (yt) this.rememberCaptionTracks(yt);
    }
    this.youtubeCaptions = enabled;
    this.captionPending = true;
    this.captionLoadRequested = false;
    this.captionEpoch += 1;
    this.captionRetries = 0;
    this.clearCaptionRetry();
    if (enabled) this.requestOriginalLanguage();
    this.applyCaptionPreference();
  }

  private requestOriginalLanguage(): void {
    if (this.captionLanguageRequested || !this.youtubeCaptions) return;
    const id = this.youtubeVideoId;
    if (!id) return;
    this.captionLanguageRequested = true;
    const generation = this.ytGeneration;
    void loadOriginalLanguage(id).then((language) => {
      if (generation !== this.ytGeneration) return;
      this.originalCaptionLanguage = language;
      if (!language) {
        this.captionLanguageRequested = false;
        return;
      }
      this.applyCaptionPreference();
    });
  }

  private clearCaptionRetry(): void {
    if (this.captionRetryTimer !== undefined) {
      window.clearTimeout(this.captionRetryTimer);
      this.captionRetryTimer = undefined;
    }
  }

  private scheduleCaptionRetry(): void {
    if (this.captionRetryTimer !== undefined || this.captionRetries >= 6) return;
    const epoch = this.captionEpoch;
    const delay = 100 + this.captionRetries * 150;
    this.captionRetries += 1;
    this.captionRetryTimer = window.setTimeout(() => {
      this.captionRetryTimer = undefined;
      if (epoch !== this.captionEpoch) return;
      this.applyCaptionPreference();
    }, delay);
  }

  private readCaptionTrack(yt: YTPlayer): Record<string, unknown> | null {
    try {
      return normalizeCaptionTrack(yt.getOption("captions", "track"));
    } catch {
      return null;
    }
  }

  private readCaptionTracks(yt: YTPlayer): Record<string, unknown>[] {
    try {
      const list = yt.getOption("captions", "tracklist");
      if (!Array.isArray(list)) return [];
      return list
        .map((item) => normalizeCaptionTrack(item))
        .filter((item): item is Record<string, unknown> => item !== null);
    } catch {
      return [];
    }
  }

  private rememberCaptionTracks(
    yt: YTPlayer,
    captureCurrent = true,
  ): Record<string, unknown> | null {
    const current = this.readCaptionTrack(yt);
    if (captureCurrent && current) this.captionTrack = current;
    const list = this.readCaptionTracks(yt);
    if (list.length > 0) this.captionTracks = list;
    return current;
  }

  private requestCaptionModule(yt: YTPlayer): void {
    if (this.captionLoadRequested) return;
    this.captionLoadRequested = true;
    try {
      yt.loadModule("captions");
    } catch {
      // The module may already be loaded; retry with saved metadata instead.
    }
  }

  private disableCaptions(yt: YTPlayer): void {
    // Do not overwrite the remembered track: YouTube may briefly restore a
    // default caption track while the setting is off, and that must not
    // replace the track the learner chose to come back to.
    this.rememberCaptionTracks(yt, false);
    this.captionPending = false;
    // Keep the captions module loaded so the switch can turn captions back on
    // immediately, without reloading the video. Clearing the track hides them.
    try {
      yt.setOption("captions", "track", {});
    } catch {
      // The captions module may not be loaded yet; onApiChange retries this.
    }
    if (this.readCaptionTrack(yt)) this.scheduleCaptionRetry();
  }

  private enableCaptions(yt: YTPlayer, force: boolean): void {
    if (!this.youtubeCaptions) return;
    const explicit = force || this.captionPending;
    const current = this.rememberCaptionTracks(yt, false);
    const preferred = chooseCaptionTrack(
      this.captionTracks,
      this.originalCaptionLanguage,
    );
    let track = preferred;
    if (!track) track = explicit ? this.captionTrack : null;
    if (!track) track = current ?? this.captionTrack;
    if (!track) {
      this.requestCaptionModule(yt);
      this.captionPending = true;
      this.scheduleCaptionRetry();
      return;
    }
    if (!explicit && current && sameCaptionTrack(current, track)) {
      this.captionTrack = track;
      this.captionPending = false;
      this.clearCaptionRetry();
      return;
    }
    if (this.captionTracks.length === 0 && !current) {
      this.requestCaptionModule(yt);
    }
    try {
      yt.setOption("captions", "track", track);
      this.captionTrack = track;
    } catch {
      this.captionPending = true;
      this.scheduleCaptionRetry();
      return;
    }
    const after = this.readCaptionTrack(yt);
    if (after && sameCaptionTrack(after, track)) {
      this.captionPending = false;
      this.clearCaptionRetry();
      return;
    }
    // Some embeds update the track asynchronously. Retry briefly until the
    // player confirms the selected track, then stop.
    this.captionPending = true;
    this.scheduleCaptionRetry();
  }

  /** Apply the current setting to a ready player. */
  private applyCaptionPreference(): void {
    const yt = this.readyYt();
    if (!yt) return;
    if (this.youtubeCaptions) {
      this.enableCaptions(yt, this.captionPending);
    } else {
      this.disableCaptions(yt);
    }
  }

  private loadYouTube(value: string): void {
    const id = parseYouTubeId(value);
    if (!id) {
      this.emit();
      return;
    }
    this.youtubeVideoId = id;
    const generation = ++this.ytGeneration;
    this.requestOriginalLanguage();
    void loadYouTubeApi().then((YT) => {
      if (generation !== this.ytGeneration) return;
      const mount = document.createElement("div");
      this.host.replaceChildren(mount);
      this.yt = new YT.Player(mount, {
        videoId: id,
        playerVars: youtubePlayerVars(
          this.range.start,
          this.range.end,
          this.youtubeCaptions,
        ),
        events: {
          onReady: () => {
            if (generation !== this.ytGeneration) return;
            this.ytReady = true;
            this.captionRetries = 0;
            this.clearCaptionRetry();
            this.applyCaptionPreference();
            this.setSpeed(this.speed);
            this.emit();
          },
          onApiChange: () => {
            // Caption metadata (tracklist) can arrive after onReady, and a
            // module load can complete asynchronously. Re-apply the preference
            // whenever the player API changes so neither state is timing-based.
            if (generation !== this.ytGeneration) return;
            if (this.youtubeCaptions) {
              this.captionRetries = 0;
              this.clearCaptionRetry();
            } else {
              const yt = this.readyYt();
              if (!yt || !this.readCaptionTrack(yt)) return;
            }
            this.applyCaptionPreference();
          },
          onStateChange: (event: { data: number }) => {
            // 1 = playing, 2 = paused, 0 = ended, 3 = buffering.
            if (generation !== this.ytGeneration) return;
            this.playing = event.data === 1 || event.data === 3;
            if (event.data === 2) this.endGuardUntil = 0;
            if (event.data === 1) {
              this.captionRetries = 0;
              this.clearCaptionRetry();
              this.applyCaptionPreference();
            }
            this.emit();
          },
        },
      });
      this.startTicker();
    });
  }

  private loadElement(kind: SourceKind, value: string, isVideo: boolean): void {
    const element = document.createElement(
      kind === "file" ? (isVideo ? "video" : "audio") : isVideo ? "video" : "audio",
    );
    element.src = value;
    element.controls = false;
    element.preload = "metadata";
    element.addEventListener("loadedmetadata", () => {
      element.currentTime = this.range.start;
      element.playbackRate = this.speed;
      this.emit();
    });
    element.addEventListener("timeupdate", () => {
      if (this.range.end > 0 && element.currentTime >= this.range.end) {
        if (this.loop) element.currentTime = this.range.start;
        else element.pause();
      }
      this.emit();
    });
    element.addEventListener("play", () => {
      this.playing = true;
      this.emit();
    });
    element.addEventListener("pause", () => {
      this.playing = false;
      this.emit();
    });
    if (element instanceof HTMLVideoElement) {
      element.addEventListener("enterpictureinpicture", () => this.emit());
      element.addEventListener("leavepictureinpicture", () => this.emit());
    }
    this.host.replaceChildren(element);
    this.el = element;
  }

  private startTicker(): void {
    window.clearInterval(this.ticker);
    this.ticker = window.setInterval(() => {
      const yt = this.readyYt();
      if (!yt) return;
      if (
        this.range.end > 0 &&
        Date.now() >= this.endGuardUntil &&
        yt.getCurrentTime() >= this.range.end
      ) {
        if (this.loop) yt.seekTo(this.range.start, true);
        else {
          yt.pauseVideo();
          this.playing = false;
        }
      }
      this.emit();
    }, 300);
  }

  play(): void {
    if (this.range.end > 0 && this.currentTime() >= this.range.end) {
      this.seek(this.range.start);
      this.endGuardUntil = Date.now() + 1500;
    }
    const yt = this.readyYt();
    if (yt) yt.playVideo();
    else if (this.el) {
      this.el.play().catch(() => {
        this.playing = false;
        this.emit();
      });
    }
    this.playing = true;
    this.emit();
  }

  pause(): void {
    const yt = this.readyYt();
    if (yt) yt.pauseVideo();
    else this.el?.pause();
    this.playing = false;
    this.endGuardUntil = 0;
  }

  toggle(): void {
    if (this.isPlaying()) this.pause();
    else this.play();
  }

  isPlaying(): boolean {
    const yt = this.readyYt();
    if (yt) {
      try {
        const state = yt.getPlayerState();
        return state === 1 || state === 3;
      } catch {
        return this.playing;
      }
    }
    if (this.el) return !this.el.paused;
    return this.playing;
  }

  seek(seconds: number): void {
    const clamped = Math.max(0, seconds);
    const yt = this.readyYt();
    if (yt) yt.seekTo(clamped, true);
    else if (this.el) this.el.currentTime = clamped;
    this.emit();
  }

  skip(delta: number): void {
    this.seek(this.currentTime() + delta);
  }

  restart(): void {
    this.seek(this.range.start);
  }

  setSpeed(rate: number): void {
    this.speed = rate;
    const yt = this.readyYt();
    if (yt) yt.setPlaybackRate(rate);
    if (this.el) this.el.playbackRate = rate;
  }

  setLoop(loop: boolean): void {
    this.loop = loop;
  }

  setRange(range: MediaRange): void {
    this.range = range;
    this.emit();
  }

  currentTime(): number {
    const yt = this.readyYt();
    if (yt) return yt.getCurrentTime() ?? this.range.start;
    return this.el?.currentTime ?? this.range.start;
  }

  duration(): number {
    const yt = this.readyYt();
    if (yt) return yt.getDuration() ?? 0;
    return this.el?.duration ?? 0;
  }

  hasSource(): boolean {
    return Boolean(this.yt || this.el);
  }

  /** The current media element, but only when it can enter Picture-in-Picture. */
  private videoElement(): HTMLVideoElement | null {
    return this.el instanceof HTMLVideoElement ? this.el : null;
  }

  canPictureInPicture(): boolean {
    const video = this.videoElement();
    return (
      document.pictureInPictureEnabled === true &&
      video !== null &&
      !video.disablePictureInPicture &&
      video.readyState >= 1
    );
  }

  isPictureInPicture(): boolean {
    const video = this.videoElement();
    return video !== null && document.pictureInPictureElement === video;
  }

  async togglePictureInPicture(): Promise<void> {
    const video = this.videoElement();
    if (!video) return;
    try {
      if (document.pictureInPictureElement === video) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // The browser can refuse (unsupported or not ready yet); the emit below
      // keeps the button in sync with the real state.
    }
    this.emit();
  }

  private emit(): void {
    this.onUpdate({
      current: this.currentTime(),
      duration: this.duration(),
      playing: this.playing,
      pip: this.isPictureInPicture(),
      range: this.range,
    });
  }

  destroyPlayer(): void {
    window.clearInterval(this.ticker);
    this.clearCaptionRetry();
    this.captionEpoch += 1;
    this.captionRetries = 0;
    this.captionPending = false;
    this.captionLoadRequested = false;
    this.ytGeneration += 1;
    this.ytReady = false;
    if (this.yt) {
      try {
        this.yt.destroy();
      } catch {
        // ignore
      }
      this.yt = null;
    }
    if (this.el instanceof HTMLVideoElement && document.pictureInPictureElement === this.el) {
      document.exitPictureInPicture().catch(() => {
        // ignore
      });
    }
    this.el?.pause();
    this.el = null;
    this.playing = false;
    this.host.replaceChildren();
  }

  destroy(): void {
    this.destroyPlayer();
  }
}
