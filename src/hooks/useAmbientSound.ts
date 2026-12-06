"use client";

import { useEffect } from "react";
import { startAmbient } from "@/lib/audio/sounds";

/** Plays an ambient loop while enabled. Starts only after the user has interacted with the page. */
export function useAmbientSound(kind: "off" | "rain" | "library", volume: number) {
  useEffect(() => {
    if (kind === "off") return;
    const handle = startAmbient(kind, volume);
    return () => handle?.stop();
    // volume is applied on (re)start; changes while playing restart the loop, which is acceptable for a settings slider.
  }, [kind, volume]);
}
