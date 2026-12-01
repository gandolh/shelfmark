/**
 * A bare `facingMode` is a preference, so a laptop with only a front camera
 * still opens one. No lens is chosen by label: Android names its lenses
 * `camera2 0, facing back` and so on, and an iPhone switches lenses by itself
 * (scanning.md, "Camera quality"). 1920×1080 is `ideal`, so the browser gives
 * what it can; in portrait, 720p stretched its short side about 1.6× across a
 * phone's screen. `?camera` on the Add page shows what was granted.
 */
export const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: "environment",
  width: { ideal: 1920 },
  height: { ideal: 1080 },
};

export async function openCamera(): Promise<MediaStream> {
  if (typeof navigator.mediaDevices?.getUserMedia !== "function") {
    throw new DOMException("This browser has no camera API.", "NotFoundError");
  }
  return navigator.mediaDevices.getUserMedia({ audio: false, video: VIDEO_CONSTRAINTS });
}

export function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

export type CameraFailure = "denied" | "no-camera" | "error";

export function cameraFailure(err: unknown): CameraFailure {
  const name = typeof err === "object" && err !== null && "name" in err ? String(err.name) : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "no-camera";
    default:
      return "error";
  }
}

/**
 * A track's capabilities as the scanner reads them. `torch`, `zoom` and
 * `focusMode` are in the spec (Image Capture) but not all in TypeScript's DOM
 * types yet. Chrome on Android lists what the camera supports; Safari lists
 * less (no focus); Firefox may have no `getCapabilities` at all.
 */
export type CameraCapabilities = MediaTrackCapabilities & {
  torch?: boolean;
  zoom?: { min?: number; max?: number; step?: number };
  focusMode?: string[];
};

export type CameraSettings = MediaTrackSettings & { focusMode?: string };

export function capabilitiesOf(track: MediaStreamTrack): CameraCapabilities {
  if (typeof track.getCapabilities !== "function") return {};
  try {
    return track.getCapabilities();
  } catch {
    return {};
  }
}

/** Whether the track can light its torch. Chrome on Android says so; most others do not. */
export function hasTorch(track: MediaStreamTrack): boolean {
  return capabilitiesOf(track).torch === true;
}

export type Zoom = 1 | 2;

export function zoomsTo2x(capabilities: CameraCapabilities): boolean {
  const max = capabilities.zoom?.max;
  return typeof max === "number" && max >= 2;
}

/** Whether the camera offers continuous focus. Chrome on Android lists focus modes; Safari doesn't. */
export function focusesContinuously(capabilities: CameraCapabilities): boolean {
  return Array.isArray(capabilities.focusMode) && capabilities.focusMode.includes("continuous");
}

export interface CameraWish {
  torch: boolean;
  zoom: Zoom;
}

type TuningSet = MediaTrackConstraintSet & { torch?: boolean; zoom?: number; focusMode?: string };

export function tuningFor(capabilities: CameraCapabilities, wish: CameraWish): TuningSet | null {
  const set: TuningSet = {};
  if (capabilities.torch === true) set.torch = wish.torch;
  if (zoomsTo2x(capabilities)) {
    const min = capabilities.zoom?.min ?? 1;
    set.zoom = Math.max(min, wish.zoom);
  }
  if (focusesContinuously(capabilities)) set.focusMode = "continuous";
  return Object.keys(set).length > 0 ? set : null;
}

export async function tuneCamera(track: MediaStreamTrack, wish: CameraWish): Promise<void> {
  const set = tuningFor(capabilitiesOf(track), wish);
  if (set !== null) await track.applyConstraints({ advanced: [set] });
}

export interface ReadoutInput {
  engine: string;
  label: string;
  settings: CameraSettings;
  capabilities: CameraCapabilities;
  decodeMs: number | null;
}

function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function readoutLines({ engine, label, settings, capabilities, decodeMs }: ReadoutInput): string[] {
  const granted: string[] = [];
  if (settings.width !== undefined && settings.height !== undefined)
    granted.push(`${settings.width}×${settings.height}`);
  if (settings.frameRate !== undefined) granted.push(`${round(settings.frameRate)} fps`);
  if (settings.zoom !== undefined) granted.push(`zoom ${round(settings.zoom)}`);
  if (settings.focusMode !== undefined) granted.push(`focus ${settings.focusMode}`);

  const can: string[] = [];
  const { width, height, zoom, focusMode, torch } = capabilities;
  if (width?.max !== undefined && height?.max !== undefined) can.push(`up to ${width.max}×${height.max}`);
  if (zoom?.max !== undefined) can.push(`zoom ${round(zoom.min ?? 1)}–${round(zoom.max)}`);
  if (focusMode !== undefined) can.push(`focus ${focusMode.length > 0 ? focusMode.join(", ") : "none"}`);
  if (torch !== undefined) can.push(torch ? "torch" : "no torch");

  return [
    `${engine} · ${label === "" ? "unnamed camera" : label}`,
    `got ${granted.length > 0 ? granted.join(" · ") : "not reported"}`,
    `can ${can.length > 0 ? can.join(" · ") : "not reported"}`,
    `decode ${decodeMs === null ? "–" : `${Math.round(decodeMs)} ms`}`,
  ];
}
