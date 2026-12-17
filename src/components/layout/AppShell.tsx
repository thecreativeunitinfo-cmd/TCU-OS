"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3,
  Briefcase,
  Calendar,
  Camera,
  CheckSquare,
  ClipboardCheck,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Scissors,
  Send,
  Settings,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const NAV_ITEMS = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/brands", label: "Brands", icon: Briefcase },
  { href: "/content", label: "Content", icon: FileText },
  { href: "/shoots", label: "Shoots", icon: Camera },
  { href: "/editing", label: "Editing Queue", icon: Scissors },
  { href: "/approvals", label: "Approvals", icon: ClipboardCheck },
  { href: "/publishing", label: "Publishing", icon: Send },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/finance", label: "Finance", icon: IndianRupee },
  { href: "/team", label: "Team", icon: Users },
  { href: "/communications", label: "Communications", icon: MessageSquare },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({
  children,
  userEmail,
  userRole,
  authEnabled = false,
}: {
  children: ReactNode;
  userEmail?: string;
  userRole?: string;
  authEnabled?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navContent = (
    <nav aria-label="Primary navigation" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-[var(--tcu-navy)] text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
            )}
          >
            <Icon className={cn("h-4 w-4 shrink-0", active ? "text-[var(--tcu-lime)]" : "")} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-white lg:flex">
        <div className="bg-[var(--tcu-navy)] px-4 py-3">
          <Link href="/overview" className="block">
            <Image
              src="/brand/tcu-logo-light.png"
              alt="The Creative Unit"
              width={148}
              height={38}
              priority
              className="h-auto w-36"
            />
          </Link>
          <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-300">
            Agency OS
          </div>
        </div>
        <div className="tcu-accent-strip" />
        {navContent}
        <div className="border-t border-[var(--border-subtle)] p-3">
          <div className="mb-2 truncate px-2 text-xs text-[var(--text-muted)]">
            {userEmail ?? "Internal Team"}
            {userRole ? ` · ${userRole}` : ""}
          </div>
          {authEnabled ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : null}
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between bg-[var(--tcu-navy)] px-4">
              <Image
                src="/brand/tcu-logo-light.png"
                alt="The Creative Unit"
                width={132}
                height={34}
                className="h-auto w-32"
              />
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1 text-slate-200 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="tcu-accent-strip" />
            {navContent}
          </aside>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <Calendar className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
              <span>The Creative Unit · IST · INR</span>
            </div>
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--tcu-blue)]">
            TCU Agency OS
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
