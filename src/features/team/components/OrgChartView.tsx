"use client";

import Link from "next/link";
import { useState } from "react";
import { GitFork, LayoutGrid, Mail, MessageSquare, Phone, Video } from "lucide-react";
import { getOrgTier } from "@/features/connect/services/connect";
import { formatRoleLabel, type MemberDoc } from "@/types/domain";

interface OrgTreeNode {
  member: MemberDoc;
  children: OrgTreeNode[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function getEngagementBadge(member: MemberDoc): { label: string; cls: string } {
  const emp = member.employmentType ?? (member.role === "FREELANCER" ? "FREELANCE" : "IN_HOUSE");
  if (emp === "INTERN") {
    return { label: "Intern", cls: "bg-sky-50 text-sky-800 border-sky-200" };
  }
  if (emp === "FREELANCE") {
    return { label: "Freelance", cls: "bg-amber-50 text-amber-800 border-amber-200" };
  }
  return { label: "In-House", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" };
}

function getTierRank(member: MemberDoc): number {
  const tier = getOrgTier(member.role);
  if (tier === "LEADERSHIP") return 0;
  if (tier === "MANAGEMENT") return 1;
  return 2;
}

/**
 * Builds a cycle-safe reporting tree from `reportsToUid`.
 * Members without an explicit manager fall back to the tier above them
 * so the flowchart stays visually connected.
 */
function buildOrgTree(members: MemberDoc[]): OrgTreeNode[] {
  const byUid = new Map<string, OrgTreeNode>(
    members.map((m) => [m.uid, { member: m, children: [] }]),
  );

  const sorted = [...members].sort((a, b) => {
    const rankDiff = getTierRank(a) - getTierRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.displayName.localeCompare(b.displayName);
  });

  const roots: OrgTreeNode[] = [];
  const attached = new Set<string>();

  const hasCycle = (childUid: string, parentUid: string): boolean => {
    let cursor: string | undefined = parentUid;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === childUid) return true;
      if (seen.has(cursor)) return false;
      seen.add(cursor);
      cursor = byUid.get(cursor)?.member.reportsToUid;
    }
    return false;
  };

  for (const m of sorted) {
    const node = byUid.get(m.uid)!;
    const managerUid = m.reportsToUid;
    if (managerUid && managerUid !== m.uid && byUid.has(managerUid) && !hasCycle(m.uid, managerUid)) {
      byUid.get(managerUid)!.children.push(node);
      attached.add(m.uid);
    }
  }

  for (const m of sorted) {
    if (!attached.has(m.uid)) {
      roots.push(byUid.get(m.uid)!);
    }
  }

  return roots;
}

function OrgNodeCard({
  member,
  managerName,
  isSelf,
  compact = false,
}: {
  member: MemberDoc;
  managerName?: string;
  isSelf: boolean;
  compact?: boolean;
}) {
  const badge = getEngagementBadge(member);

  return (
    <div
      className={`tcu-card-interactive flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-white p-3.5 text-left shadow-xs ${
        compact ? "w-[228px]" : "w-full"
      }`}
    >
      <div>
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--tcu-navy)] text-[11px] font-bold text-white">
            {getInitials(member.displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1">
              <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {member.displayName}
              </span>
              {isSelf ? (
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--text-muted)]">
                  You
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--tcu-blue)]">
              {member.designation || formatRoleLabel(member.role)}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <span
                className={`inline-flex rounded-full border px-1.5 py-0.5 text-[9.5px] font-medium ${badge.cls}`}
              >
                {badge.label}
              </span>
              {member.specialty ? (
                <span className="truncate text-[10px] text-[var(--text-muted)]">
                  {member.specialty}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-2.5 space-y-1 border-t border-[var(--border-subtle)] pt-2 text-[10.5px] text-[var(--text-secondary)]">
          {member.email ? (
            <a
              href={`mailto:${member.email}`}
              className="flex items-center gap-1.5 truncate hover:text-[var(--tcu-blue)] hover:underline"
            >
              <Mail className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
              <span className="truncate">{member.email}</span>
            </a>
          ) : null}
          {member.phone ? (
            <a
              href={`tel:${member.phone}`}
              className="flex items-center gap-1.5 truncate hover:text-[var(--tcu-blue)] hover:underline"
            >
              <Phone className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
              <span className="truncate tabular-nums">{member.phone}</span>
            </a>
          ) : null}
          {managerName && !compact ? (
            <p className="pt-0.5 text-[10.5px] text-[var(--text-muted)]">
              Reports to <span className="font-medium text-[var(--text-secondary)]">{managerName}</span>
            </p>
          ) : null}
        </div>
      </div>

      {!isSelf ? (
        <div className="mt-2.5 flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
          <Link
            href={`/people/connect?dm=${encodeURIComponent(member.uid)}`}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)]"
          >
            <MessageSquare className="h-3 w-3 text-[var(--tcu-blue)]" />
            Message
          </Link>
          <Link
            href={`/people/connect?tab=meetings&call=${encodeURIComponent(member.uid)}`}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--tcu-navy)] px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)]"
          >
            <Video className="h-3 w-3 text-[var(--tcu-lime)]" />
            Call
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function FlowTreeBranch({
  node,
  currentUid,
}: {
  node: OrgTreeNode;
  currentUid?: string;
}) {
  const hasChildren = node.children.length > 0;

  return (
    <div className="flex flex-col items-center">
      <OrgNodeCard
        member={node.member}
        isSelf={Boolean(currentUid && node.member.uid === currentUid)}
        compact
      />

      {hasChildren ? (
        <>
          {/* Vertical stem down from parent */}
          <div className="h-6 w-px bg-[var(--border-strong)]" aria-hidden="true" />

          {/* Horizontal connector + children (self-aligning for arbitrary subtree widths) */}
          <div className="flex items-start justify-center">
            {node.children.map((child, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === node.children.length - 1;
              return (
                <div key={child.member.uid} className="flex flex-col items-center px-2.5">
                  {node.children.length > 1 ? (
                    <div className="flex w-full" aria-hidden="true">
                      <div
                        className={`h-px flex-1 ${isFirst ? "bg-transparent" : "bg-[var(--border-strong)]"}`}
                      />
                      <div
                        className={`h-px flex-1 ${isLast ? "bg-transparent" : "bg-[var(--border-strong)]"}`}
                      />
                    </div>
                  ) : null}
                  <div className="h-5 w-px bg-[var(--border-strong)]" aria-hidden="true" />
                  <FlowTreeBranch node={child} currentUid={currentUid} />
                </div>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}

export function OrgChartView({
  members,
  currentUid,
}: {
  members: MemberDoc[];
  currentUid?: string;
}) {
  const [viewMode, setViewMode] = useState<"flow" | "grid">("flow");
  const activeMembers = members.filter((m) => m.isActive);
  const byUid = new Map(activeMembers.map((m) => [m.uid, m]));
  const roots = buildOrgTree(activeMembers);

  const leadership = activeMembers.filter((m) => getOrgTier(m.role) === "LEADERSHIP");
  const management = activeMembers.filter((m) => getOrgTier(m.role) === "MANAGEMENT");
  const specialists = activeMembers.filter((m) => getOrgTier(m.role) === "TEAM");

  const sections = [
    { key: "leadership", title: "Leadership & Admins", items: leadership },
    { key: "management", title: "Executive Management", items: management },
    { key: "specialists", title: "Employees, Specialists & Interns", items: specialists },
  ].filter((s) => s.items.length > 0);

  if (activeMembers.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-white px-6 py-12 text-center text-sm text-[var(--text-muted)]">
        No active team members yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-muted)]">
          Showing <span className="font-semibold text-[var(--text-primary)]">{activeMembers.length}</span>{" "}
          active team members
        </p>
        <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-white p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode("flow")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              viewMode === "flow"
                ? "bg-[var(--tcu-navy)] text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
            }`}
          >
            <GitFork className="h-3.5 w-3.5" />
            Flow Chart
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              viewMode === "grid"
                ? "bg-[var(--tcu-navy)] text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Tier Grid
          </button>
        </div>
      </div>

      {viewMode === "flow" ? (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-6">
          <div className="mx-auto flex min-w-max flex-col items-center">
            {/* Root Organization Header Node */}
            <div className="rounded-xl bg-[var(--tcu-navy)] px-5 py-2.5 text-center text-white shadow-sm">
              <div className="text-xs font-semibold tracking-wide">The Creative Unit</div>
              <div className="text-[10px] text-white/70">Organization Hierarchy</div>
            </div>

            <div className="h-6 w-px bg-[var(--border-strong)]" aria-hidden="true" />

            {/* Top-level branches */}
            <div className="flex items-start justify-center">
              {roots.map((root, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === roots.length - 1;
                return (
                  <div key={root.member.uid} className="flex flex-col items-center px-3">
                    {roots.length > 1 ? (
                      <div className="flex w-full" aria-hidden="true">
                        <div
                          className={`h-px flex-1 ${isFirst ? "bg-transparent" : "bg-[var(--border-strong)]"}`}
                        />
                        <div
                          className={`h-px flex-1 ${isLast ? "bg-transparent" : "bg-[var(--border-strong)]"}`}
                        />
                      </div>
                    ) : null}
                    <div className="h-5 w-px bg-[var(--border-strong)]" aria-hidden="true" />
                    <FlowTreeBranch node={root} currentUid={currentUid} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {sections.map((section, idx) => (
            <div key={section.key}>
              {idx > 0 ? (
                <div className="mb-4 flex justify-center" aria-hidden="true">
                  <div className="h-6 w-px bg-[var(--border-strong)]" />
                </div>
              ) : null}
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {section.title}
                </h3>
                <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  {section.items.length}
                </span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {section.items.map((member) => {
                  const manager = member.reportsToUid ? byUid.get(member.reportsToUid) : undefined;
                  return (
                    <OrgNodeCard
                      key={member.uid}
                      member={member}
                      managerName={manager?.displayName}
                      isSelf={Boolean(currentUid && member.uid === currentUid)}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
