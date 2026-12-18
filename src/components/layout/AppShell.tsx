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
  PanelLeftClose,
  Plus,
  Scissors,
  Search,
  Send,
  Settings,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { RouteTransitionShell } from "@/components/ui/RouteTransitionShell";
import { getFirebaseClientServices } from "@/lib/firebase-client/client";
import { cn } from "@/lib/utils/cn";
import { formatRoleLabel } from "@/types/domain";

const PRIMARY_NAV_ITEMS = [
  {
    href: "/overview",
    label: "Dashboard",
    icon: LayoutDashboard,
    matchPrefixes: ["/overview"],
  },
  {
    href: "/brands",
    label: "Brands",
    icon: Briefcase,
    matchPrefixes: ["/brands", "/brands/communications"],
  },
  {
    href: "/content",
    label: "Content",
    icon: FileText,
    matchPrefixes: ["/content", "/production/shoots", "/production/editing", "/production/approvals", "/production/publishing"],
  },
  {
    href: "/tasks",
    label: "Tasks",
    icon: CheckSquare,
    matchPrefixes: ["/tasks"],
  },
  {
    href: "/finance",
    label: "Finance",
    icon: IndianRupee,
    matchPrefixes: ["/finance", "/finance/reports"],
  },
  {
    href: "/people/team",
    label: "Team",
    icon: Users,
    matchPrefixes: ["/people/team"],
  },
] as const;

const ALL_NAV_ITEMS = [
  { href: "/overview", label: "Dashboard", icon: LayoutDashboard, group: "Core", keywords: "overview kpi home dashboard" },
  { href: "/brands", label: "Brands", icon: Briefcase, group: "Core", keywords: "clients directory accounts" },
  { href: "/content", label: "Content", icon: FileText, group: "Core", keywords: "reels posts briefs pipeline" },
  { href: "/tasks", label: "Tasks", icon: CheckSquare, group: "Core", keywords: "workload overdue my tasks" },
  { href: "/finance", label: "Finance", icon: IndianRupee, group: "Core", keywords: "invoices payments expenses" },
  { href: "/people/team", label: "Team", icon: Users, group: "Core", keywords: "members roles invitations org chart" },
  { href: "/people/connect", label: "Connect (Chat & Calls)", icon: MessageSquare, group: "Core", keywords: "messages dm chat video call meetings" },
  { href: "/people/team?tab=orgchart", label: "Org Chart", icon: Users, group: "Core", keywords: "hierarchy org chart reporting employees interns" },
  { href: "/production/shoots", label: "Shoots", icon: Camera, group: "Production", keywords: "calendar crew production" },
  { href: "/production/editing", label: "Editing Queue", icon: Scissors, group: "Production", keywords: "drafts cuts video" },
  { href: "/production/approvals", label: "Approvals", icon: ClipboardCheck, group: "Production", keywords: "internal client review" },
  { href: "/production/publishing", label: "Publishing", icon: Send, group: "Production", keywords: "schedule metrics social" },
  { href: "/brands/communications", label: "Communications", icon: MessageSquare, group: "Accounts", keywords: "whatsapp calls followups" },
  { href: "/finance/reports", label: "Reports", icon: BarChart3, group: "Insights", keywords: "analytics csv export" },
  { href: "/account/notifications", label: "Notifications", icon: Bell, group: "Account", keywords: "alerts digest unread reminders" },
  { href: "/account/settings", label: "Settings", icon: Settings, group: "Account", keywords: "timezone currency org" },
  { href: "/account/profile", label: "My Profile", icon: UserCircle, group: "Account", keywords: "account password profile security logout" },
] as const;

function getInitials(label?: string): string {
  if (!label) return "TC";
  const base = label.includes("@") ? (label.split("@")[0] ?? "tc") : label;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return base.slice(0, 2).toUpperCase();
}

