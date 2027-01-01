"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

// Root layout mounts once per full page load (app launch or hard refresh)
// and stays mounted across client-side navigations, so this plays on every
// launch/hard refresh and never replays when clicking sidebar links.
const FULL_ANIMATION_MS = 2960;
const FADE_DURATION_MS = 400;

export function LaunchSplash() {
  const [stage, setStage] = useState<"visible" | "fading" | "hidden">("visible");

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const waitMs = prefersReducedMotion ? 200 : FULL_ANIMATION_MS;
    const fadeTimer = setTimeout(() => setStage("fading"), waitMs);
    const hideTimer = setTimeout(() => setStage("hidden"), waitMs + FADE_DURATION_MS);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (stage === "hidden") return null;

  return (
    <div
      aria-hidden={stage === "fading"}
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 transition-opacity duration-[400ms] ${
        stage === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center">
        <div className="relative flex h-28 w-28 items-center justify-center">
          <Image
            src="/brand/tcu-loader.svg"
            alt="The Creative Unit"
            width={112}
            height={112}
            priority
            unoptimized
            className="relative h-28 w-28 object-contain"
          />
        </div>

        <p className="mt-6 text-sm font-semibold tracking-tight text-[var(--text-primary)]">
          The Creative Unit
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Preparing your workspace…
        </p>

        <div className="mt-5 h-1 w-40 overflow-hidden rounded-full bg-[#E6E2DA]">
          <div className="tcu-progress-bar h-full w-1/3 rounded-full bg-gradient-to-r from-[#0F172A] via-[#25547E] to-[#A8844C]" />
        </div>
      </div>
    </div>
  );
}
