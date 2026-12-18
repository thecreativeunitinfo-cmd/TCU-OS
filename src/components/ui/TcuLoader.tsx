"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const STATUS_MESSAGES = [
  "Opening The Creative Unit workspace…",
  "Syncing brands, deliverables & team updates…",
  "Preparing your dashboard…",
  "Almost there — thanks for your patience…",
];

export function TcuStackedMark({ size = 64 }: { size?: number }) {
  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Animated color layer stack echoing the official TCU icon */}
      <span
        className="tcu-loader-layer absolute inset-[12%] rounded-xl bg-[#EE00AE]/85"
        style={{ "--shift-x": "-6px", "--shift-y": "6px", "--delay": "0ms" } as React.CSSProperties}
      />
      <span
        className="tcu-loader-layer absolute inset-[12%] rounded-xl bg-[#EAD51B]/85"
        style={{ "--shift-x": "-4px", "--shift-y": "4px", "--delay": "90ms" } as React.CSSProperties}
      />
      <span
        className="tcu-loader-layer absolute inset-[12%] rounded-xl bg-[#7DCDCB]/90"
        style={{ "--shift-x": "-2px", "--shift-y": "2px", "--delay": "180ms" } as React.CSSProperties}
      />
      <span
        className="tcu-loader-layer absolute inset-[12%] rounded-xl bg-[#F06522]/90"
        style={{ "--shift-x": "1px", "--shift-y": "-1px", "--delay": "270ms" } as React.CSSProperties}
      />
      <div className="relative z-10 overflow-hidden rounded-2xl shadow-lg ring-1 ring-[#00112C]/10">
        <Image
          src="/brand/tcu-icon.png"
          alt="The Creative Unit"
          width={size}
          height={size}
          priority
          className="block h-full w-full object-cover"
        />
      </div>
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
  const [msgIndex, setMsgIndex] = useState(0);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const rotate = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % STATUS_MESSAGES.length);
    }, 1800);
    const slowTimer = setTimeout(() => {
      setIsSlow(true);
    }, 3200);
    return () => {
      clearInterval(rotate);
      clearTimeout(slowTimer);
    };
  }, []);

  if (variant === "compact") {
    return (
      <div
        className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-white/90 px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-xs backdrop-blur-xs"
        role="status"
        aria-live="polite"
      >
        <span className="h-2 w-2 rounded-full bg-[#4D7C6F] ring-2 ring-[#132238]/15 tcu-loader-dot" />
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
        <TcuStackedMark size={72} />

        <p className="mt-6 text-sm font-semibold tracking-tight text-[var(--text-primary)]">
          The Creative Unit
        </p>
        <p className="mt-1.5 min-h-[1.25rem] text-xs text-[var(--text-secondary)] transition-opacity duration-300">
          {label ?? STATUS_MESSAGES[msgIndex]}
        </p>

        {/* Indeterminate progress strip */}
        <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-[#e3e0d8]">
          <div className="tcu-progress-bar h-full w-1/3 rounded-full bg-gradient-to-r from-[#132238] via-[#2B5B84] to-[#4D7C6F]" />
        </div>

        {isSlow ? (
          <p className="animate-tcu-in mt-4 max-w-xs text-[11px] text-[var(--text-muted)]">
            Your network seems a little slow right now — we&apos;re still fetching the latest data.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function SlowNetworkHint() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 2400);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="animate-tcu-in flex justify-center pt-2">
      <TcuLoader variant="compact" label="Slow connection detected — still loading…" />
    </div>
  );
}
