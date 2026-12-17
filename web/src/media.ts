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
  ): void {
    this.destroyPlayer();
    this.range = range;
    if (kind === "youtube") this.loadYouTube(value);
    else this.loadElement(kind, value, isVideo);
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
        playerVars: {
          start: Math.floor(this.range.start),
          end: Math.floor(this.range.end) || undefined,
          controls: 0,
          rel: 0,
          modestbranding: 1,
        },
        events: {
          onReady: () => {
            if (generation !== this.ytGeneration) return;
            this.ytReady = true;
            this.setSpeed(this.speed);
            this.emit();
          },
          onStateChange: (event: { data: number }) => {
            // 1 = playing, 2 = paused, 0 = ended, 3 = buffering.
            if (generation !== this.ytGeneration) return;
            this.playing = event.data === 1 || event.data === 3;
            if (event.data === 2) this.endGuardUntil = 0;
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
