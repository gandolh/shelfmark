import { cn } from "../lib/cn";
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type Ref,
} from "react";
import {
  cameraFailure,
  capabilitiesOf,
  hasTorch,
  openCamera,
  readoutLines,
  stopStream,
  tuneCamera,
  zoomsTo2x,
  type Zoom,
} from "./camera";
import { getEngine, readCode, type Engine, type EngineChoice, type Reading, type ScannedCode } from "./detector";
import { armFeedback, signalScan } from "./feedback";

export type ScannerState = "asking" | "scanning" | "denied" | "no-camera" | "insecure" | "error";

export interface ScannerHandle {
  read(): Promise<ScannedCode | null>;
  stop(): void;
}

export interface CameraInfo {
  engine: Engine;
  track: MediaStreamTrack;
}

export interface CameraScannerProps {
  ref?: Ref<ScannerHandle>;
  paused?: boolean;
  torch?: boolean;
  zoom?: Zoom;
  feedback?: boolean;
  onFallback: () => void;
  onStateChange?: (state: ScannerState) => void;
  onTorchAvailable?: (available: boolean) => void;
  onZoomAvailable?: (available: boolean) => void;
  onCamera?: (camera: CameraInfo | null) => void;
  onDecode?: (ms: number) => void;
  inStage?: boolean;
}

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

const pageVisible = (): boolean => document.visibilityState === "visible";

const MESSAGES: Record<Exclude<ScannerState, "scanning">, { title: string; detail: string; retry: boolean }> = {
  asking: {
    title: "Starting the camera",
    detail: "If your browser asks, allow the camera so Shelfmark can read barcodes.",
    retry: false,
  },
  denied: {
    title: "Camera access is off",
    detail: "Allow the camera for this site in your browser's settings, then try again.",
    retry: true,
  },
  "no-camera": {
    title: "No camera found",
    detail: "This device has no camera the browser can use.",
    retry: false,
  },
  insecure: {
    title: "The camera needs https",
    detail: "Browsers only open the camera on a secure connection. Open Shelfmark's https address.",
    retry: false,
  },
  error: {
    title: "The camera didn't start",
    detail: "Another app may be using it, or the barcode reader didn't load.",
    retry: true,
  },
};

