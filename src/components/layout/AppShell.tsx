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
  ChevronRight,
  ClipboardCheck,
  FileText,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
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
    label: "Command",
    items: [
      { href: "/overview", label: "Dashboard", icon: LayoutDashboard, keywords: "overview kpi home dashboard" },
      { href: "/tasks", label: "Tasks", icon: CheckSquare, keywords: "workload overdue my tasks" },
      { href: "/notifications", label: "Notifications", icon: Bell, keywords: "alerts digest unread reminders" },
    ],
  },
  {
    label: "Accounts",
    items: [
      { href: "/brands", label: "Brands", icon: Briefcase, keywords: "clients directory accounts" },
      { href: "/communications", label: "Communications", icon: MessageSquare, keywords: "whatsapp calls followups" },
    ],
  },
  {
    label: "Production Studio",
    items: [
      { href: "/content", label: "Content", icon: FileText, keywords: "reels posts briefs pipeline" },
      { href: "/shoots", label: "Shoots", icon: Camera, keywords: "calendar crew production" },
      { href: "/editing", label: "Editing Queue", icon: Scissors, keywords: "drafts cuts video" },
      { href: "/approvals", label: "Approvals", icon: ClipboardCheck, keywords: "internal client review" },
      { href: "/publishing", label: "Publishing", icon: Send, keywords: "schedule metrics social" },
    ],
  },
  {
    label: "Finance & Insights",
    items: [
      { href: "/finance", label: "Finance", icon: IndianRupee, keywords: "invoices payments expenses" },
      { href: "/reports", label: "Reports", icon: BarChart3, keywords: "analytics csv export" },
    ],
  },
  {
    label: "Organization",
    items: [
      { href: "/team", label: "Team", icon: Users, keywords: "members roles invitations" },
      { href: "/settings", label: "Settings", icon: Settings, keywords: "timezone currency org" },
    ],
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState<
    Array<{ id: string; title: string; message: string; linkHref?: string; createdAt: string }>
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [globalHits, setGlobalHits] = useState<
    Array<{ id: string; category: string; title: string; subtitle: string; href: string }>
  >([]);
  const [searchingGlobal, setSearchingGlobal] = useState(false);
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
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadUnreadSummary() {
      try {
        const res = await fetch("/api/v1/notifications?unreadOnly=true&limit=5");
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
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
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

  function toggleGroup(label: string) {
    setCollapsedGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  }

  function renderNavContent(isCompact: boolean) {
    return (
      <nav aria-label="Primary navigation" className="flex-1 space-y-3.5 overflow-y-auto px-2.5 py-3">
        {NAV_GROUPS.map((group) => {
          const isGroupCollapsed = !isCompact && Boolean(collapsedGroups[group.label]);
          return (
            <div key={group.label}>
              {isCompact ? (
                <div className="mx-2 mb-1.5 border-t border-[var(--border-subtle)] first:hidden" />
              ) : (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label)}
                  className="mb-1 flex w-full items-center justify-between px-2.5 py-0.5 text-left text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <span>{group.label}</span>
                  {isGroupCollapsed ? (
                    <ChevronRight className="h-3 w-3 opacity-60" />
                  ) : (
                    <ChevronDown className="h-3 w-3 opacity-45" />
                  )}
                </button>
              )}
              {!isGroupCollapsed && (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const isNotifications = item.href === "/notifications";
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        title={isCompact ? item.label : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "group relative flex items-center rounded-lg text-[13px] font-medium transition-colors",
                          isCompact ? "justify-center px-2 py-2" : "justify-between px-2.5 py-1.5",
                          active
                            ? "bg-[var(--tcu-navy)] text-white shadow-2xs"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                        )}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              active ? "text-[var(--tcu-lime)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
                            )}
                          />
                          {!isCompact && <span className="truncate">{item.label}</span>}
                        </span>
                        {isNotifications && unreadCount > 0 && (
                          isCompact ? (
                            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-600" />
                          ) : (
                            <span
                              className={cn(
                                "ml-2 inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                                active
                                  ? "bg-[var(--tcu-lime)] text-[var(--tcu-navy)]"
                                  : "bg-rose-600 text-white",
                              )}
                            >
                              {unreadCount > 99 ? "99+" : unreadCount}
                            </span>
                          )
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    );
  }

  function renderUserFooter(isCompact: boolean) {
    return (
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-2.5">
        <div className={cn("flex items-center gap-2.5", isCompact ? "justify-center" : "px-1")}>
          <span
            title={isCompact ? `${userEmail ?? "Internal Team"} (${userRole ?? "TCU Member"})` : undefined}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--tcu-navy)] text-[11px] font-bold text-[var(--tcu-lime)]"
          >
            {getInitials(userEmail)}
          </span>
          {!isCompact && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {userEmail ?? "Internal Team"}
              </div>
              <div className="truncate text-[11px] text-[var(--text-muted)]">
                {userRole ? userRole.replaceAll("_", " ") : "TCU Member"}
              </div>
            </div>
          )}
        </div>
        {authEnabled ? (
          <button
            type="button"
            title={isCompact ? "Sign out" : undefined}
            onClick={handleLogout}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isCompact && <span>Sign out</span>}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-white transition-[width] duration-200 lg:flex print:hidden",
          sidebarCollapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div
          className={cn(
            "bg-[var(--tcu-navy)] py-3",
            sidebarCollapsed ? "flex flex-col items-center gap-2 px-2" : "px-3.5",
          )}
        >
          <div className={cn("flex items-center", sidebarCollapsed ? "justify-center" : "justify-between gap-2")}>
            <Link href="/overview" className="block min-w-0">
              {sidebarCollapsed ? (
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-xs font-extrabold tracking-tight text-[var(--tcu-lime)]">
                  TCU
                </span>
              ) : (
                <Image
                  src="/brand/tcu-logo-light.png"
                  alt="The Creative Unit"
                  width={140}
                  height={36}
                  priority
                  className="h-auto w-32"
                />
              )}
            </Link>
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="rounded-md p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>
          {!sidebarCollapsed && (
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                TCU-OS
              </span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--tcu-lime)]">
                IST · INR
              </span>
            </div>
          )}
        </div>
        <div className="tcu-accent-strip" />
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
            {renderNavContent(false)}
            {renderUserFooter(false)}
          </aside>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-white/95 px-4 backdrop-blur-xs lg:px-8 print:hidden">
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
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pr-3 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:bg-white focus:outline-none"
              />
              {searchOpen ? (
                <div className="absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-lg">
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
                  <Link
                    href="/publishing?new=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <Send className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    Schedule Post
                  </Link>
                  <Link
                    href="/communications?new=1"
                    onClick={() => setQuickCreateOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                    Log Communication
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

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setQuickCreateOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative inline-flex rounded-lg border border-[var(--border-subtle)] bg-white p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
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
                      href="/notifications"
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
                          href={n.linkHref || "/notifications"}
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
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
