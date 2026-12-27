"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Expand, Mic, MicOff, Send, Sparkles, Volume2, VolumeX } from "lucide-react";
import { Badge, Button } from "@krikbuzz/ui";

import { useAuth } from "@/features/auth";
import { askMatchApi, type AskAnswerWithMeta } from "@/features/live-match/api/ask.api";
import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";
import { useVoiceAsk, type VoiceLanguage } from "../hooks/use-voice-ask";

interface AskWidgetItem extends AskAnswerWithMeta {
  id: string;
  question: string;
  askedAt: string;
}

const sessionAskCache = new Map<
  string,
  { items: AskWidgetItem[]; draft: string; lang: VoiceLanguage }
>();

export interface MatchAskWidgetProps {
  matchId: string;
  compact?: boolean;
  onExpandClick?: () => void;
}

/**
 * Reusable Ask AI widget. Reads from useLiveMatchStore without creating a WebSocket connection.
 */
export function MatchAskWidget({ matchId, compact = false, onExpandClick }: MatchAskWidgetProps) {
  const { accessToken } = useAuth();
  const match = useLiveMatchStore((s) => s.match);
  const liveSeq = useLiveMatchStore((s) => s.appliedSeq);

  const cached = sessionAskCache.get(matchId);
  const [language, setLanguage] = useState<VoiceLanguage>(cached?.lang ?? "en-IN");
  const [question, setQuestion] = useState(cached?.draft ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [items, setItems] = useState<AskWidgetItem[]>(cached?.items ?? []);

  useEffect(() => {
    sessionAskCache.set(matchId, { items, draft: question, lang: language });
  }, [matchId, items, question, language]);

  const handleVoiceTranscript = useCallback((transcript: string) => {
    setQuestion(transcript);
  }, []);

  const {
    recognitionSupported,
    synthesisSupported,
    voiceState,
    voiceError,
    speaking,
    startListening,
    stopListening,
    speakAnswer,
    stopSpeaking,
  } = useVoiceAsk(handleVoiceTranscript);

  const suggestions = useMemo(() => {
    if (language === "hi-IN") {
      return [
        "Abhi batting kaun kar raha hai?",
        "Pichli 6 balls mein kya hua?",
        "Sabse jyada runs kisne banaye?",
      ];
    }
    const base = ["Who's on strike?", "Last six balls?", "Top scorer?"];
    if (match?.innings === 2 && match.target) {
      return ["Runs needed?", "Who's on strike?", "Last six balls?"];
    }
    return base;
  }, [language, match?.innings, match?.target]);

  async function submitQuestion(rawQ: string) {
    const trimmed = rawQ.trim();
    if (!trimmed || submitting) return;
    if (voiceState === "listening") {
      stopListening(false);
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await askMatchApi(matchId, { question: trimmed }, accessToken);
      setItems((prev) => [
        {
          ...res,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          question: trimmed,
          askedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
        ...prev.slice(0, 9),
      ]);
      setQuestion("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to answer right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Ask AI"
      className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink)]">
            Ask AI
          </h2>
          <span className="rounded bg-[var(--kb-wash)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--kb-pitch)]">
            Private
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLanguage((l) => (l === "en-IN" ? "hi-IN" : "en-IN"))}
            className="min-h-[28px] rounded border border-[var(--kb-rule)] px-2 text-[11px] font-semibold text-[var(--kb-secondary)] hover:bg-[var(--kb-paper)]"
            aria-label={
              language === "en-IN"
                ? "EN: switch Ask language to Hindi"
                : "हिन्दी: switch Ask language to English"
            }
          >
            {language === "en-IN" ? "EN" : "हिन्दी"}
          </button>
          <Link
            href={`/matches/${encodeURIComponent(matchId)}/ask`}
            onClick={onExpandClick}
            aria-label="Expand Ask AI to full page"
            className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded border border-[var(--kb-rule)] text-[var(--kb-secondary)] hover:bg-[var(--kb-paper)] hover:text-[var(--kb-ink)]"
          >
            <Expand className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <p className="mt-1 text-xs text-[var(--kb-secondary)]">Ask anything about this match.</p>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            disabled={submitting}
            onClick={() => {
              const mapped =
                s === "Last six balls?"
                  ? "What happened in the last six balls?"
                  : s === "Runs needed?"
                    ? "How many runs are needed and what is the required run rate?"
                    : s === "Top scorer?"
                      ? "Who is the top scorer?"
                      : s;
              void submitQuestion(mapped);
            }}
            className="min-h-[32px] rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-2.5 py-1 text-xs font-medium text-[var(--kb-ink)] transition-colors hover:border-[var(--kb-pitch)] hover:bg-[var(--kb-wash)] disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="mt-3 flex items-center gap-1.5"
      >
        <label htmlFor={`ask-widget-input-${compact ? "m" : "d"}`} className="sr-only">
          Ask anything about this match
        </label>
        <input
          id={`ask-widget-input-${compact ? "m" : "d"}`}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={500}
          placeholder={language === "hi-IN" ? "मैच के बारे में पूछें…" : "Ask about score, batters, overs…"}
          className="min-h-[40px] min-w-0 flex-1 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 text-sm text-[var(--kb-ink)] placeholder:text-[var(--kb-secondary)] focus:border-[var(--kb-pitch)] focus:outline-none"
        />
        {recognitionSupported ? (
          <button
            type="button"
            onClick={() =>
              voiceState === "listening" ? stopListening(true) : startListening(language)
            }
            aria-label={voiceState === "listening" ? "Stop voice input" : "Start voice input"}
            className={`inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[var(--kb-radius-sm)] border ${
              voiceState === "listening"
                ? "border-[var(--kb-live)] bg-[var(--kb-alert-wash)] text-[var(--kb-live)]"
                : "border-[var(--kb-rule)] bg-[var(--kb-sheet)] text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
            }`}
          >
            {voiceState === "listening" ? (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
        <Button
          type="submit"
          variant="primary"
          disabled={submitting || !question.trim()}
          aria-label="Submit Ask AI question"
          className="min-h-[40px] min-w-[40px] shrink-0 px-3"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      {submitting ? (
        <p className="mt-2 text-xs text-[var(--kb-secondary)]" role="status">
          Checking match stats through ball #{liveSeq}…
        </p>
      ) : null}
      {voiceError ? (
        <p className="mt-2 text-xs text-[var(--kb-live)]" role="alert">
          {voiceError}
        </p>
      ) : null}
      {errorMsg ? (
        <p className="mt-2 text-xs text-[var(--kb-live)]" role="alert">
          {errorMsg}
        </p>
      ) : null}

      {items.length > 0 ? (
        <div
          className={`mt-3 space-y-2 ${compact ? "max-h-56" : "max-h-64"} overflow-y-auto pr-0.5`}
        >
          {items.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] p-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--kb-secondary)]">
                <span className="truncate font-semibold text-[var(--kb-ink)]">{item.question}</span>
                <span className="shrink-0">{item.askedAt}</span>
              </div>
              <p className="mt-1 text-sm leading-snug text-[var(--kb-ink)]">{item.answer}</p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <Badge tone={item.status === "answered" ? "wash" : "neutral"}>
                  {item.status === "answered"
                    ? `Match stats · #${item.sourceSeq ?? liveSeq}`
                    : "Out of scope"}
                </Badge>
                {synthesisSupported ? (
                  <button
                    type="button"
                    onClick={() => (speaking ? stopSpeaking() : speakAnswer(item.answer, language))}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--kb-link)] hover:underline"
                  >
                    {speaking ? (
                      <>
                        <VolumeX className="h-3 w-3" aria-hidden="true" /> Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" aria-hidden="true" /> Listen
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