export function CameraScanner({
  ref,
  paused = false,
  torch = false,
  zoom = 2,
  feedback = true,
  onFallback,
  onStateChange,
  onTorchAvailable,
  onZoomAvailable,
  onCamera,
  onDecode,
  inStage = false,
}: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const visible = useSyncExternalStore(subscribeVisibility, pageVisible, () => true);
  const [secure] = useState(() => window.isSecureContext);
  const [state, setState] = useState<ScannerState>(secure ? "asking" : "insecure");
  const [engine, setEngine] = useState<EngineChoice | null>(null);
  const [engineFailed, setEngineFailed] = useState(false);
  const [track, setTrack] = useState<MediaStreamTrack | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Counts reads so the frame can flash: the iPhone's silent switch mutes the
  // beep and iOS cannot vibrate.
  const [hits, setHits] = useState(0);

  useEffect(() => {
    if (feedback) armFeedback();
  }, [feedback]);

  useEffect(() => {
    if (!secure) return;
    let cancelled = false;
    getEngine().then(
      (choice) => {
        if (!cancelled) setEngine(choice);
      },
      () => {
        if (cancelled) return;
        setEngineFailed(true);
        setState("error");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [secure, attempt]);

  const cameraWanted = secure && visible && !engineFailed;
  useEffect(() => {
    const video = videoRef.current;
    if (!cameraWanted || video === null) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    openCamera()
      .then(async (opened) => {
        if (cancelled) {
          stopStream(opened);
          return;
        }
        stream = opened;
        video.srcObject = opened;
        await video.play();
        if (cancelled) return;
        setTrack(opened.getVideoTracks()[0] ?? null);
        setState("scanning");
      })
      .catch((err: unknown) => {
        if (!cancelled) setState(cameraFailure(err));
      });
    return () => {
      cancelled = true;
      if (stream !== null) stopStream(stream);
      video.srcObject = null;
    };
  }, [cameraWanted, attempt]);

  const current = useRef<{ reading: Reading; result: Promise<ScannedCode | null> } | null>(null);
  const canRead = engine !== null && state === "scanning" && visible && !paused;
  useEffect(() => {
    if (!canRead) return;
    return () => {
      current.current?.reading.cancel();
      current.current = null;
    };
  }, [canRead]);

  useImperativeHandle(
    ref,
    () => ({
      read() {
        const video = videoRef.current;
        if (!canRead || engine === null || video === null) {
          return Promise.reject(new DOMException("The scanner isn't reading.", "AbortError"));
        }
        if (current.current !== null) return current.current.result;
        const { detector } = engine;
        const reading = readCode(async () => {
          if (video.readyState < video.HAVE_CURRENT_DATA || video.videoWidth === 0) return [];
          if (onDecode === undefined) return detector.detect(video);
          const started = performance.now();
          const detections = await detector.detect(video);
          onDecode(performance.now() - started);
          return detections;
        });
        const result = reading.result
          .then((code) => {
            if (code !== null) {
              if (feedback) signalScan();
              setHits((n) => n + 1);
            }
            return code;
          })
          .finally(() => {
            if (current.current?.reading === reading) current.current = null;
          });
        current.current = { reading, result };
        return result;
      },
      stop() {
        current.current?.reading.cancel();
        current.current = null;
      },
    }),
    [canRead, engine, feedback, onDecode],
  );

  const torchAvailable = useMemo(() => track !== null && hasTorch(track), [track]);
  const zoomAvailable = useMemo(() => track !== null && zoomsTo2x(capabilitiesOf(track)), [track]);
  useEffect(() => {
    if (track === null) return;
    tuneCamera(track, { torch, zoom }).catch(() => {});
  }, [track, torch, zoom]);

  const reportState = useEffectEvent((next: ScannerState) => onStateChange?.(next));
  useEffect(() => {
    reportState(state);
  }, [state]);

  const reportTorch = useEffectEvent((available: boolean) => onTorchAvailable?.(available));
  const torchUsable = torchAvailable && state === "scanning";
  useEffect(() => {
    reportTorch(torchUsable);
  }, [torchUsable]);

  const reportZoom = useEffectEvent((available: boolean) => onZoomAvailable?.(available));
  const zoomUsable = zoomAvailable && state === "scanning";
  useEffect(() => {
    reportZoom(zoomUsable);
  }, [zoomUsable]);

  const reportCamera = useEffectEvent((camera: CameraInfo | null) => onCamera?.(camera));
  const camera = useMemo<CameraInfo | null>(
    () => (state === "scanning" && engine !== null && track !== null ? { engine: engine.engine, track } : null),
    [state, engine, track],
  );
  useEffect(() => {
    reportCamera(camera);
  }, [camera]);

  const retry = (): void => {
    setEngineFailed(false);
    setState("asking");
    setAttempt((n) => n + 1);
  };

  const message = state === "scanning" ? null : MESSAGES[state];
  return (
    <div
      className={cn(
        "relative isolate h-full min-h-60 overflow-hidden bg-camera text-camera-ink",
        inStage && "absolute inset-0 h-auto min-h-0",
      )}
      data-state={state}
      data-paused={paused || undefined}
      role="group"
      aria-label="Barcode scanner"
    >
      <video
        ref={videoRef}
        className={cn("absolute inset-0 size-full object-cover", state !== "scanning" && "opacity-0")}
        playsInline
        muted
        autoPlay
        aria-hidden="true"
      />
      {message === null ? (
        <div
          className={cn(
            "pointer-events-none absolute top-1/2 left-1/2 aspect-[3/2] w-[min(78%,330px)] -translate-x-1/2 -translate-y-1/2 rounded-[16px] border-2 border-camera-ink transition-opacity duration-150 ease-out",
            paused && "opacity-40",
            inStage && "top-[45%] aspect-[240/132] w-60 rounded-[14px] border-[3px]",
          )}
          aria-hidden="true"
        >
          {hits > 0 && (
            <span
              key={hits}
              className={cn(
                "absolute inset-0 rounded-[14px] bg-accent-tint opacity-0 motion-safe:animate-hit",
                inStage && "rounded-[11px]",
              )}
            />
          )}
        </div>
      ) : (
        <div
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center [&_p]:max-w-105",
            inStage && "pt-(--add-top-room)",
          )}
          role="status"
        >
          <p className="text-[17px] font-semibold">{message.title}</p>
          <p className="text-[15px]">{message.detail}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-3 [&_button]:min-h-11 [&_button]:cursor-pointer [&_button]:rounded-[999px] [&_button]:px-5 [&_button]:text-[15px] [&_button]:font-semibold">
            <button type="button" className="bg-accent text-on-accent active:bg-accent-press" onClick={onFallback}>
              Type the ISBN instead
            </button>
            {message.retry && (
              <button type="button" className="border border-camera-ink bg-transparent text-camera-ink" onClick={retry}>
                Try again
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function CameraReadout({
  camera,
  decodeMs,
  className,
}: {
  camera: CameraInfo | null;
  decodeMs: number | null;
  className?: string;
}) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (camera === null) return;
    const timer = setInterval(refresh, 1000);
    return () => clearInterval(timer);
  }, [camera]);
  if (camera === null) return null;
  const { engine, track } = camera;
  const lines = readoutLines({
    engine,
    label: track.label,
    settings: track.getSettings(),
    capabilities: capabilitiesOf(track),
    decodeMs,
  });
  return (
    <div
      className={cn(
        "pointer-events-none flex flex-col gap-px rounded-control bg-ground/92 px-2.25 py-1.5 text-tab leading-tight wrap-anywhere text-ink-2 tabular-nums",
        className,
      )}
    >
      {lines.map((line, index) => (
        <span key={index}>{line}</span>
      ))}
    </div>
  );
}
