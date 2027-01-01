import { cn } from "@/lib/utils/cn";

type Tone = "neutral" | "blue" | "amber" | "orange" | "green" | "red";

/* Harmonized muted-editorial tones matching Noir Alabaster surfaces */
const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-[#EFECE6] text-[#4A4842] border-[#E0DBD0]",
  blue: "bg-[#EBF2F7] text-[#25547E] border-[#C9DCEB]",
  amber: "bg-[#F7F1E3] text-[#80602B] border-[#E5D4B0]",
  orange: "bg-[#F8EFE8] text-[#8C4A22] border-[#E6CFC0]",
  green: "bg-[#EAF3EF] text-[#265D4E] border-[#C5DDD3]",
  red: "bg-[#F8ECEC] text-[#8C2F39] border-[#E6C7CA]",
};

const DOT_CLASSES: Record<Tone, string> = {
  neutral: "bg-[#8A857C]",
  blue: "bg-[#25547E]",
  amber: "bg-[#A8844C]",
  orange: "bg-[#B8632E]",
  green: "bg-[#2E6F5E]",
  red: "bg-[#A63D48]",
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
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap tracking-[-0.01em]",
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
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap tracking-[-0.01em]",
        TONE_CLASSES[tone],
        className,
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[tone])} />
      {formatBadgeLabel(priority)}
    </span>
  );
}
