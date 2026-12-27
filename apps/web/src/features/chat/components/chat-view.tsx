"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, Flag, Loader2, Send, Smile, Trash2 } from "lucide-react";
import { Badge, Button, EmptyState, LiveLamp, PageContainer, SectionHeader } from "@krikbuzz/ui";

import { useAuth } from "@/features/auth";
import { usePaginatedChat } from "../hooks/use-paginated-chat";
import { extractInitials, getAvatarColor, shouldGroupWithPrevious } from "../utils/chat-ui";

const QUICK_EMOJIS = ["🏏", "🔥", "👏", "🎯", "😮", "🎉"];

export function ChatView({ matchId }: { matchId: string }) {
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
    handleAdminRemove,
  } = usePaginatedChat(matchId, accessToken, isAuthenticated);

  return (
    <main id="main-content">
      <PageContainer className="py-6">
        <h1 className="sr-only">Live Fan Chat</h1>
        <div className="mx-auto max-w-3xl space-y-4">
          <SectionHeader
            title="Live Fan Chat"
            subtitle="Join the live conversation."
            action={
              <Badge tone={feedStatus === "live" ? "live" : "neutral"}>
                <span className="inline-flex items-center gap-1.5">
                  <LiveLamp state={feedStatus} />
                  <span>{feedStatus === "live" ? "Live" : feedStatus}</span>
                </span>
              </Badge>
            }
          />

          <div className="relative flex h-[520px] flex-col rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
            <div
              ref={listRef}
              onScroll={handleScroll}
              role="log"
              aria-label="Fan chat messages"
              aria-live="polite"
              className="flex-1 overflow-y-auto px-3 py-3 sm:px-4"
            >
              {/* Upward infinite scroll sentinel */}
              <div ref={topSentinelRef} className="pb-2 text-center">
                {loadingOlder ? (
                  <p className="inline-flex items-center gap-1.5 py-1 text-xs text-[var(--kb-secondary)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Loading earlier messages…</span>
                  </p>
                ) : olderError ? (
                  <div className="flex items-center justify-center gap-2 py-1 text-xs text-[var(--kb-live)]">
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
                    className="min-h-[32px] text-xs font-semibold text-[var(--kb-link)] hover:underline"
                  >
                    Load previous messages
                  </button>
                ) : chatMessages.length > 0 ? (
                  <p className="py-1 text-xs text-[var(--kb-secondary)]">
                    Beginning of conversation
                  </p>
                ) : null}
              </div>

              {loading ? (
                <p className="py-8 text-center text-sm text-[var(--kb-secondary)]">
                  Loading chat history…
                </p>
              ) : chatMessages.length === 0 ? (
                <EmptyState
                  title="No messages yet"
                  description="Start the match conversation with fellow fans."
                />
              ) : (
                <div className="space-y-1">
                  {chatMessages.map((msg, idx) => {
                    const isMine = user?.id === msg.author.id;
                    const grouped = shouldGroupWithPrevious(chatMessages[idx - 1], msg);
                    const isNewAnimated = msg.id === latestAnimatedId;

                    return (
                      <article
                        key={msg.id}
                        className={`flex items-start gap-2.5 rounded-[var(--kb-radius-sm)] px-2.5 ${
                          grouped ? "py-0.5" : "mt-2 py-1.5"
                        } ${isMine ? "bg-[var(--kb-wash)]/55" : "hover:bg-black/[0.025]"} ${
                          isNewAnimated ? "kb-animate-chat-msg" : ""
                        }`}
                      >
                        <div className="w-8 shrink-0 sm:w-9">
                          {!grouped ? (
                            msg.author.avatar ? (
                              <img
                                src={msg.author.avatar}
                                alt=""
                                className="h-8 w-8 rounded-full object-cover sm:h-9 sm:w-9"
                              />
                            ) : (
                              <div
                                aria-hidden="true"
                                style={{ backgroundColor: getAvatarColor(msg.author.id) }}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white sm:h-9 sm:w-9"
                              >
                                {extractInitials(msg.author.name)}
                              </div>
                            )
                          ) : null}
                        </div>

                        <div className="min-w-0 flex-1">
                          {!grouped ? (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[14px] font-semibold text-[var(--kb-ink)] sm:text-[15px]">
                                  {msg.author.name}
                                </span>
                                {isMine ? (
                                  <span className="rounded bg-[var(--kb-pitch)]/10 px-1.5 py-0.5 text-[10px] font-bold text-[var(--kb-pitch)]">
                                    You
                                  </span>
                                ) : null}
                              </div>
                              <div className="flex items-center gap-2 text-[12px] text-[var(--kb-secondary)]">
                                <span>
                                  {new Date(msg.createdAt).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                                {!isMine && isAuthenticated ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleReport(msg.id)}
                                    aria-label={`Report message from ${msg.author.name}`}
                                    className="inline-flex min-h-[24px] items-center gap-1 text-xs text-[var(--kb-secondary)] hover:text-[var(--kb-live)]"
                                  >
                                    <Flag className="h-3 w-3" aria-hidden="true" />
                                    <span className="sr-only sm:not-sr-only">Report</span>
                                  </button>
                                ) : null}
                                {user?.role === "admin" ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleAdminRemove(msg.id)}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--kb-live)] hover:underline"
                                  >
                                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                                    <span>Remove</span>
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          ) : null}

                          <p className="text-[14px] leading-[1.45] text-[var(--kb-ink)] [overflow-wrap:anywhere] sm:text-[15px]">
                            {msg.text}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {unreadCount > 0 ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-[76px] flex justify-center">
                <button
                  type="button"
                  onClick={jumpToLatest}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[var(--kb-pitch)] px-3.5 py-1.5 text-xs font-semibold text-white shadow-md"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {unreadCount} new message{unreadCount === 1 ? "" : "s"}
                  </span>
                </button>
              </div>
            ) : null}

            {banner ? (
              <div
                role="status"
                className={`border-t px-4 py-2 text-xs font-medium ${
                  banner.tone === "error"
                    ? "border-[var(--kb-live)]/30 bg-[var(--kb-alert-wash)] text-[var(--kb-live)]"
                    : banner.tone === "warn"
                      ? "border-[var(--kb-marker)]/40 bg-[#FFF8F0] text-[var(--kb-amber-ink)]"
                      : "border-[var(--kb-rule)] bg-[var(--kb-wash)] text-[var(--kb-pitch)]"
                }`}
              >
                {banner.text}
              </div>
            ) : null}

            <div className="sticky bottom-0 border-t border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-3">
              {isAuthenticated ? (
                <div className="space-y-2">
                  {showEmojiPicker ? (
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setText((prev) => `${prev}${em}`)}
                          className="min-h-[34px] min-w-[34px] rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] text-base hover:bg-[var(--kb-wash)]"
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
                    className="flex items-end gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((v) => !v)}
                      aria-label="Toggle emoji reactions"
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] text-[var(--kb-ink)] hover:bg-[var(--kb-wash)]"
                    >
                      <Smile className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <label htmlFor="chat-message-input" className="sr-only">
                      Chat message
                    </label>
                    <textarea
                      id="chat-message-input"
                      rows={1}
                      value={text}
                      maxLength={280}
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
                          ? `Slow down (${cooldownSec}s)…`
                          : "Share your reaction (Enter to send)…"
                      }
                      className="max-h-28 min-h-[44px] flex-1 resize-none rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 py-2.5 text-base leading-[1.3] text-[var(--kb-ink)] focus:border-[var(--kb-pitch)] focus:outline-none sm:text-sm"
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      disabled={sending || cooldownSec > 0 || text.trim().length === 0}
                      className="min-h-[44px] shrink-0 px-4 text-sm transition-none"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>{sending ? "Sending…" : "Send"}</span>
                    </Button>
                  </form>
                  {text.length > 180 ? (
                    <p className="text-right text-[11px] text-[var(--kb-secondary)]">
                      {280 - text.length} characters remaining
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-[var(--kb-ink-secondary)]">
                    Sign in to join the live fan chat.
                  </p>
                  <Link
                    href={`/login?returnTo=${encodeURIComponent(`/matches/${matchId}/chat`)}`}
                    className="inline-flex min-h-[40px] items-center rounded-[var(--kb-radius-sm)] bg-[var(--kb-pitch)] px-4 text-sm font-semibold text-white hover:bg-[var(--kb-pitch-hover)]"
                  >
                    Sign in to Chat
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
