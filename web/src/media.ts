// Media playback for the Dictation tab. No audio is ever downloaded or
// extracted: YouTube plays through the official IFrame Player API; files and
// direct URLs use the browser's own <audio>/<video>.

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
  unloadModule(module: string): void;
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

/** Prefer a human-authored track over auto-generated captions when available. */
export function chooseCaptionTrack(value: unknown): Record<string, unknown> | null {
  if (!Array.isArray(value)) return null;
  const tracks = value
    .map((item) => normalizeCaptionTrack(item))
    .filter((item): item is Record<string, unknown> => item !== null);
  if (tracks.length === 0) return null;
  const manual = tracks.find(
    (track) => String(track.kind ?? "").toLowerCase() !== "asr",
  );
  return manual ?? tracks[0];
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
    if (kind === "youtube") this.loadYouTube(value);
    else this.loadElement(kind, value, isVideo);
  }

  /** Toggle captions on the live player without reloading or seeking it. */
  setCaptions(enabled: boolean): void {
    if (this.youtubeCaptions === enabled) return;
    this.youtubeCaptions = enabled;
    const yt = this.readyYt();
    if (!yt) return;
    if (enabled) this.enableCaptions(yt);
    else this.disableCaptions(yt);
  }

  private rememberCaptionTracks(yt: YTPlayer): void {
    try {
      const current = normalizeCaptionTrack(yt.getOption("captions", "track"));
      if (current) this.captionTrack = current;
    } catch {
      // Captions metadata may not be available yet.
    }
    try {
      const list = yt.getOption("captions", "tracklist");
      if (Array.isArray(list)) {
        const tracks = list
          .map((item) => normalizeCaptionTrack(item))
          .filter((item): item is Record<string, unknown> => item !== null);
        if (tracks.length > 0) this.captionTracks = tracks;
      }
    } catch {
      // Captions metadata may not be available yet.
    }
  }

  private disableCaptions(yt: YTPlayer): void {
    this.rememberCaptionTracks(yt);
    try {
      yt.setOption("captions", "track", {});
    } catch {
      // The captions module may not be loaded yet.
    }
    try {
      yt.unloadModule("captions");
    } catch {
      // Older embedded players may not expose this method.
    }
  }

  private enableCaptions(yt: YTPlayer): void {
    if (!this.youtubeCaptions) return;
    this.rememberCaptionTracks(yt);
    // If the player already selected a track (for example from
    // cc_load_policy=1), keep YouTube's choice.
    let alreadyOn = false;
    try {
      alreadyOn = normalizeCaptionTrack(yt.getOption("captions", "track")) !== null;
    } catch {
      alreadyOn = false;
    }
    if (alreadyOn) return;
    try {
      yt.loadModule("captions");
    } catch {
      // Fall through to selecting a track; the module may already be loaded.
    }
    let liveTracks: unknown = null;
    try {
      liveTracks = yt.getOption("captions", "tracklist");
    } catch {
      liveTracks = null;
    }
    const track =
      this.captionTrack ??
      chooseCaptionTrack(this.captionTracks) ??
      chooseCaptionTrack(liveTracks);
    if (!track) return;
    try {
      yt.setOption("captions", "track", track);
      this.captionTrack = track;
    } catch {
      // Captions are unavailable for this video.
    }
  }

  /** Apply the current setting to a ready player. */
  private applyCaptionPreference(): void {
    const yt = this.readyYt();
    if (!yt) return;
    if (this.youtubeCaptions) this.enableCaptions(yt);
    else this.disableCaptions(yt);
  }

  private loadYouTube(value: string): void {
    const id = parseYouTubeId(value);
    if (!id) {
      this.emit();
      return;
    }
    const generation = ++this.ytGeneration;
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
            this.applyCaptionPreference();
            this.setSpeed(this.speed);
            this.emit();
          },
          onStateChange: (event: { data: number }) => {
            // 1 = playing, 2 = paused, 0 = ended, 3 = buffering.
            if (generation !== this.ytGeneration) return;
            this.playing = event.data === 1 || event.data === 3;
            if (event.data === 2) this.endGuardUntil = 0;
            // Reassert "off" when playback starts in case the embed restored
            // the viewer's default caption track.
            if (event.data === 1 && !this.youtubeCaptions) {
              const yt = this.readyYt();
              if (yt) this.disableCaptions(yt);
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
