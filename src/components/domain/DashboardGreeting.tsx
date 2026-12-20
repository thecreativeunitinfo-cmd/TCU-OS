"use client";

import { useEffect, useState } from "react";

function greetingForHour(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 22) return "Good evening";
  return "Hello night owl";
}

function currentIstHour(): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).formatToParts(new Date());
  const raw = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
  return raw === 24 ? 0 : raw;
}

export function DashboardGreeting({ firstName }: { firstName: string }) {
  const [greeting, setGreeting] = useState<string>(() => greetingForHour(currentIstHour()));

  useEffect(() => {
    const update = () => setGreeting(greetingForHour(new Date().getHours()));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <span suppressHydrationWarning>
      {greeting}, {firstName}
    </span>
  );
}
