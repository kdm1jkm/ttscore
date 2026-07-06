"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type WakeLockSentinelLike = {
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

export function useFullscreenWakeLock() {
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {}
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!fullscreenAvailable) {
      return;
    }

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }

      await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenAvailable(false);
    }
  }, [fullscreenAvailable]);

  useEffect(() => {
    setFullscreenAvailable("requestFullscreen" in document.documentElement);

    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement !== null);
    };

    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);

    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, []);

  useEffect(() => {
    if (!fullscreenAvailable) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "F11") {
        return;
      }

      event.preventDefault();
      void toggleFullscreen();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [fullscreenAvailable, toggleFullscreen]);

  useScreenWakeLock(isFullscreen);

  return {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  };
}

function useScreenWakeLock(isFullscreen: boolean) {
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
        !isFullscreen ||
        document.visibilityState !== "visible" ||
        wakeLockRef.current
      ) {
        return;
      }

      const wakeLock = screenWakeLock();

      if (!wakeLock) {
        return;
      }

      try {
        const sentinel = await wakeLock.request("screen");

        if (cancelled || !isFullscreen) {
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

    if (isFullscreen) {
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
  }, [isFullscreen]);
}

function screenWakeLock() {
  return (navigator as NavigatorWithWakeLock).wakeLock;
}
