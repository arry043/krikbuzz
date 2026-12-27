"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, Expand, Flag, Loader2, MessageCircle, Send, Smile } from "lucide-react";
import { Button, LiveLamp } from "@krikbuzz/ui";

import { useAuth } from "@/features/auth";
import { usePaginatedChat } from "../hooks/use-paginated-chat";
import { extractInitials, getAvatarColor, shouldGroupWithPrevious } from "../utils/chat-ui";

const QUICK_EMOJIS = ["🏏", "🔥", "👏", "🎯", "😮", "🎉"];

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
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isComposing, setIsComposing] = useState(false);

  const {
    chatMessages,
    chatHasMore,
    feedStatus,
    loading,
    loadingOlder,
    olderError,
    text,
    setText,
    sending,
    banner,
    cooldownSec,
    unreadCount,
    latestAnimatedId,
    listRef,
    topSentinelRef,
    handleScroll,
    jumpToLatest,
    loadOlder,
    handleSend,
    handleReport,
  } = usePaginatedChat(matchId, accessToken, isAuthenticated);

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
          <span className="inline-flex items-center gap-1.5 rounded bg-[var(--kb-alert-wash)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--kb-live)]">
            <LiveLamp state={feedStatus} />
            <span>{feedStatus === "live" ? "Live" : feedStatus}</span>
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
          role="log"
          aria-label="Fan chat messages"
          className={`${compact ? "h-60" : "h-64"} overflow-y-auto rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-2.5 py-2`}
        >
          {/* Top sentinel for upward infinite scroll */}
          <div ref={topSentinelRef} className="pb-1 text-center">
            {loadingOlder ? (
              <p className="inline-flex items-center gap-1.5 py-1 text-[11px] text-[var(--kb-secondary)]">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                <span>Loading earlier messages…</span>
              </p>
            ) : olderError ? (
              <div className="flex items-center justify-center gap-2 py-1 text-[11px] text-[var(--kb-live)]">
                <span>{olderError}</span>
                <button
                  type="button"
                  onClick={() => void loadOlder()}
                  className="font-semibold underline"
                >
                  Retry
                </button>
              </div>
            ) : chatHasMore ? (
              <button
                type="button"
                onClick={() => void loadOlder()}
                className="py-1 text-[11px] font-semibold text-[var(--kb-link)] hover:underline"
              >
                Load previous messages
              </button>
            ) : chatMessages.length > 0 ? (
              <p className="py-1 text-[11px] text-[var(--kb-secondary)]">
                Beginning of conversation
              </p>
            ) : null}
          </div>

          {loading ? (
            <p className="py-4 text-center text-xs text-[var(--kb-secondary)]">
              Loading conversation…
            </p>
          ) : chatMessages.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--kb-secondary)]">
              No messages yet. Say hello to start the conversation.
            </p>
          ) : (
            <div className="space-y-1">
              {chatMessages.map((msg, idx) => {
                const isOwn = user?.id === msg.author.id;
                const grouped = shouldGroupWithPrevious(chatMessages[idx - 1], msg);
                const isNewAnimated = msg.id === latestAnimatedId;

                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2 rounded-[var(--kb-radius-sm)] px-2 ${
                      grouped ? "py-0.5" : "mt-1.5 py-1.5"
                    } ${isOwn ? "bg-[var(--kb-wash)]/55" : "hover:bg-black/[0.025]"} ${
                      isNewAnimated ? "kb-animate-chat-msg" : ""
                    }`}
                  >
                    <div className="w-7 shrink-0 sm:w-8">
                      {!grouped ? (
                        msg.author.avatar ? (
                          <img
                            src={msg.author.avatar}
                            alt=""
                            className="h-7 w-7 rounded-full object-cover sm:h-8 sm:w-8"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            style={{ backgroundColor: getAvatarColor(msg.author.id) }}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white sm:h-8 sm:w-8"
                          >
                            {extractInitials(msg.author.name)}
                          </div>
                        )
                      ) : null}
                    </div>

                    <div className="min-w-0 flex-1">
                      {!grouped ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate text-[14px] font-semibold text-[var(--kb-ink)]">
                              {msg.author.name}
                            </span>
                            {isOwn ? (
                              <span className="rounded bg-[var(--kb-pitch)]/10 px-1.5 py-0.2 text-[10px] font-bold text-[var(--kb-pitch)]">
                                You
                              </span>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5 text-[12px] text-[var(--kb-secondary)]">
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
                                className="opacity-65 hover:text-[var(--kb-live)] hover:opacity-100"
                              >
                                <Flag className="h-3 w-3" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ) : null}
                      <p className="text-[14px] leading-[1.45] text-[var(--kb-ink)] [overflow-wrap:anywhere]">
                        {msg.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute bottom-2 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-[var(--kb-pitch)] px-3 py-1 text-[11px] font-semibold text-white shadow-sm"
          >
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
            <span>
              {unreadCount} new message{unreadCount === 1 ? "" : "s"}
            </span>
          </button>
        ) : null}
      </div>

      {banner ? (
        <p className="mt-2 text-xs font-medium text-[var(--kb-live)]" role="alert">
          {banner.text}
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
              if (!isComposing) void handleSend();
            }}
            className="flex items-end gap-1.5"
          >
            <button
              type="button"
              onClick={() => setShowEmojiPicker((v) => !v)}
              aria-label="Toggle emoji reactions"
              className="inline-flex min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] text-[var(--kb-secondary)] hover:text-[var(--kb-ink)]"
            >
              <Smile className="h-4 w-4" aria-hidden="true" />
            </button>
            <label htmlFor={`chat-widget-input-${compact ? "m" : "d"}`} className="sr-only">
              Chat message
            </label>
            <textarea
              id={`chat-widget-input-${compact ? "m" : "d"}`}
              rows={1}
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
              maxLength={280}
              placeholder={cooldownSec > 0 ? `Wait ${cooldownSec}s…` : "Say something…"}
              className="max-h-24 min-h-[44px] min-w-0 flex-1 resize-none rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 py-2.5 text-base leading-[1.3] text-[var(--kb-ink)] placeholder:text-[var(--kb-secondary)] focus:border-[var(--kb-pitch)] focus:outline-none sm:text-sm"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={sending || cooldownSec > 0 || !text.trim()}
              aria-label="Send chat message"
              className="min-h-[44px] min-w-[44px] shrink-0 px-3"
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
