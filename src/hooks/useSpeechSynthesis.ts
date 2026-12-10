import { useCallback, useEffect, useRef, useState } from 'react';
import { LANGUAGE_BCP47_MAP } from '../constants/safety.ts';
import type { SupportedLanguage } from '../types/report.ts';

interface SpeechSynthesisState {
  isSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  voicesLoaded: boolean;
  speak: (text: string, language: SupportedLanguage) => void;
  pauseOrResume: () => void;
  stop: () => void;
}

export function useSpeechSynthesis(): SpeechSynthesisState {
  const isSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      voicesRef.current = available;
      if (available.length > 0) {
        setVoicesLoaded(true);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      window.speechSynthesis.cancel();
    };
  }, [isSupported]);

  const stop = useCallback(() => {
    if (!isSupported) {
      return;
    }
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
  }, [isSupported]);

  const speak = useCallback(
    (text: string, language: SupportedLanguage) => {
      if (!isSupported || !text.trim()) {
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new window.SpeechSynthesisUtterance(text);
      const bcp47 = LANGUAGE_BCP47_MAP[language] ?? 'en-US';
      utterance.lang = bcp47;
      utterance.rate = 0.96;

      const voices =
        voicesRef.current.length > 0
          ? voicesRef.current
          : window.speechSynthesis.getVoices();
      const langPrefix = bcp47.split('-')[0].toLowerCase();

      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));

      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setIsPaused(false);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setIsPaused(false);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setIsPaused(false);
      };

      setIsSpeaking(true);
      setIsPaused(false);
      window.speechSynthesis.speak(utterance);
    },
    [isSupported]
  );

  const pauseOrResume = useCallback(() => {
    if (!isSupported || !isSpeaking) {
      return;
    }
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [isPaused, isSpeaking, isSupported]);

  return {
    isSupported,
    isSpeaking,
    isPaused,
    voicesLoaded,
    speak,
    pauseOrResume,
    stop,
  };
}
