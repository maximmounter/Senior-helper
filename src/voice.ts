import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

// Speech-to-text using the browser's built-in listener (Safari and Chrome have it).
// In the Expo Go app this isn't available, and Helper falls back to the keyboard microphone.

type VoiceError = 'not-allowed' | 'no-speech' | 'other';

const getRecognizer = (): any => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export function useVoiceInput(onFinished: (text: string) => void) {
  const Recognizer = getRecognizer();
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState<VoiceError | null>(null);
  const recRef = useRef<any>(null);
  const textRef = useRef('');
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;

  useEffect(() => () => recRef.current?.abort?.(), []);

  const start = () => {
    if (!Recognizer || listening) return;
    setError(null);
    setHeard('');
    textRef.current = '';
    const rec = new Recognizer();
    rec.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
    rec.interimResults = true; // show words as they speak
    rec.continuous = false; // stop by itself when they pause
    rec.onresult = (e: any) => {
      let text = '';
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      textRef.current = text;
      setHeard(text);
    };
    rec.onerror = (e: any) => {
      setError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'not-allowed' : e.error === 'no-speech' ? 'no-speech' : 'other');
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      const text = textRef.current.trim();
      if (text) finishedRef.current(text);
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError('other');
    }
  };

  const stop = () => recRef.current?.stop();

  return { supported: !!Recognizer, listening, heard, error, start, stop, clearError: () => setError(null) };
}
