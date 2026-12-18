import { cn } from "@/lib/utils/cn";

type Tone = "neutral" | "blue" | "amber" | "orange" | "green" | "red";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200/80",
  amber: "bg-amber-50 text-amber-800 border-amber-200/80",
  orange: "bg-orange-50 text-orange-800 border-orange-200/80",
  green: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
  red: "bg-rose-50 text-rose-700 border-rose-200/80",
};

const DOT_CLASSES: Record<Tone, string> = {
  neutral: "bg-slate-400",
  blue: "bg-blue-500",
  amber: "bg-amber-500",
  orange: "bg-orange-500",
  green: "bg-emerald-500",
  red: "bg-rose-500",
};

const STATUS_TONE_MAP: Record<string, Tone> = {
  BACKLOG: "neutral",
  DRAFT: "neutral",
  NOT_STARTED: "neutral",
  ONBOARDING: "blue",
  PLANNED: "blue",
  IN_PROGRESS: "blue",
  IN_PRODUCTION: "blue",
  SCHEDULED: "blue",
  PENDING: "amber",
  IN_REVIEW: "amber",
  REVIEW: "amber",
  FOLLOW_UP: "amber",
  PARTIALLY_PAID: "amber",
  PAUSED: "amber",
  REVISION_REQUIRED: "orange",
  REVISION: "orange",
  BLOCKED: "orange",
  RESCHEDULED: "orange",
  ACTIVE: "green",
  APPROVED: "green",
  READY_TO_PUBLISH: "green",
  PUBLISHED: "green",
  PAID: "green",
  COMPLETED: "green",
  RESOLVED: "green",
  SUCCESS: "green",
  REJECTED: "red",
  OVERDUE: "red",
  CANCELLED: "red",
  MISSED: "red",
  FAILED: "red",
  ARCHIVED: "neutral",
};

const PRIORITY_TONE_MAP: Record<string, Tone> = {
  LOW: "neutral",
  MEDIUM: "blue",
  HIGH: "orange",
  URGENT: "red",
};

function formatBadgeLabel(value: string): string {
  const words = value.toLowerCase().split("_").filter(Boolean);
  return words
    .map((word, idx) =>
      idx > 0 && (word === "to" || word === "of")
        ? word
        : `${word.charAt(0).toUpperCase()}${word.slice(1)}`,
    )
    .join(" ");
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const tone = STATUS_TONE_MAP[status] ?? "neutral";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap tracking-tight",
        TONE_CLASSES[tone],
        className,
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[tone])} />
      {formatBadgeLabel(status)}
    </span>
  );
}

export function PriorityBadge({ priority, className }: { priority: string; className?: string }) {
  const tone = PRIORITY_TONE_MAP[priority] ?? "neutral";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap tracking-tight",
        TONE_CLASSES[tone],
        className,
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[tone])} />
      {formatBadgeLabel(priority)}
    </span>
  );
}
