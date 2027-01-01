"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const STATUS_MESSAGES = [
  "Opening The Creative Unit workspace…",
  "Syncing brands, deliverables & team updates…",
  "Preparing your dashboard…",
  "Almost there — thanks for your patience…",
];

export function TcuStackedMark({ size = 84 }: { size?: number }) {
  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Image
        src="/brand/tcu-loader.svg"
        alt="The Creative Unit"
        width={size}
        height={size}
        unoptimized
        priority
        className="block h-full w-full drop-shadow-md"
      />
    </div>
  );
}

export function TcuLoader({
  variant = "full",
  label,
}: {
  variant?: "full" | "compact";
  label?: string;
}) {
  const [visible, setVisible] = useState(variant === "compact");
  const [msgIndex, setMsgIndex] = useState(0);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const showTimer =
      variant === "full" ? setTimeout(() => setVisible(true), 350) : null;
    const rotate = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % STATUS_MESSAGES.length);
    }, 1800);
    const slowTimer = setTimeout(() => {
      setIsSlow(true);
    }, 5000);
    return () => {
      if (showTimer) clearTimeout(showTimer);
      clearInterval(rotate);
      clearTimeout(slowTimer);
    };
  }, [variant]);

  if (!visible) return null;

  if (variant === "compact") {
    return (
      <div
        className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-white/95 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-xs backdrop-blur-xs"
        role="status"
        aria-live="polite"
      >
        <Image
          src="/brand/tcu-loader.svg"
          alt=""
          width={20}
          height={20}
          unoptimized
          className="h-5 w-5 shrink-0"
        />
        <span>{label ?? (isSlow ? "Still loading on a slow connection…" : "Loading TCU-OS…")}</span>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[70vh] w-full flex-col items-center justify-center px-6 py-16 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="animate-tcu-in flex flex-col items-center">
        <TcuStackedMark size={92} />

        <p className="mt-5 text-sm font-semibold tracking-tight text-[var(--text-primary)]">
          The Creative Unit
        </p>
        <p className="mt-1.5 min-h-[1.25rem] text-xs text-[var(--text-secondary)] transition-opacity duration-300">
          {label ?? STATUS_MESSAGES[msgIndex]}
        </p>

        {/* Indeterminate progress strip */}
        <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-[#E6E2DA]">
          <div className="tcu-progress-bar h-full w-1/3 rounded-full bg-gradient-to-r from-[#0F172A] via-[#25547E] to-[#A8844C]" />
        </div>

        {isSlow ? (
          <p className="animate-tcu-in mt-4 max-w-xs text-[11px] text-[var(--text-muted)]">
            Still preparing your workspace — thanks for waiting a moment.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function SlowNetworkHint() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="animate-tcu-in flex justify-center pt-2">
      <TcuLoader variant="compact" label="Still preparing this view…" />
    </div>
  );
}
