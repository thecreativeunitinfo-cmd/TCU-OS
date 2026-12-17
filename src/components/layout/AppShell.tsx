"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BarChart3,
  Bell,
  Briefcase,
  Camera,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Scissors,
  Search,
  Send,
  Settings,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [{ href: "/overview", label: "Overview", icon: LayoutDashboard, keywords: "kpi home dashboard" }],
  },
  {
    label: "Client & Content",
    items: [
      { href: "/brands", label: "Brands", icon: Briefcase, keywords: "clients directory br01" },
      { href: "/content", label: "Content", icon: FileText, keywords: "reels posts briefs pipeline" },
      { href: "/shoots", label: "Shoots", icon: Camera, keywords: "calendar crew production" },
      { href: "/editing", label: "Editing Queue", icon: Scissors, keywords: "drafts cuts video" },
      { href: "/approvals", label: "Approvals", icon: ClipboardCheck, keywords: "internal client review" },
      { href: "/publishing", label: "Publishing", icon: Send, keywords: "schedule metrics social" },
    ],
  },
  {
    label: "Operations & Finance",
    items: [
      { href: "/tasks", label: "Tasks", icon: CheckSquare, keywords: "workload overdue my tasks" },
      { href: "/finance", label: "Finance", icon: IndianRupee, keywords: "invoices payments expenses" },
      { href: "/team", label: "Team", icon: Users, keywords: "members roles invitations" },
      { href: "/communications", label: "Communications", icon: MessageSquare, keywords: "whatsapp calls followups" },
      { href: "/reports", label: "Reports", icon: BarChart3, keywords: "analytics csv export" },
    ],
  },
  {
    label: "Administration",
    items: [{ href: "/settings", label: "Settings", icon: Settings, keywords: "timezone currency org" }],
  },
] as const;

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label })),
);

function getInitials(email?: string): string {
  if (!email) return "TC";
  const namePart = email.split("@")[0] ?? "tc";
  const parts = namePart.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return namePart.slice(0, 2).toUpperCase();
}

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
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ALL_NAV_ITEMS.slice(0, 6);
    return ALL_NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setQuickCreateOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navContent = (
    <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
            {group.label}
          </div>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-[var(--tcu-navy)] text-white shadow-2xs"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                  )}
                >
                  <Icon
                    className={cn("h-4 w-4 shrink-0", active ? "text-[var(--tcu-lime)]" : "")}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const userFooter = (
    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3">
      <div className="flex items-center gap-2.5 px-1">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--tcu-navy)] text-[11px] font-bold text-[var(--tcu-lime)]">
          {getInitials(userEmail)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
            {userEmail ?? "Internal Team"}
          </div>
          <div className="truncate text-[11px] text-[var(--text-muted)]">
            {userRole ? userRole.replaceAll("_", " ") : "TCU Member"}
          </div>
        </div>
      </div>
      {authEnabled ? (
        <button
          type="button"
          onClick={handleLogout}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-white lg:flex">
        <div className="bg-[var(--tcu-navy)] px-4 py-3.5">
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
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
              TCU-OS
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--tcu-lime)]">
              IST · INR
            </span>
          </div>
        </div>
        <div className="tcu-accent-strip" />
        {navContent}
        {userFooter}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/45"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-68 flex-col bg-white shadow-xl">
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
            {userFooter}
          </aside>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-white/95 px-4 backdrop-blur-xs lg:px-8">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Quick-jump global search */}
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Jump to module... (Ctrl+K)"
                aria-label="Quick navigation search"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
              />
              {searchOpen ? (
                <div className="absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-lg">
                  {searchResults.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-[var(--text-muted)]">
                      No matching modules
                    </div>
                  ) : (
                    <div className="max-h-64 overflow-y-auto py-1">
                      {searchResults.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.href}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSearchOpen(false);
                              setSearchQuery("");
                              router.push(item.href);
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--bg-canvas)]"
                          >
                            <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                              <Icon className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                              {item.label}
                            </span>
                            <span className="text-[10.5px] text-[var(--text-muted)]">
                              {item.group}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Create menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickCreateOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--tcu-navy-hover)]"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                <span className="hidden sm:inline">Quick Create</span>
                <ChevronDown className="h-3 w-3 opacity-80" />
              </button>
              {quickCreateOpen ? (
                <div className="absolute right-0 z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white py-1 shadow-lg">
                  <Link
                    href="/brands?new=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <Briefcase className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    New Brand
                  </Link>
                  <Link
                    href="/content?new=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    New Content
                  </Link>
                  <Link
                    href="/shoots?new=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <Camera className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    New Shoot
                  </Link>
                  <Link
                    href="/tasks?new=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <CheckSquare className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    New Task
                  </Link>
                  <div className="my-1 border-t border-[var(--border-subtle)]" />
                  <Link
                    href="/team?invite=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <Users className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    Invite Team Member
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <Settings className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    Organization Settings
                  </Link>
                </div>
              ) : null}
            </div>

            <Link
              href="/overview"
              aria-label="Notifications"
              title="Notifications arrive in Phase 6"
              className="hidden rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] sm:inline-flex"
            >
              <Bell className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