export function AppShell({
  children,
  userEmail,
  userDisplayName,
  userRole,
  authEnabled = false,
  canAccessFinance = true,
  canAccessTeam = true,
}: {
  children: ReactNode;
  userEmail?: string;
  userDisplayName?: string;
  userRole?: string;
  authEnabled?: boolean;
  canAccessFinance?: boolean;
  canAccessTeam?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState<
    Array<{ id: string; title: string; message: string; linkHref?: string; createdAt: string }>
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [globalHits, setGlobalHits] = useState<
    Array<{ id: string; category: string; title: string; subtitle: string; href: string }>
  >([]);
  const [searchingGlobal, setSearchingGlobal] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const visibleNavItems = useMemo(
    () =>
      PRIMARY_NAV_ITEMS.filter((item) => {
        if (item.href === "/finance" && !canAccessFinance) return false;
        if (item.href === "/people/team" && !canAccessTeam) return false;
        return true;
      }),
    [canAccessFinance, canAccessTeam],
  );

  const visibleSearchItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter((item) => {
        if (item.href === "/finance" && !canAccessFinance) return false;
        if (item.href === "/people/team" && !canAccessTeam) return false;
        return true;
      }),
    [canAccessFinance, canAccessTeam],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visibleSearchItems.slice(0, 6);
    return visibleSearchItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [searchQuery, visibleSearchItems]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setGlobalHits([]);
      setSearchingGlobal(false);
      return;
    }

    const controller = new AbortController();
    setSearchingGlobal(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const payload = (await res.json()) as {
          data?: Array<{ id: string; category: string; title: string; subtitle: string; href: string }>;
        };
        setGlobalHits(payload.data ?? []);
      } catch {
        // ignore aborted or transient errors
      } finally {
        setSearchingGlobal(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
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
        setNotifOpen(false);
        setAccountOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadUnreadSummary() {
      try {
        const res = await fetch("/api/v1/account/notifications?unreadOnly=true&limit=5");
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          data?: {
            items: Array<{
              id: string;
              title: string;
              message: string;
              linkHref?: string;
              createdAt: string;
            }>;
            unreadCount: number;
          };
        };
        if (!cancelled && json.data) {
          setUnreadNotifs(json.data.items);
          setUnreadCount(json.data.unreadCount);
        }
      } catch {
        // non-fatal header bell badge lookup
      }
    }

    void loadUnreadSummary();
    function handleSync() {
      void loadUnreadSummary();
    }
    window.addEventListener("tcu:notifications-updated", handleSync);
    return () => {
      cancelled = true;
      window.removeEventListener("tcu:notifications-updated", handleSync);
    };
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    setAccountOpen(false);
    setMobileOpen(false);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      try {
        const { auth } = getFirebaseClientServices();
        await signOut(auth);
      } catch {
        // Ignore client SDK sign-out failures in non-browser/dev contexts
      }
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("tcu:sidebar-collapsed");
      if (saved === "true") setSidebarCollapsed(true);
    } catch {
      // ignore storage access issues
    }
  }, []);

  function toggleSidebarCollapse() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("tcu:sidebar-collapsed", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function renderNavContent(isCompact: boolean) {
    return (
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = item.matchPrefixes.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
          );
          return (
            <Link
              key={item.href}
              href={item.href}
              title={isCompact ? item.label : undefined}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group flex items-center rounded-lg text-sm font-medium transition-colors",
                isCompact ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2",
                active
                  ? "bg-[var(--tcu-navy)] text-white shadow-2xs"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-white" : "text-[var(--text-muted)] group-hover:text-[var(--tcu-blue)]",
                )}
              />
              {!isCompact && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    );
  }

  function renderUserFooter(isCompact: boolean) {
    const label = userDisplayName || userEmail || "Internal Team";
    return (
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-2.5">
        <Link
          href="/account/profile"
          onClick={() => setMobileOpen(false)}
          title={isCompact ? `${label} · Account Profile` : "Open Account Profile"}
          className={cn(
            "flex items-center gap-2.5 rounded-lg p-1 transition hover:bg-[var(--bg-subtle)]",
            isCompact ? "justify-center" : "",
          )}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--tcu-navy)] text-[11px] font-bold text-[var(--tcu-lime)]">
            {getInitials(userDisplayName ?? userEmail)}
          </span>
          {!isCompact && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {label}
              </div>
              <div className="truncate text-[11px] text-[var(--text-muted)]">
                {formatRoleLabel(userRole)}
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          title={isCompact ? (authEnabled ? "Log out" : "Dev Bypass Active") : undefined}
          disabled={loggingOut || !authEnabled}
          onClick={handleLogout}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          {!isCompact && (
            <span>{loggingOut ? "Signing out..." : authEnabled ? "Log out" : "Auth Bypass"}</span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-white transition-[width] duration-200 lg:flex print:hidden",
          sidebarCollapsed ? "w-[72px]" : "w-60",
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center bg-[var(--tcu-navy)]",
            sidebarCollapsed ? "justify-center px-2" : "justify-between gap-2 px-4",
          )}
        >
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex items-center justify-center rounded-[9px] transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Image
                src="/brand/tcu-icon.png"
                alt="Expand sidebar"
                width={34}
                height={34}
                unoptimized
                priority
                className="h-8.5 w-8.5 rounded-[8px]"
              />
            </button>
          ) : (
            <>
              <Link href="/overview" className="block min-w-0">
                <Image
                  src="/brand/tcu-logo-light.png"
                  alt="The Creative Unit"
                  width={132}
                  height={34}
                  priority
                  className="h-auto w-28"
                />
              </Link>
              <button
                type="button"
                onClick={toggleSidebarCollapse}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
        {renderNavContent(sidebarCollapsed)}
        {renderUserFooter(sidebarCollapsed)}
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
                className="h-auto w-28"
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
            {renderNavContent(false)}
            {renderUserFooter(false)}
          </aside>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-white/90 px-4 backdrop-blur-md lg:px-8 print:hidden">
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
                placeholder="Search brands, content, shoots, or modules... (Ctrl+K)"
                aria-label="Global search"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--tcu-blue)] focus:bg-white focus:ring-2 focus:ring-[var(--tcu-blue)]/15 focus:outline-none"
              />
              {searchOpen ? (
                <div className="animate-tcu-in absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-xl">
                  {searchResults.length === 0 && globalHits.length === 0 && !searchingGlobal ? (
                    <div className="px-3 py-3 text-xs text-[var(--text-muted)]">
                      No matching modules or records
                    </div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto py-1">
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
                      {searchingGlobal ? (
                        <div className="border-t border-[var(--border-subtle)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
                          Searching records...
                        </div>
                      ) : null}
                      {globalHits.length > 0 ? (
                        <div className="border-t border-[var(--border-subtle)] pt-1">
                          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            Records
                          </div>
                          {globalHits.map((hit) => (
                            <button
                              key={`${hit.category}-${hit.id}`}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setSearchOpen(false);
                                setSearchQuery("");
                                router.push(hit.href);
                              }}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[var(--bg-canvas)]"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-medium text-[var(--text-primary)]">
                                  {hit.title}
                                </div>
                                <div className="truncate text-[10.5px] text-[var(--text-muted)]">
                                  {hit.subtitle}
                                </div>
                              </div>
                              <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                                {hit.category}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : null}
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
                    href="/production/shoots?new=1"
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
                  <Link
                    href="/production/publishing?new=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <Send className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    Schedule Post
                  </Link>
                  <Link
                    href="/brands/communications?new=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    Log Communication
                  </Link>
                  <div className="my-1 border-t border-[var(--border-subtle)]" />
                  <Link
                    href="/people/team?invite=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <Users className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    Invite Team Member
                  </Link>
                  <Link
                    href="/account/settings"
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
              href="/people/connect"
              title="Connect (Messages & Video Calls)"
              aria-label="Connect (Messages & Video Calls)"
              className="rounded-lg p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--tcu-blue)]"
            >
              <MessageSquare className="h-4.5 w-4.5" />
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setQuickCreateOpen(false);
                  setSearchOpen(false);
                  setAccountOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative inline-flex rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--tcu-magenta)] px-1 text-[9px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-lg">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Notifications ({unreadCount} unread)
                    </span>
                    <Link
                      href="/account/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-[var(--tcu-navy)] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  {unreadNotifs.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[var(--text-muted)]">
                      No unread alerts right now.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {unreadNotifs.map((n) => (
                        <Link
                          key={n.id}
                          href={n.linkHref || "/account/notifications"}
                          onClick={() => setNotifOpen(false)}
                          className="block px-3.5 py-2.5 transition hover:bg-[var(--bg-subtle)]"
                        >
                          <div className="text-xs font-semibold text-[var(--text-primary)]">
                            {n.title}
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                            {n.message}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Account Profile & Logout Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((prev) => !prev);
                  setNotifOpen(false);
                  setQuickCreateOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="Account menu"
                aria-expanded={accountOpen}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--tcu-navy)] text-[10px] font-bold text-[var(--tcu-lime)]">
                  {getInitials(userDisplayName ?? userEmail)}
                </span>
                <span className="hidden max-w-[120px] truncate sm:inline">
                  {userDisplayName || userEmail || "Account"}
                </span>
                <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-60 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-lg">
                  <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-3.5 py-2.5">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {userDisplayName || "TCU Team Member"}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-muted)]">
                      {userEmail}
                    </div>
                    {userRole && (
                      <span className="mt-1 inline-block rounded bg-[var(--tcu-navy)] px-1.5 py-0.5 text-[9.5px] font-semibold text-white">
                        {formatRoleLabel(userRole)}
                      </span>
                    )}
                  </div>
                  <div className="py-1">
                    <Link
                      href="/account/profile"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                    >
                      <UserCircle className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                      My Profile &amp; Password
                    </Link>
                    <Link
                      href="/account/settings"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                    >
                      <Settings className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                      Organization Settings
                    </Link>
                  </div>
                  <div className="border-t border-[var(--border-subtle)] py-1">
                    <button
                      type="button"
                      disabled={loggingOut || !authEnabled}
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {loggingOut ? "Signing out..." : authEnabled ? "Log out" : "Auth Bypass Active"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">
          <RouteTransitionShell>{children}</RouteTransitionShell>
        </main>
        <footer className="mx-auto mt-4 w-full max-w-7xl px-4 pb-6 lg:px-8 print:hidden">
          <div className="flex flex-col items-start justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
            <span>The Creative Unit · Agency Workspace</span>
            <span>Chhatrapati Sambhajinagar · thecreativeunit.in</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
