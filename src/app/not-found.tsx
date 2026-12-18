import Link from "next/link";
import {
  ArrowLeft,
  Briefcase,
  CheckSquare,
  LogIn,
  MessageSquare,
} from "lucide-react";
import { TcuStackedMark } from "@/components/ui/TcuLoader";

const QUICK_LINKS = [
  { href: "/brands", label: "Brands", icon: Briefcase },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/people/connect", label: "Connect", icon: MessageSquare },
] as const;

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--bg-canvas)] px-4 py-12 text-center">
      {/* Subtle animated ambient glows echoing TCU brand accents */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#2B5B84]/10 blur-3xl animate-tcu-float"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-[#4D7C6F]/12 blur-3xl animate-tcu-float"
        style={{ animationDelay: "1.4s" }}
        aria-hidden="true"
      />

      <div className="animate-tcu-in relative z-10 w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-white/95 p-8 shadow-sm backdrop-blur-xs">
        <div className="flex justify-center animate-tcu-float">
          <TcuStackedMark size={64} />
        </div>

        <div className="mt-6 text-6xl font-extrabold tracking-tighter text-[#00112C]/12 select-none">
          404
        </div>

        <div className="-mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold text-[var(--tcu-blue)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#4D7C6F] ring-2 ring-[#132238]/15 tcu-loader-dot" />
          Route moved or not found
        </div>

        <h1 className="mt-3 text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Looks like this desk is empty
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          We couldn&apos;t find that page in The Creative Unit workspace. It may have been moved
          during our latest update or the link is no longer active.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/overview"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[var(--tcu-navy-hover)] hover:shadow-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:-translate-y-0.5 hover:bg-[var(--bg-canvas)]"
          >
            <LogIn className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
            Sign In
          </Link>
        </div>

        <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">Or jump straight to</p>
          <div className="mt-2.5 flex flex-wrap justify-center gap-2">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:bg-white hover:text-[var(--text-primary)]"
                >
                  <Icon className="h-3 w-3 text-[var(--tcu-blue)]" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <p className="relative z-10 mt-6 text-xs text-[var(--text-muted)]">
        The Creative Unit · Agency Workspace · thecreativeunit.in
      </p>
    </div>
  );
}
