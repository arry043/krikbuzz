"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, Expand, Flag, MessageCircle, Send, Smile } from "lucide-react";
import { Button } from "@krikbuzz/ui";

import { useAuth } from "@/features/auth";
import {
  fetchChatHistoryApi,
  postChatMessageApi,
  reportChatMessageApi,
} from "@/features/live-match/api/chat.api";
import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";
import { ApiClientError } from "@/services/api/errors";

const QUICK_EMOJIS = ["🏏", "🔥", "👏", "🎯", "😮", "🎉"];
const draftByMatch = new Map<string, string>();

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export interface MatchChatWidgetProps {
  matchId: string;
  compact?: boolean;
  onExpandClick?: () => void;
}

/**
 * Reusable live Fan Chat widget. Reads from useLiveMatchStore without creating a duplicate WS.
 */
export function MatchChatWidget({ matchId, compact = false, onExpandClick }: MatchChatWidgetProps) {
  const { user, isAuthenticated, accessToken } = useAuth();
  const chatMessages = useLiveMatchStore((s) => s.chatMessages);
  const setChatMessages = useLiveMatchStore((s) => s.setChatMessages);
  const applyChatEvent = useLiveMatchStore((s) => s.applyChatEvent);
  const feedStatus = useLiveMatchStore((s) => s.feedStatus);

  const [loading, setLoading] = useState(chatMessages.length === 0);
  const [text, setText] = useState(() => draftByMatch.get(matchId) ?? "");
  const [sending, setSending] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [atBottom, setAtBottom] = useState(true);

  const listRef = useRef<HTMLDivElement | null>(null);
  const prevLenRef = useRef(chatMessages.length);

  useEffect(() => {
    draftByMatch.set(matchId, text);
  }, [matchId, text]);

  const loadHistory = useCallback(
    async (signal?: AbortSignal) => {
      if (useLiveMatchStore.getState().chatMessages.length > 0) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetchChatHistoryApi(matchId, { limit: 40 }, signal);
        setChatMessages(res.messages);
        prevLenRef.current = res.messages.length;
      } catch (err) {
        if (!signal?.aborted) {
          setBanner(err instanceof Error ? err.message : "Unable to load fan chat.");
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
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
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
    if (!trimmed || sending || cooldownSec > 0 || !isAuthenticated || !accessToken) return;
    setSending(true);
    setBanner(null);
    try {
      const msg = await postChatMessageApi(matchId, trimmed, accessToken);
      applyChatEvent(msg);
      setText("");
      draftByMatch.set(matchId, "");
      setShowEmojiPicker(false);
      setTimeout(jumpToLatest, 30);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.statusCode === 429 && err.retryAfterSeconds) {
          setCooldownSec(err.retryAfterSeconds);
          setBanner(`Slow down — try again in ${err.retryAfterSeconds}s.`);
        } else if (err.statusCode === 422) {
          setBanner("Message blocked by moderation.");
        } else {
          setBanner(err.message);
        }
      } else {
        setBanner(err instanceof Error ? err.message : "Failed to send message.");
      }
    } finally {
      setSending(false);
    }
  }

  async function handleReport(messageId: string) {
    if (!accessToken) {
      setBanner("Sign in to report a message.");
      return;
    }
    try {
      await reportChatMessageApi(matchId, messageId, "Inappropriate content", accessToken);
      setBanner("Message reported for review.");
    } catch (err) {
      setBanner(err instanceof Error ? err.message : "Unable to report message.");
    }
  }

  const recentMessages = chatMessages.slice(-30);

  return (
    <section
      aria-label="Live Fan Chat"
      className="flex flex-col rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink)]">
            Fan Chat
          </h2>
          <span className="inline-flex items-center gap-1 rounded bg-[var(--kb-alert-wash)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--kb-live)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--kb-live)]" aria-hidden="true" />
            {feedStatus === "live" ? "Live" : feedStatus}
          </span>
        </div>
        <Link
          href={`/matches/${encodeURIComponent(matchId)}/chat`}
          onClick={onExpandClick}
          aria-label="Expand Fan Chat to full page"
          className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded border border-[var(--kb-rule)] text-[var(--kb-secondary)] hover:bg-[var(--kb-paper)] hover:text-[var(--kb-ink)]"
        >
          <Expand className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <p className="mt-1 text-xs text-[var(--kb-secondary)]">Join the live conversation.</p>

      <div className="relative mt-3">
        <div
          ref={listRef}
          onScroll={handleScroll}
          className={`${compact ? "h-56" : "h-60"} space-y-2 overflow-y-auto rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] p-2.5`}
        >
          {loading ? (
            <p className="text-xs text-[var(--kb-secondary)]">Loading conversation…</p>
          ) : recentMessages.length === 0 ? (
            <p className="text-xs text-[var(--kb-secondary)]">
              No messages yet. Say hello to start the conversation.
            </p>
          ) : (
            recentMessages.map((msg) => {
              const isOwn = user?.id === msg.author.id;
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2 rounded-[var(--kb-radius-sm)] p-2 text-xs ${
                    isOwn
                      ? "border border-[var(--kb-pitch)]/25 bg-[var(--kb-wash)]/55"
                      : "border border-[var(--kb-rule)] bg-[var(--kb-sheet)]"
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--kb-pitch)] text-[10px] font-bold text-white"
                  >
                    {getInitials(msg.author.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-semibold text-[var(--kb-ink)]">
                        {msg.author.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5 text-[10px] text-[var(--kb-secondary)]">
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {!isOwn ? (
                          <button
                            type="button"
                            onClick={() => void handleReport(msg.id)}
                            aria-label={`Report message from ${msg.author.name}`}
                            className="hover:text-[var(--kb-live)]"
                          >
                            <Flag className="h-3 w-3" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <p className="mt-0.5 break-words text-[13px] leading-snug text-[var(--kb-ink)]">
                      {msg.text}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-[var(--kb-pitch)] px-3 py-1 text-[11px] font-semibold text-white shadow-sm"
          >
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
            {unreadCount} new
          </button>
        ) : null}
      </div>

      {banner ? (
        <p className="mt-2 text-xs font-medium text-[var(--kb-live)]" role="alert">
          {banner}
        </p>
      ) : null}

      {isAuthenticated ? (
        <div className="mt-2.5 space-y-1.5">
          {showEmojiPicker ? (
            <div className="flex flex-wrap gap-1 rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] p-1.5">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setText((t) => `${t}${em}`)}
                  className="min-h-[30px] min-w-[30px] rounded text-base hover:bg-[var(--kb-sheet)]"
                  aria-label={`Insert ${em}`}
                >
                  {em}
                </button>
              ))}
            </div>
          ) : null}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setShowEmojiPicker((v) => !v)}
              aria-label="Toggle emoji reactions"
              className="inline-flex min-h-[40px] min-w-[38px] shrink-0 items-center justify-center rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] text-[var(--kb-secondary)] hover:text-[var(--kb-ink)]"
            >
              <Smile className="h-4 w-4" aria-hidden="true" />
            </button>
            <label htmlFor={`chat-widget-input-${compact ? "m" : "d"}`} className="sr-only">
              Chat message
            </label>
            <input
              id={`chat-widget-input-${compact ? "m" : "d"}`}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={280}
              placeholder={cooldownSec > 0 ? `Wait ${cooldownSec}s…` : "Say something…"}
              className="min-h-[40px] min-w-0 flex-1 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 text-sm text-[var(--kb-ink)] placeholder:text-[var(--kb-secondary)] focus:border-[var(--kb-pitch)] focus:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={sending || cooldownSec > 0 || !text.trim()}
              aria-label="Send chat message"
              className="min-h-[40px] min-w-[40px] shrink-0 px-3"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>
          {text.length > 180 ? (
            <p className="text-right text-[10px] text-[var(--kb-secondary)]">
              {280 - text.length} left
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 py-2 text-xs">
          <span className="text-[var(--kb-secondary)]">Sign in to join fan chat.</span>
          <Link
            href={`/login?returnTo=${encodeURIComponent(`/matches/${matchId}`)}`}
            className="font-semibold text-[var(--kb-link)] hover:underline"
          >
            Sign in →
          </Link>
        </div>
      )}
    </section>
  );
}
