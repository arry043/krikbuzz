"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, EmptyState, PageContainer, SectionHeader } from "@krikbuzz/ui";

import { useAuth } from "@/features/auth";
import {
  fetchChatHistoryApi,
  postChatMessageApi,
  removeChatMessageAdminApi,
  reportChatMessageApi,
} from "@/features/live-match/api/chat.api";
import { useLiveMatch } from "@/features/live-match/hooks/use-live-match";
import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";
import { ApiClientError } from "@/services/api/errors";

const QUICK_EMOJIS = ["🏏", "🔥", "👏", "🎯", "😮", "🎉"];

export function ChatView({ matchId }: { matchId: string }) {
  useLiveMatch(matchId);

  const { user, isAuthenticated, accessToken } = useAuth();
  const chatMessages = useLiveMatchStore((s) => s.chatMessages);
  const setChatMessages = useLiveMatchStore((s) => s.setChatMessages);
  const applyChatEvent = useLiveMatchStore((s) => s.applyChatEvent);
  const removeChatMessage = useLiveMatchStore((s) => s.removeChatMessage);
  const feedStatus = useLiveMatchStore((s) => s.feedStatus);

  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "error" | "warn" | "info";
    text: string;
  } | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [atBottom, setAtBottom] = useState(true);

  const listRef = useRef<HTMLDivElement | null>(null);
  const prevLenRef = useRef(0);

  const loadHistory = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const res = await fetchChatHistoryApi(matchId, { limit: 60 }, signal);
        setChatMessages(res.messages);
        prevLenRef.current = res.messages.length;
      } catch (err) {
        if (!signal?.aborted) {
          setBanner({
            tone: "error",
            text: err instanceof Error ? err.message : "Unable to load fan chat.",
          });
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [matchId, setChatMessages],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadHistory(controller.signal);
    return () => controller.abort();
  }, [loadHistory]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSec]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (chatMessages.length > prevLenRef.current) {
      if (atBottom) {
        el.scrollTop = el.scrollHeight;
      } else {
        setUnreadCount((c) => c + (chatMessages.length - prevLenRef.current));
      }
    }
    prevLenRef.current = chatMessages.length;
  }, [chatMessages.length, atBottom]);

  function handleScroll() {
    const el = listRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    setAtBottom(nearBottom);
    if (nearBottom) setUnreadCount(0);
  }

  function jumpToLatest() {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setAtBottom(true);
    setUnreadCount(0);
  }

  async function handleSend() {
    const trimmed = text.trim();
    if (!trimmed || sending || cooldownSec > 0) return;
    if (!isAuthenticated || !accessToken) {
      setBanner({ tone: "warn", text: "Sign in to join the live fan chat." });
      return;
    }

    setSending(true);
    setBanner(null);
    try {
      const created = await postChatMessageApi(matchId, trimmed, accessToken);
      applyChatEvent(created);
      setText((cur) => (cur.trim() === trimmed ? "" : cur));
      setAtBottom(true);
      requestAnimationFrame(jumpToLatest);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.statusCode === 422) {
          setBanner({
            tone: "error",
            text: `Blocked by moderation: ${err.message}`,
          });
        } else if (err.statusCode === 429) {
          const retry =
            typeof err.details?.retryAfterSeconds === "number" ? err.details.retryAfterSeconds : 10;
          setCooldownSec(retry);
          setBanner({
            tone: "warn",
            text: `Slow down — you can send again in ${retry}s (max 5 messages / 10s).`,
          });
        } else if (err.statusCode === 503) {
          setBanner({
            tone: "warn",
            text: "Moderation service temporarily unavailable. Please retry shortly.",
          });
        } else {
          setBanner({ tone: "error", text: err.message });
        }
      } else {
        setBanner({
          tone: "error",
          text: err instanceof Error ? err.message : "Failed to send message.",
        });
      }
    } finally {
      setSending(false);
    }
  }

  async function handleReport(messageId: string) {
    if (!accessToken) return;
    try {
      await reportChatMessageApi(matchId, messageId, "Inappropriate message", accessToken);
      setBanner({ tone: "info", text: "Message reported for moderator review." });
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not report message.",
      });
    }
  }

  async function handleAdminRemove(messageId: string) {
    if (!accessToken) return;
    try {
      await removeChatMessageAdminApi(matchId, messageId, accessToken);
      removeChatMessage(messageId);
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not remove message.",
      });
    }
  }

  return (
    <main id="main-content">
      <PageContainer className="py-6">
        <h1 className="sr-only">Live Fan Chat</h1>
        <div className="mx-auto max-w-3xl space-y-4">
          <SectionHeader
            title="Live Fan Chat"
            subtitle="Moderated match-day discussion synced across all connected hubs."
            action={
              <Badge tone={feedStatus === "live" ? "live" : "neutral"}>
                {feedStatus === "live" ? "Live" : feedStatus}
              </Badge>
            }
          />

          <div className="relative flex h-[480px] flex-col rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
            <div
              ref={listRef}
              onScroll={handleScroll}
              role="log"
              aria-label="Fan chat messages"
              aria-live="polite"
              className="flex-1 space-y-3 overflow-y-auto p-4"
            >
              {loading ? (
                <p className="text-sm text-[var(--kb-ink-muted)]">Loading chat history…</p>
              ) : chatMessages.length === 0 ? (
                <EmptyState
                  title="No messages yet"
                  description="Start the match conversation with fellow fans."
                />
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="flex items-start justify-between gap-3 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule-subtle)] bg-[var(--kb-canvas)] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xs font-semibold text-[var(--kb-ink)]">
                          {msg.author.name}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--kb-ink-muted)]">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="mt-1 break-words text-sm text-[var(--kb-ink)]">{msg.text}</p>
                    </div>

                    {isAuthenticated ? (
                      <div className="flex shrink-0 items-center gap-1">
                        {user?.id !== msg.author.id ? (
                          <button
                            type="button"
                            onClick={() => void handleReport(msg.id)}
                            className="rounded px-2 py-1 text-[11px] font-medium text-[var(--kb-ink-muted)] hover:bg-[var(--kb-surface-2)] hover:text-[var(--kb-ink)]"
                          >
                            Report
                          </button>
                        ) : null}
                        {user?.role === "admin" ? (
                          <button
                            type="button"
                            onClick={() => void handleAdminRemove(msg.id)}
                            className="rounded px-2 py-1 text-[11px] font-semibold text-[var(--kb-wicket)] hover:bg-[var(--kb-surface-2)]"
                          >
                            Remove
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            {unreadCount > 0 ? (
              <div className="absolute bottom-24 left-1/2 -translate-x-1/2">
                <Button variant="primary" onClick={jumpToLatest}>
                  {unreadCount} new {unreadCount === 1 ? "message" : "messages"} ↓
                </Button>
              </div>
            ) : null}

            <div className="border-t border-[var(--kb-rule)] p-3">
              {banner ? (
                <div
                  role="alert"
                  className={`mb-2 rounded-[var(--kb-radius-sm)] px-3 py-1.5 text-xs font-medium ${
                    banner.tone === "error"
                      ? "bg-red-50 text-[var(--kb-wicket)]"
                      : banner.tone === "warn"
                        ? "bg-amber-50 text-amber-900"
                        : "bg-[var(--kb-surface-2)] text-[var(--kb-ink)]"
                  }`}
                >
                  {banner.text}
                </div>
              ) : null}

              {showEmojiPicker ? (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setText((prev) => `${prev}${emoji}`)}
                      className="rounded border border-[var(--kb-rule)] bg-[var(--kb-canvas)] px-2 py-1 text-sm hover:bg-[var(--kb-surface-2)]"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              ) : null}

              {isAuthenticated ? (
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    aria-label="Toggle emoji picker"
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    className="rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-canvas)] px-2.5 py-2 text-sm hover:bg-[var(--kb-surface-2)]"
                  >
                    🏏
                  </button>
                  <textarea
                    rows={1}
                    maxLength={280}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onCompositionStart={() => setIsComposing(true)}
                    onCompositionEnd={() => setIsComposing(false)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !isComposing) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder={
                      cooldownSec > 0
                        ? `Rate limited (${cooldownSec}s)…`
                        : "Share your reaction (Enter to send)…"
                    }
                    aria-label="Chat message"
                    className="flex-1 resize-none rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-canvas)] px-3 py-2 text-sm text-[var(--kb-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--kb-accent)]"
                  />
                  <Button
                    variant="primary"
                    className="transition-none"
                    disabled={sending || cooldownSec > 0 || text.trim().length === 0}
                    onClick={() => void handleSend()}
                  >
                    {cooldownSec > 0 ? `${cooldownSec}s` : sending ? "Sending…" : "Send"}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs text-[var(--kb-ink-muted)]">
                  <span>Sign in to post in live fan chat.</span>
                  <Link
                    href={`/login?next=/matches/${encodeURIComponent(matchId)}/chat`}
                    className="font-semibold text-[var(--kb-accent)] underline underline-offset-4"
                  >
                    Sign in
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </PageContainer>
    </main>
  );
}
