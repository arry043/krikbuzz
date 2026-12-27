"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  fetchChatHistoryApi,
  postChatMessageApi,
  removeChatMessageAdminApi,
  reportChatMessageApi,
} from "@/features/live-match/api/chat.api";
import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";
import { ApiClientError } from "@/services/api/errors";
import { getChatDraft, setChatDraft } from "../utils/chat-ui";

const NEAR_BOTTOM_PX = 80;

export function usePaginatedChat(
  matchId: string,
  accessToken: string | null,
  isAuthenticated: boolean,
) {
  const chatMessages = useLiveMatchStore((s) => s.chatMessages);
  const chatMatchId = useLiveMatchStore((s) => s.chatMatchId);
  const chatHasMore = useLiveMatchStore((s) => s.chatHasMore);
  const setChatPage = useLiveMatchStore((s) => s.setChatPage);
  const prependChatMessages = useLiveMatchStore((s) => s.prependChatMessages);
  const applyChatEvent = useLiveMatchStore((s) => s.applyChatEvent);
  const removeChatMessage = useLiveMatchStore((s) => s.removeChatMessage);
  const feedStatus = useLiveMatchStore((s) => s.feedStatus);

  const alreadyLoadedForMatch = chatMatchId === matchId && chatMessages.length > 0;
  const [loading, setLoading] = useState(!alreadyLoadedForMatch);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<string | null>(null);
  const [text, setText] = useState(() => getChatDraft(matchId));
  const [sending, setSending] = useState(false);
  const [banner, setBanner] = useState<{ tone: "error" | "warn" | "info"; text: string } | null>(
    null,
  );
  const [cooldownSec, setCooldownSec] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [atBottom, setAtBottom] = useState(true);
  const [latestAnimatedId, setLatestAnimatedId] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const topSentinelRef = useRef<HTMLDivElement | null>(null);
  const initialPositionedRef = useRef(false);
  const prevLenRef = useRef(chatMessages.length);
  const pendingPrependRef = useRef<{ scrollHeight: number; scrollTop: number } | null>(null);
  const inFlightCursorRef = useRef<string | null>(null);
  const userScrolledUpRef = useRef(false);
  const activeMatchRef = useRef(matchId);

  useEffect(() => {
    activeMatchRef.current = matchId;
    initialPositionedRef.current = false;
    setText(getChatDraft(matchId));
    setUnreadCount(0);
    setAtBottom(true);
    setOlderError(null);
  }, [matchId]);

  useEffect(() => {
    setChatDraft(matchId, text);
  }, [matchId, text]);

  const loadInitial = useCallback(
    async (signal?: AbortSignal) => {
      const state = useLiveMatchStore.getState();
      if (state.chatMatchId === matchId && state.chatMessages.length > 0) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setBanner(null);
      try {
        const res = await fetchChatHistoryApi(matchId, { limit: 30 }, signal);
        if (signal?.aborted || activeMatchRef.current !== matchId) return;
        setChatPage(matchId, res.messages, res.nextCursor);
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
    [matchId, setChatPage],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInitial(controller.signal);
    return () => controller.abort();
  }, [loadInitial]);

  const loadOlder = useCallback(async () => {
    const cursor = useLiveMatchStore.getState().chatNextCursor;
    const hasMore = useLiveMatchStore.getState().chatHasMore;
    if (!cursor || !hasMore || loadingOlder || inFlightCursorRef.current === cursor) return;

    const el = listRef.current;
    inFlightCursorRef.current = cursor;
    setLoadingOlder(true);
    setOlderError(null);
    if (el) {
      pendingPrependRef.current = { scrollHeight: el.scrollHeight, scrollTop: el.scrollTop };
    }

    try {
      const res = await fetchChatHistoryApi(matchId, { before: cursor, limit: 30 });
      if (activeMatchRef.current !== matchId) return;
      prependChatMessages(res.messages, res.nextCursor);
      prevLenRef.current = useLiveMatchStore.getState().chatMessages.length;
    } catch {
      pendingPrependRef.current = null;
      setOlderError("Couldn't load earlier messages.");
    } finally {
      inFlightCursorRef.current = null;
      setLoadingOlder(false);
    }
  }, [loadingOlder, matchId, prependChatMessages]);

  // Pre-paint scroll positioning: initial open -> bottom; upward prepend -> preserve reading offset
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el || loading) return;

    if (pendingPrependRef.current) {
      const { scrollHeight: prevHeight, scrollTop: prevTop } = pendingPrependRef.current;
      el.scrollTop = prevTop + (el.scrollHeight - prevHeight);
      pendingPrependRef.current = null;
      return;
    }

    if (!initialPositionedRef.current && chatMessages.length > 0) {
      el.scrollTop = el.scrollHeight;
      initialPositionedRef.current = true;
      prevLenRef.current = chatMessages.length;
    }
  }, [loading, chatMessages.length]);

  // Upward infinite scroll via IntersectionObserver rooted on the chat scroll container
  useEffect(() => {
    const rootEl = listRef.current;
    const sentinelEl = topSentinelRef.current;
    if (!rootEl || !sentinelEl || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && userScrolledUpRef.current) {
          void loadOlder();
        }
      },
      { root: rootEl, rootMargin: "100px 0px 0px 0px", threshold: 0 },
    );

    observer.observe(sentinelEl);
    return () => observer.disconnect();
  }, [loadOlder, chatHasMore, loading]);

  // Smart realtime scrolling for newly appended WebSocket messages
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (chatMessages.length > prevLenRef.current && !pendingPrependRef.current) {
      const newest = chatMessages[chatMessages.length - 1];
      if (newest) setLatestAnimatedId(newest.id);
      if (atBottom) {
        el.scrollTop = el.scrollHeight;
      } else {
        setUnreadCount((c) => c + (chatMessages.length - prevLenRef.current));
      }
    }
    prevLenRef.current = chatMessages.length;
  }, [chatMessages, atBottom]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSec]);

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distFromBottom < NEAR_BOTTOM_PX;
    if (!nearBottom) {
      userScrolledUpRef.current = true;
    }
    setAtBottom(nearBottom);
    if (nearBottom) {
      setUnreadCount(0);
    }
  }, []);

  const jumpToLatest = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setAtBottom(true);
    setUnreadCount(0);
  }, []);

  const handleSend = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || sending || cooldownSec > 0 || !isAuthenticated || !accessToken) return;
    setSending(true);
    setBanner(null);
    try {
      const msg = await postChatMessageApi(matchId, trimmed, accessToken);
      applyChatEvent(msg);
      setLatestAnimatedId(msg.id);
      setText("");
      setChatDraft(matchId, "");
      setAtBottom(true);
      setUnreadCount(0);
      requestAnimationFrame(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.statusCode === 429 && err.retryAfterSeconds) {
          setCooldownSec(err.retryAfterSeconds);
          setBanner({
            tone: "warn",
            text: `Rate limit reached. Try again in ${err.retryAfterSeconds}s.`,
          });
        } else if (err.statusCode === 422) {
          setBanner({ tone: "error", text: "Message blocked by moderation." });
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
  }, [accessToken, applyChatEvent, cooldownSec, isAuthenticated, matchId, sending, text]);

  const handleReport = useCallback(
    async (messageId: string) => {
      if (!accessToken) {
        setBanner({ tone: "warn", text: "Sign in to report a message." });
        return;
      }
      try {
        await reportChatMessageApi(matchId, messageId, "Inappropriate content", accessToken);
        setBanner({ tone: "info", text: "Message reported for review." });
      } catch (err) {
        setBanner({
          tone: "error",
          text: err instanceof Error ? err.message : "Unable to report message.",
        });
      }
    },
    [accessToken, matchId],
  );

  const handleAdminRemove = useCallback(
    async (messageId: string) => {
      if (!accessToken) return;
      try {
        await removeChatMessageAdminApi(matchId, messageId, accessToken);
        removeChatMessage(messageId);
      } catch (err) {
        setBanner({
          tone: "error",
          text: err instanceof Error ? err.message : "Unable to remove message.",
        });
      }
    },
    [accessToken, matchId, removeChatMessage],
  );

  return {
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
  };
}
