"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CalendarPlus,
  ExternalLink,
  Hash,
  MessageSquare,
  PhoneOff,
  Send,
  Trash2,
  Video,
} from "lucide-react";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { StatusBadge } from "@/components/domain/StatusBadge";
import { PageHeader } from "@/components/layout/PageHeader";
import { ModalDialog } from "@/components/ui/ModalDialog";
import {
  DEFAULT_TEAM_CHANNELS,
  buildDmChannelId,
  buildMeetingRoomUrl,
  type MeetingDoc,
  type TeamMessageDoc,
} from "@/features/connect/services/connect";
import { formatRoleLabel, type MemberDoc } from "@/types/domain";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function ConnectWorkspaceClient({
  currentUid,
  currentName,
  members,
  initialMeetings,
  initialTab = "messages",
  initialDmUid,
  initialCallUid,
  initialRoomSlug,
}: {
  currentUid: string;
  currentName: string;
  members: MemberDoc[];
  initialMeetings: MeetingDoc[];
  initialTab?: "messages" | "meetings";
  initialDmUid?: string;
  initialCallUid?: string;
  initialRoomSlug?: string;
}) {
  const [tab, setTab] = useState<"messages" | "meetings">(initialTab);
  const [channelId, setChannelId] = useState<string>(() =>
    initialDmUid && initialDmUid !== currentUid
      ? buildDmChannelId(currentUid, initialDmUid)
      : "general",
  );
  const [messages, setMessages] = useState<TeamMessageDoc[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [msgError, setMsgError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Meetings & video calls state
  const [meetings, setMeetings] = useState<MeetingDoc[]>(initialMeetings);
  const [activeRoomSlug, setActiveRoomSlug] = useState<string | null>(initialRoomSlug ?? null);
  const [activeRoomTitle, setActiveRoomTitle] = useState<string>("TCU Video Call");
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [meetTitle, setMeetTitle] = useState("");
  const [meetAgenda, setMeetAgenda] = useState("");
  const [meetStartsAt, setMeetStartsAt] = useState("");
  const [meetDuration, setMeetDuration] = useState("30");
  const [meetAttendees, setMeetAttendees] = useState<string[]>(
    initialCallUid && initialCallUid !== currentUid ? [initialCallUid] : [],
  );
  const [meetBusy, setMeetBusy] = useState(false);
  const [meetError, setMeetError] = useState<string | null>(null);

  const otherMembers = useMemo(
    () => members.filter((m) => m.isActive && m.uid !== currentUid),
    [members, currentUid],
  );

  const activeChannelMeta = useMemo(() => {
    const ch = DEFAULT_TEAM_CHANNELS.find((c) => c.id === channelId);
    if (ch) return { title: ch.name, subtitle: ch.description, isDm: false };
    if (channelId.startsWith("dm:")) {
      const targetUid = channelId
        .slice(3)
        .split("__")
        .find((id) => id !== currentUid);
      const target = members.find((m) => m.uid === targetUid);
      return {
        title: target ? target.displayName : "Direct Message",
        subtitle: target ? formatRoleLabel(target.role) : "Private 1-on-1 chat",
        isDm: true,
        targetUid,
      };
    }
    return { title: "#general", subtitle: "Agency-wide updates", isDm: false };
  }, [channelId, currentUid, members]);

  useEffect(() => {
    if (tab !== "messages") return;
    let active = true;

    async function loadMessages(showLoading: boolean) {
      if (showLoading) setLoadingMsgs(true);
      try {
        const res = await fetch(`/api/v1/connect/messages?channelId=${encodeURIComponent(channelId)}`);
        if (!res.ok) return;
        const json = (await res.json()) as { data?: TeamMessageDoc[] };
        if (active && json.data) {
          setMessages(json.data);
        }
      } catch {
        // silent poll retry
      } finally {
        if (active && showLoading) setLoadingMsgs(false);
      }
    }

    void loadMessages(true);
    const interval = setInterval(() => void loadMessages(false), 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [channelId, tab]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, channelId]);

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    setMsgError(null);
    try {
      const res = await fetch("/api/v1/connect/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId, body }),
      });
      const json = (await res.json()) as {
        data?: TeamMessageDoc;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Failed to send message.");
      }
      setMessages((prev) => [...prev, json.data!]);
      setDraft("");
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  }

  async function startInstantCall(title: string, attendeeIds: string[]) {
    setMeetBusy(true);
    setMeetError(null);
    try {
      const res = await fetch("/api/v1/connect/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          attendeeIds,
          durationMinutes: 30,
          instant: true,
        }),
      });
      const json = (await res.json()) as {
        data?: MeetingDoc;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Could not start video call.");
      }
      setMeetings((prev) => [json.data!, ...prev]);
      setActiveRoomSlug(json.data.roomSlug);
      setActiveRoomTitle(json.data.title);
      setTab("meetings");
    } catch (err) {
      setMeetError(err instanceof Error ? err.message : "Could not start video call.");
    } finally {
      setMeetBusy(false);
    }
  }

  async function handleScheduleMeeting(e: FormEvent) {
    e.preventDefault();
    setMeetBusy(true);
    setMeetError(null);
    try {
      const startsAtIso = meetStartsAt
        ? new Date(meetStartsAt).toISOString()
        : new Date().toISOString();
      const res = await fetch("/api/v1/connect/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: meetTitle.trim(),
          agenda: meetAgenda.trim() || undefined,
          startsAt: startsAtIso,
          durationMinutes: Number(meetDuration || 30),
          attendeeIds: meetAttendees,
          instant: false,
        }),
      });
      const json = (await res.json()) as {
        data?: MeetingDoc;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Could not schedule meeting.");
      }
      setMeetings((prev) => [json.data!, ...prev]);
      setMeetTitle("");
      setMeetAgenda("");
      setMeetStartsAt("");
      setMeetAttendees([]);
      setMeetingModalOpen(false);
    } catch (err) {
      setMeetError(err instanceof Error ? err.message : "Could not schedule meeting.");
    } finally {
      setMeetBusy(false);
    }
  }

  async function handleDeleteMeeting(meetingId: string) {
    try {
      const res = await fetch(`/api/v1/connect/meetings/${meetingId}`, { method: "DELETE" });
      if (res.ok) {
        setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
      }
    } catch {
      // ignore transient network failure
    }
  }

  // Trigger 1-on-1 call helper if navigated from Org Chart ?call=<uid>
  const callTarget = initialCallUid
    ? members.find((m) => m.uid === initialCallUid)
    : undefined;

  return (
    <div>
      <PageHeader
        eyebrow="Team Collaboration"
        title="Connect"
        description="Internal channels, direct messages for employees & interns, video calls, and scheduled meetings with in-app alerts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={meetBusy}
              onClick={() =>
                void startInstantCall(
                  callTarget ? `${currentName} × ${callTarget.displayName}` : "TCU Quick Call",
                  callTarget ? [callTarget.uid] : [],
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-60"
            >
              <Video className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
              {meetBusy ? "Starting..." : "Instant Video Call"}
            </button>
            <button
              type="button"
              onClick={() => setMeetingModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-canvas)]"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
              Schedule Meeting
            </button>
          </div>
        }
      />

      <div className="mb-4 flex items-center gap-1 border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => setTab("messages")}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
            tab === "messages"
              ? "border-[var(--tcu-blue)] text-[var(--tcu-navy)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Messages
        </button>
        <button
          type="button"
          onClick={() => setTab("meetings")}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
            tab === "meetings"
              ? "border-[var(--tcu-blue)] text-[var(--tcu-navy)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Video className="h-3.5 w-3.5" />
          Meetings &amp; Calls ({meetings.length})
        </button>
      </div>

      {meetError ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
        >
          {meetError}
        </div>
      ) : null}

      {tab === "messages" ? (
        <div className="grid min-h-[540px] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs lg:grid-cols-[240px_1fr]">
          {/* Channels & DMs sidebar */}
          <aside className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3 lg:border-r lg:border-b-0">
            <div className="px-2 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Channels
            </div>
            <div className="mt-1.5 space-y-0.5">
              {DEFAULT_TEAM_CHANNELS.map((ch) => {
                const active = channelId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChannelId(ch.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                      active
                        ? "bg-[var(--tcu-navy)] text-white"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Hash className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    <span className="truncate">{ch.id}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 px-2 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Direct Messages
            </div>
            <div className="mt-1.5 max-h-64 space-y-0.5 overflow-y-auto">
              {otherMembers.length === 0 ? (
                <p className="px-2 py-1 text-[11px] text-[var(--text-muted)]">
                  Invite team members or interns to message them directly.
                </p>
              ) : (
                otherMembers.map((member) => {
                  const dmId = buildDmChannelId(currentUid, member.uid);
                  const active = channelId === dmId;
                  return (
                    <button
                      key={member.uid}
                      type="button"
                      onClick={() => setChannelId(dmId)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium transition ${
                        active
                          ? "bg-[var(--tcu-navy)] text-white"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[9px] font-bold ${
                          active
                            ? "bg-white/20 text-[var(--tcu-lime)]"
                            : "bg-[var(--tcu-navy)]/10 text-[var(--tcu-navy)]"
                        }`}
                      >
                        {getInitials(member.displayName)}
                      </span>
                      <span className="truncate">{member.displayName}</span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Chat thread */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {activeChannelMeta.title}
                </h2>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {activeChannelMeta.subtitle}
                </p>
              </div>
              <button
                type="button"
                disabled={meetBusy}
                onClick={() =>
                  void startInstantCall(
                    activeChannelMeta.isDm
                      ? `Call with ${activeChannelMeta.title}`
                      : `${activeChannelMeta.title} Huddle`,
                    activeChannelMeta.isDm && activeChannelMeta.targetUid
                      ? [activeChannelMeta.targetUid]
                      : [],
                  )
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-canvas)]"
              >
                <Video className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
                Start Call
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {loadingMsgs ? (
                <p className="text-xs text-[var(--text-muted)]">Loading messages...</p>
              ) : messages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-10 text-center text-xs text-[var(--text-muted)]">
                  No messages yet in {activeChannelMeta.title}. Say hello to start the conversation!
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === currentUid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                    >
                      <div className="mb-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          {isMine ? "You" : msg.senderName}
                        </span>
                        <DateTimeDisplay value={msg.createdAt} />
                      </div>
                      <div
                        className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                          isMine
                            ? "bg-[var(--tcu-navy)] text-white"
                            : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                        }`}
                      >
                        {msg.body}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {msgError ? (
              <div className="mx-5 mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                {msgError}
              </div>
            ) : null}

            <form
              onSubmit={(e) => void handleSendMessage(e)}
              className="flex items-center gap-2 border-t border-[var(--border-subtle)] p-3"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message ${activeChannelMeta.title}...`}
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--tcu-blue)] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {activeRoomSlug ? (
            <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--tcu-navy)] shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-white">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span className="text-sm font-semibold">{activeRoomTitle}</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={buildMeetingRoomUrl(activeRoomSlug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in New Tab
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveRoomSlug(null)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    <PhoneOff className="h-3.5 w-3.5" />
                    Leave Call
                  </button>
                </div>
              </div>
              <iframe
                src={`${buildMeetingRoomUrl(activeRoomSlug)}#userInfo.displayName=${encodeURIComponent(`"${currentName}"`)}`}
                title={activeRoomTitle}
                allow="camera; microphone; fullscreen; display-capture"
                className="h-[520px] w-full border-0 bg-black"
              />
            </section>
          ) : null}

          <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Scheduled Meetings &amp; Call Rooms
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Invited employees and interns receive an instant in-app notification alert.
                </p>
              </div>
            </div>

            {meetings.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
                No meetings yet. Start an instant video call or schedule a meeting above.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {meetings.map((meeting) => (
                  <div
                    key={meeting.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {meeting.title}
                        </span>
                        <StatusBadge status={meeting.status} />
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                        Hosted by {meeting.hostName} · <DateTimeDisplay value={meeting.startsAt} /> ·{" "}
                        {meeting.durationMinutes} min
                      </div>
                      {meeting.agenda ? (
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">{meeting.agenda}</p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveRoomSlug(meeting.roomSlug);
                          setActiveRoomTitle(meeting.title);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tcu-navy)] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)]"
                      >
                        <Video className="h-3.5 w-3.5 text-[var(--tcu-lime)]" />
                        Join
                      </button>
                      <a
                        href={meeting.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
                      >
                        New Tab
                      </a>
                      <button
                        type="button"
                        aria-label={`Delete ${meeting.title}`}
                        onClick={() => void handleDeleteMeeting(meeting.id)}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ModalDialog
        open={meetingModalOpen}
        onClose={() => setMeetingModalOpen(false)}
        title="Schedule Meeting"
        description="Creates a video room and notifies selected teammates via in-app alerts."
      >
        <form onSubmit={(e) => void handleScheduleMeeting(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Meeting Title *
            </label>
            <input
              type="text"
              required
              value={meetTitle}
              onChange={(e) => setMeetTitle(e.target.value)}
              placeholder="e.g., Weekly Design Sync"
              className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm focus:border-[var(--tcu-blue)] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={meetStartsAt}
                onChange={(e) => setMeetStartsAt(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm focus:border-[var(--tcu-blue)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={480}
                value={meetDuration}
                onChange={(e) => setMeetDuration(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm focus:border-[var(--tcu-blue)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Agenda (optional)
            </label>
            <textarea
              rows={2}
              value={meetAgenda}
              onChange={(e) => setMeetAgenda(e.target.value)}
              placeholder="Topics or deliverables to review..."
              className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm focus:border-[var(--tcu-blue)] focus:outline-none"
            />
          </div>

          {otherMembers.length > 0 ? (
            <div>
              <div className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                Notify Attendees (In-App Alerts)
              </div>
              <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
                {otherMembers.map((member) => {
                  const checked = meetAttendees.includes(member.uid);
                  return (
                    <label key={member.uid} className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setMeetAttendees((prev) =>
                            e.target.checked
                              ? [...prev, member.uid]
                              : prev.filter((id) => id !== member.uid),
                          )
                        }
                        className="h-3.5 w-3.5 rounded"
                      />
                      <span className="font-medium text-[var(--text-primary)]">
                        {member.displayName}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatRoleLabel(member.role)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setMeetingModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={meetBusy}
              className="rounded-lg bg-[var(--tcu-navy)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--tcu-navy-hover)] disabled:opacity-50"
            >
              {meetBusy ? "Scheduling..." : "Schedule & Alert"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
