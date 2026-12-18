import { cn } from "@/lib/utils/cn";

/**
 * Six-layer stepped decorative stripe motif derived directly from The Creative Unit
 * "unit." box stack: Orange → Red → Teal → Yellow → Magenta → Purple.
 * Decorative only — never carries semantic state.
 */
export function SteppedStripes({
  className,
  align = "left",
  compact = false,
}: {
  className?: string;
  align?: "left" | "right";
  compact?: boolean;
}) {
  const h = compact ? "h-[2px]" : "h-[3px]";
  const widths = [
    { color: "bg-[#f06522]", w: "w-[58%]" },
    { color: "bg-[#ff0101]", w: "w-[66%]" },
    { color: "bg-[#7dcdcb]", w: "w-[74%]" },
    { color: "bg-[#ead51b]", w: "w-[82%]" },
    { color: "bg-[#ee00ae]", w: "w-[91%]" },
    { color: "bg-[#c600ee]", w: "w-full" },
  ];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none flex w-full flex-col",
        align === "right" ? "items-end" : "items-start",
        className,
      )}
    >
      {widths.map((layer, idx) => (
        <span key={idx} className={cn("block", h, layer.color, layer.w)} />
      ))}
    </div>
  );
}
