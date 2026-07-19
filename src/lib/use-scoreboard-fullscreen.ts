import { useCallback, useEffect, useRef, useState } from "react";

type ScoreboardFullscreenCapabilities = {
  coarsePointer: boolean;
  fullscreenSupported: boolean;
  hoverUnavailable: boolean;
};

type WakeLockSentinelLike = {
  addEventListener: (type: "release", listener: () => void) => void;
  release: () => Promise<void>;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

const initialCapabilities: ScoreboardFullscreenCapabilities = {
  coarsePointer: false,
  fullscreenSupported: false,
  hoverUnavailable: false,
};

export function supportsMobileScoreboardFullscreen({
  coarsePointer,
  fullscreenSupported,
  hoverUnavailable,
}: ScoreboardFullscreenCapabilities) {
  return coarsePointer && hoverUnavailable && fullscreenSupported;
}

export function useScoreboardFullscreen(active: boolean) {
  const [capabilities, setCapabilities] = useState(initialCapabilities);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const ownsFullscreenRef = useRef(false);
  const fullscreenAvailable = supportsMobileScoreboardFullscreen(capabilities);

  const exitFullscreen = useCallback(async () => {
    if (!ownsFullscreenRef.current || !document.fullscreenElement) {
      return;
    }

    try {
      await document.exitFullscreen();
    } catch {}
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!active || !fullscreenAvailable) {
      return;
    }

    if (ownsFullscreenRef.current && document.fullscreenElement) {
      await exitFullscreen();
      return;
    }

    if (document.fullscreenElement) {
      return;
    }

    try {
      await document.documentElement.requestFullscreen();
      ownsFullscreenRef.current = true;
      setIsFullscreen(true);
    } catch {}
  }, [active, exitFullscreen, fullscreenAvailable]);

  useEffect(() => {
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const hoverUnavailable = window.matchMedia("(hover: none)");

    function syncCapabilities() {
      setCapabilities({
        coarsePointer: coarsePointer.matches,
        fullscreenSupported:
          typeof document.documentElement.requestFullscreen === "function",
        hoverUnavailable: hoverUnavailable.matches,
      });
    }

    function syncFullscreen() {
      if (!document.fullscreenElement) {
        ownsFullscreenRef.current = false;
      }
      setIsFullscreen(
        ownsFullscreenRef.current && document.fullscreenElement !== null,
      );
    }

    syncCapabilities();
    syncFullscreen();
    coarsePointer.addEventListener("change", syncCapabilities);
    hoverUnavailable.addEventListener("change", syncCapabilities);
    document.addEventListener("fullscreenchange", syncFullscreen);

    return () => {
      coarsePointer.removeEventListener("change", syncCapabilities);
      hoverUnavailable.removeEventListener("change", syncCapabilities);
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, []);

  useEffect(() => {
    if (!active) {
      void exitFullscreen();
      return;
    }

    return () => {
      void exitFullscreen();
    };
  }, [active, exitFullscreen]);

  useScreenWakeLock(active && fullscreenAvailable && isFullscreen);

  return {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  };
}

function useScreenWakeLock(enabled: boolean) {
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function releaseWakeLock() {
      const wakeLock = wakeLockRef.current;
      wakeLockRef.current = null;
      await wakeLock?.release().catch(() => {});
    }

    async function requestWakeLock() {
      if (
        !enabled ||
        document.visibilityState !== "visible" ||
        wakeLockRef.current
      ) {
        return;
      }

      const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;
      if (!wakeLock) {
        return;
      }

      try {
        const sentinel = await wakeLock.request("screen");
        if (cancelled || !enabled) {
          await sentinel.release().catch(() => {});
          return;
        }

        wakeLockRef.current = sentinel;
        sentinel.addEventListener("release", () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
        });
      } catch {
        wakeLockRef.current = null;
      }
    }

    function syncVisibility() {
      if (document.visibilityState === "visible") {
        void requestWakeLock();
        return;
      }
      void releaseWakeLock();
    }

    if (enabled) {
      void requestWakeLock();
      document.addEventListener("visibilitychange", syncVisibility);
    } else {
      void releaseWakeLock();
    }

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", syncVisibility);
      void releaseWakeLock();
    };
  }, [enabled]);
}
