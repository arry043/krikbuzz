"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceState =
  "unsupported" | "idle" | "listening" | "processing" | "permission_denied" | "error";

export type VoiceLanguage = "en-IN" | "hi-IN";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function formatCricketSpeechText(text: string): string {
  return text
    .replace(/\b(\d{1,3})\/(\d{1,2})\b/g, "$1 runs for $2 wickets")
    .replace(/\b(\d{1,2})\.(\d)\s+overs\b/gi, "$1 overs and $2 balls")
    .replace(/\bRRR\b/g, "required run rate")
    .replace(/\bCRR\b/g, "current run rate");
}

export function useVoiceAsk(onTranscript: (text: string, isFinal: boolean) => void) {
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [synthesisSupported, setSynthesisSupported] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const sessionGenRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const recCtor = getSpeechRecognitionCtor();
    const synthOk = typeof window !== "undefined" && "speechSynthesis" in window;
    setRecognitionSupported(Boolean(recCtor));
    setSynthesisSupported(synthOk);
    if (!recCtor) {
      setVoiceState("unsupported");
    }

    return () => {
      sessionGenRef.current += 1;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopListening = useCallback((cancel = false) => {
    sessionGenRef.current += 1;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        if (cancel) recognitionRef.current.abort();
        else recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setVoiceState((prev) => (prev === "unsupported" ? "unsupported" : "idle"));
  }, []);

  const startListening = useCallback(
    (lang: VoiceLanguage) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setVoiceState("unsupported");
        setVoiceError("Voice input is unavailable in this browser. Please type your question.");
        return;
      }

      stopListening(true);
      const gen = sessionGenRef.current;
      setVoiceError(null);
      setVoiceState("listening");

      const rec = new Ctor();
      rec.lang = lang;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;

      timeoutRef.current = setTimeout(() => {
        if (sessionGenRef.current !== gen) return;
        stopListening(true);
        setVoiceError("Listening timed out. Tap microphone to try again or type your question.");
      }, 25_000);

      rec.onresult = (event) => {
        if (sessionGenRef.current !== gen) return;
        let combined = "";
        let isFinal = false;
        for (let i = 0; i < event.results.length; i++) {
          const r = event.results[i];
          if (r?.[0]?.transcript) {
            combined += r[0].transcript;
          }
          if (r?.isFinal) isFinal = true;
        }
        if (combined.trim()) {
          onTranscript(combined.trim(), isFinal);
        }
      };

      rec.onerror = (event) => {
        if (sessionGenRef.current !== gen) return;
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        recognitionRef.current = null;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceState("permission_denied");
          setVoiceError("Microphone access was denied. You can still type your question.");
        } else if (event.error === "aborted") {
          setVoiceState("idle");
        } else {
          setVoiceState("error");
          setVoiceError(`Voice recognition error (${event.error}). You can type your question.`);
        }
      };

      rec.onend = () => {
        if (sessionGenRef.current !== gen) return;
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        recognitionRef.current = null;
        setVoiceState((prev) =>
          prev === "permission_denied" || prev === "error" || prev === "unsupported"
            ? prev
            : "idle",
        );
      };

      try {
        rec.start();
      } catch {
        setVoiceState("error");
        setVoiceError("Could not start microphone recognition.");
      }
    },
    [onTranscript, stopListening],
  );

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakAnswer = useCallback(
    (text: string, lang: VoiceLanguage) => {
      if (!synthesisSupported || typeof window === "undefined") return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(formatCricketSpeechText(text));
      utterance.lang = lang;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [synthesisSupported],
  );

  return {
    recognitionSupported,
    synthesisSupported,
    voiceState,
    voiceError,
    speaking,
    startListening,
    stopListening,
    speakAnswer,
    stopSpeaking,
  };
}
