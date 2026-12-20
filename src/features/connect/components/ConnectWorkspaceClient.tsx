"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Hash, Send } from "lucide-react";
import { DateTimeDisplay } from "@/components/domain/DisplayFormatters";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  DEFAULT_TEAM_CHANNELS,
  buildDmChannelId,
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
  members,
  initialDmUid,
}: {
  currentUid: string;
  members: MemberDoc[];
  initialDmUid?: string;
}) {
  const [channelId, setChannelId] = useState<string>(() =>
    initialDmUid && initialDmUid !== currentUid
      ? buildDmChannelId(currentUid, initialDmUid)
      : "general",
  );
  const [messages, setMessages] = useState<TeamMessageDoc[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeColleagues = useMemo(
    () => members.filter((m) => m.isActive && m.uid !== currentUid),
    [members, currentUid],
  );

  const activeChannelMeta = useMemo(() => {
    const ch = DEFAULT_TEAM_CHANNELS.find((c) => c.id === channelId);
    if (ch) return { title: ch.name, subtitle: ch.description, isDm: false };
    const peer = activeColleagues.find(
      (m) => buildDmChannelId(currentUid, m.uid) === channelId,
    );
    return {
      title: peer ? peer.displayName : "Direct Message",
      subtitle: peer ? peer.designation || formatRoleLabel(peer.role) : "Private 1-on-1 chat",
      isDm: true,
    };
  }, [channelId, activeColleagues, currentUid]);

  useEffect(() => {
    let cancelled = false;
    async function loadMessages(showSpinner: boolean) {
      if (showSpinner) setLoadingMsgs(true);
      try {
        const res = await fetch(
          `/api/v1/connect/messages?channelId=${encodeURIComponent(channelId)}`,
        );
        if (!res.ok) return;
        const json = (await res.json()) as { data?: TeamMessageDoc[] };
        if (!cancelled && json.data) {
          setMessages(json.data);
        }
      } catch {
        // non-fatal poll failure
      } finally {
        if (!cancelled && showSpinner) setLoadingMsgs(false);
      }
    }

    void loadMessages(true);
    const interval = setInterval(() => {
      void loadMessages(false);
    }, 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [channelId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, channelId]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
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
        throw new Error(json.error?.message || "Could not send message.");
      }
      setMessages((prev) => [...prev, json.data!]);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Connect"
        description="Internal team channels and 1-on-1 direct messages with automated in-app alerts."
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      ) : null}

      <div className="grid min-h-[580px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white shadow-xs md:grid-cols-[260px_1fr]">
        {/* Channels & Direct Messages Sidebar */}
        <aside className="flex flex-col border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3 md:border-r md:border-b-0">
          <div className="px-2 pb-2 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Team Channels
          </div>
          <div className="space-y-0.5">
            {DEFAULT_TEAM_CHANNELS.map((ch) => {
              const active = channelId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannelId(ch.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                    active
                      ? "bg-[var(--tcu-navy)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Hash className={`h-3.5 w-3.5 shrink-0 ${active ? "text-[var(--tcu-lime)]" : "text-[var(--text-muted)]"}`} />
                  <span className="truncate">{ch.name.replace(/^#/, "")}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 px-2 pb-2 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Direct Messages
          </div>
          <div className="flex-1 space-y-0.5 overflow-y-auto">
            {activeColleagues.length === 0 ? (
              <p className="px-2 text-[11px] text-[var(--text-muted)]">
                No other active members yet.
              </p>
            ) : (
              activeColleagues.map((m) => {
                const dmId = buildDmChannelId(currentUid, m.uid);
                const active = channelId === dmId;
                return (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => setChannelId(dmId)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                      active
                        ? "bg-[var(--tcu-navy)] text-white"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${
                        active ? "bg-white/15 text-white" : "bg-[var(--tcu-navy)] text-white"
                      }`}
                    >
                      {getInitials(m.displayName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium">{m.displayName}</div>
                      <div
                        className={`truncate text-[10px] ${
                          active ? "text-white/70" : "text-[var(--text-muted)]"
                        }`}
                      >
                        {m.designation || formatRoleLabel(m.role)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Conversation Pane */}
        <section className="flex min-w-0 flex-col">
          <div className="border-b border-[var(--border-subtle)] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {activeChannelMeta.title}
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              {activeChannelMeta.subtitle}
            </p>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {loadingMsgs ? (
              <div className="space-y-3">
                <div className="tcu-shimmer-soft h-12 w-2/3 rounded-xl" />
                <div className="tcu-shimmer-soft ml-auto h-12 w-1/2 rounded-xl" />
                <div className="tcu-shimmer-soft h-12 w-3/5 rounded-xl" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center text-xs text-[var(--text-muted)]">
                No messages here yet. Start the conversation below.
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === currentUid;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs ${
                        isMine
                          ? "bg-[var(--tcu-navy)] text-white"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                      }`}
                    >
                      {!isMine ? (
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {msg.senderName}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {formatRoleLabel(msg.senderRole as MemberDoc["role"])}
                          </span>
                        </div>
                      ) : null}
                      <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.body}</p>
                      <div
                        className={`mt-1 text-[10px] ${
                          isMine ? "text-white/65" : "text-[var(--text-muted)]"
                        }`}
                      >
                        <DateTimeDisplay value={msg.createdAt} />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 px-4 py-3"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${activeChannelMeta.title}…`}
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--focus-ring)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--tcu-navy)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--tcu-navy-hover)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? "Sending…" : "Send"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
