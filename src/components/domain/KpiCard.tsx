import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

function getBrandMonogram(name?: string, code?: string): string {
  const source = name?.trim();
  if (source) {
    const words = source.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  if (code) {
    return code.slice(0, 4).toUpperCase();
  }
  return "TC";
}

export function BrandAvatar({
  name,
  code,
  size = "md",
}: {
  name?: string;
  code?: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg bg-[var(--tcu-navy)] font-mono font-bold tracking-tight text-[var(--tcu-lime)]",
        size === "sm" ? "h-7 w-9 text-[10px]" : "h-8 w-10 text-xs",
      )}
    >
      {getBrandMonogram(name, code)}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  href,
  icon,
  accent = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  icon?: ReactNode;
  accent?: "default" | "blue" | "green";
}) {
  const borderAccent =
    accent === "blue"
      ? "border-l-2 border-l-[var(--tcu-blue)]"
      : accent === "green"
        ? "border-l-2 border-l-emerald-500"
        : "";

  const content = (
    <div
      className={cn(
        "group flex h-full flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-2xs transition-all",
        href ? "hover:border-[var(--border-strong)] hover:shadow-xs" : "",
        borderAccent,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {label}
        </span>
        {icon ? (
          <span className="rounded-md bg-[var(--bg-subtle)] p-1.5 text-[var(--tcu-navy)]">
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div className="text-2xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
          {value}
        </div>
        {href ? (
          <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--tcu-blue)]" />
        ) : null}
      </div>
      {hint ? <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{hint}</p> : null}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-xl">
        {content}
      </Link>
    );
  }
  return content;
}
