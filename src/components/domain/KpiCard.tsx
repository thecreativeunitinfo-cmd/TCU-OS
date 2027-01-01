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
        "inline-flex shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-semibold tracking-tight text-[var(--tcu-navy)]",
        size === "sm" ? "h-8 w-8 text-[11px]" : "h-9 w-9 text-xs",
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
}: {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  icon?: ReactNode;
  accent?: "default" | "blue" | "green";
}) {
  const content = (
    <div
      className={cn(
        "group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white p-5 transition-all duration-200",
        "shadow-[var(--shadow-card)]",
        href ? "hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card-hover)]" : "",
      )}
    >
      {/* Subtle luxury top accent line on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#0F172A] via-[#25547E] to-[#A8844C] opacity-0 transition-opacity duration-200 group-hover:opacity-100"
      />
      <div className="flex min-w-0 items-start justify-between gap-2">
        <span className="min-w-0 break-words text-[12px] font-medium tracking-[-0.01em] text-[var(--text-muted)]">
          {label}
        </span>
        {icon ? (
          <span className="shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 text-[var(--tcu-blue)] transition-all duration-200 group-hover:border-[#0F172A] group-hover:bg-[#0F172A] group-hover:text-white">
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-4 flex min-w-0 items-baseline justify-between gap-2">
        <div className="min-w-0 truncate text-[22px] font-semibold leading-none tracking-[-0.03em] text-[var(--text-primary)] tabular-nums sm:text-[26px]">
          {value}
        </div>
        {href ? (
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--tcu-blue)]" />
        ) : null}
      </div>
      {hint ? <p className="mt-2.5 break-words text-[11.5px] leading-snug text-[var(--text-muted)]">{hint}</p> : null}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
      >
        {content}
      </Link>
    );
  }

  return content;
}
