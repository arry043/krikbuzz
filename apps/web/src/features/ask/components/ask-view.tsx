"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Badge, Button, EmptyState, PageContainer, SectionHeader } from "@krikbuzz/ui";

import { useAuth } from "@/features/auth";
import { askMatchApi, type AskAnswerWithMeta } from "@/features/live-match/api/ask.api";
import { useLiveMatch } from "@/features/live-match/hooks/use-live-match";
import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";
import { useVoiceAsk, type VoiceLanguage } from "../hooks/use-voice-ask";

interface AskConversationItem extends AskAnswerWithMeta {
  id: string;
  question: string;
  askedAt: string;
}

export function AskView({ matchId }: { matchId: string }) {
  useLiveMatch(matchId);

  const { accessToken } = useAuth();
  const match = useLiveMatchStore((s) => s.match);
  const liveSeq = useLiveMatchStore((s) => s.appliedSeq);

  const [language, setLanguage] = useState<VoiceLanguage>("en-IN");
  const [question, setQuestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [items, setItems] = useState<AskConversationItem[]>([]);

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
    const base = [
      "Who is the top scorer?",
      "Who has taken the most wickets?",
      "What happened in the last over?",
      "How many boundaries have been hit?",
      "What is the highest partnership?",
    ];
    if (match?.innings === 2 && match.target) {
      base.unshift("How many runs are needed and what is the required run rate?");
    }
    if (language === "hi-IN") {
      return [
        "सबसे ज्यादा रन किसने बनाए हैं?",
        "सबसे ज्यादा विकेट किसने लिए हैं?",
        "पिछले ओवर में कितने रन बने?",
        ...base.slice(0, 2),
      ];
    }
    return base.slice(0, 5);
  }, [language, match?.innings, match?.target]);

  async function submitQuestion(rawQ: string) {
    const trimmed = rawQ.trim();
    if (!trimmed || submitting) return;
    if (voiceState === "listening") {
      stopListening(false);
    }

    setSubmitting(true);
    setErrorMsg(null);
    setLastFailedQuestion(null);

    try {
      const res = await askMatchApi(matchId, { question: trimmed }, accessToken);
      setItems((prev) => [
        {
          ...res,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          question: trimmed,
          askedAt: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
      setQuestion("");
    } catch (err) {
      setLastFailedQuestion(trimmed);
      setErrorMsg(err instanceof Error ? err.message : "Unable to retrieve the answer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main id="main-content">
      <PageContainer className="space-y-6 py-6">
        <h1 className="sr-only">Ask the Match</h1>

        <div className="mx-auto max-w-3xl space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionHeader
              title="Ask the Match"
              subtitle="Grounded answers computed strictly from persisted match statistics."
              accentRule
            />

            <div className="flex items-center gap-1 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-1">
              {(
                [
                  { code: "en-IN", label: "English" },
                  { code: "hi-IN", label: "हिन्दी" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                    language === opt.code
                      ? "bg-[var(--kb-pitch)] text-white"
                      : "text-[var(--kb-ink-secondary)] hover:text-[var(--kb-ink)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {match ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-3 py-2 text-xs">
              <span className="font-semibold text-[var(--kb-ink)]">
                {match.battingTeam} {match.score.runs}/{match.score.wickets} ({match.score.overs}{" "}
                ov)
              </span>
              <span className="font-mono text-[var(--kb-ink-secondary)]">
                Cycle {match.cycleId} · Seq #{liveSeq}
              </span>
            </div>
          ) : null}

          {/* Suggested Questions */}
          <div aria-label="Suggested questions" className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={submitting}
                onClick={() => void submitQuestion(s)}
                className="rounded-full border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-3 py-1.5 text-xs font-medium text-[var(--kb-ink)] hover:border-[var(--kb-pitch)] hover:bg-[var(--kb-wash)] disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>

          {/* Composer */}
          <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--kb-ink-secondary)]">
              <label htmlFor="ask-question-input" className="font-semibold text-[var(--kb-ink)]">
                Your Question (Private)
              </label>
              <span className="tabular-nums">{question.length}/500</span>
            </div>

            <textarea
              id="ask-question-input"
              rows={2}
              maxLength={500}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submitQuestion(question);
                }
              }}
              placeholder={
                language === "hi-IN"
                  ? "मैच के स्कोर, खिलाड़ी या ओवर के बारे में पूछें…"
                  : "Ask about top scorer, chase equation, overs, wickets, or boundaries…"
              }
              className="w-full resize-none rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 py-2 text-sm text-[var(--kb-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--kb-pitch)]"
            />

            {voiceError ? (
              <p role="status" className="text-xs text-amber-800">
                {voiceError}
              </p>
            ) : !recognitionSupported ? (
              <p className="text-xs text-[var(--kb-ink-secondary)]">
                Voice input is unavailable in this browser; typed questions are ready.
              </p>
            ) : null}

            {errorMsg ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--kb-radius-sm)] bg-[var(--kb-alert-wash)] px-3 py-2 text-xs text-[var(--kb-live)]"
              >
                <span>{errorMsg}</span>
                {lastFailedQuestion ? (
                  <button
                    type="button"
                    onClick={() => void submitQuestion(lastFailedQuestion)}
                    className="font-semibold underline underline-offset-4"
                  >
                    Retry
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {voiceState === "listening" ? (
                  <Button variant="secondary" onClick={() => stopListening(true)}>
                    Stop Listening
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    disabled={!recognitionSupported || submitting}
                    aria-label="Ask using your voice"
                    onClick={() => startListening(language)}
                  >
                    {recognitionSupported ? "🎤 Voice" : "🎤 Unsupported"}
                  </Button>
                )}
                {voiceState === "listening" ? (
                  <span role="status" className="text-xs font-medium text-[var(--kb-live)]">
                    Listening ({language})…
                  </span>
                ) : null}
              </div>

              <Button
                variant="primary"
                disabled={submitting || question.trim().length === 0}
                onClick={() => void submitQuestion(question)}
              >
                {submitting ? "Checking match stats…" : "Ask"}
              </Button>
            </div>
          </div>

          {/* Private Answers */}
          {items.length === 0 ? (
            <EmptyState
              title="Ask anything about this match"
              description="Answers are computed directly from persisted ball-by-ball records and remain private to your session."
            />
          ) : (
            <div className="space-y-3" aria-label="Private answers">
              {items.map((item) => {
                const isOlderSnapshot =
                  item.sourceSeq !== null && liveSeq > 0 && item.sourceSeq < liveSeq;
                return (
                  <article
                    key={item.id}
                    className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--kb-ink-secondary)]">
                        {item.question}
                      </p>
                      <Badge tone={item.status === "answered" ? "live" : "neutral"}>
                        {item.intent ?? "ASK"}
                      </Badge>
                    </div>

                    <p className="text-base font-medium leading-relaxed text-[var(--kb-ink)]">
                      {item.answer}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--kb-rule)] pt-2 text-xs text-[var(--kb-ink-secondary)]">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.sourceSeq !== null ? (
                          <span className="font-mono">
                            Based on recorded match data through delivery #{item.sourceSeq}
                          </span>
                        ) : null}
                        <span>· {item.askedAt}</span>
                        {isOlderSnapshot ? (
                          <span className="text-amber-800">
                            (Earlier snapshot; live seq #{liveSeq})
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-3">
                        {synthesisSupported ? (
                          speaking ? (
                            <button
                              type="button"
                              onClick={stopSpeaking}
                              className="font-semibold text-[var(--kb-live)] underline underline-offset-4"
                            >
                              Stop Audio
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => speakAnswer(item.answer, language)}
                              className="font-semibold text-[var(--kb-pitch)] underline underline-offset-4"
                            >
                              Listen
                            </button>
                          )
                        ) : null}
                        {item.sourceSeq ? (
                          <Link
                            href={`/matches/${encodeURIComponent(matchId)}/commentary?seq=${item.sourceSeq}`}
                            className="font-semibold text-[var(--kb-link)] underline underline-offset-4"
                          >
                            View evidence
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </PageContainer>
    </main>
  );
}
