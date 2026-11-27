import { Platform } from 'react-native';
import { config } from './config';

export type StepIcon =
  | 'settings' | 'phone' | 'message' | 'camera' | 'photos' | 'wifi'
  | 'volume' | 'text-size' | 'battery' | 'email' | 'browser' | 'home-button'
  | 'lock' | 'bluetooth' | 'app-store' | 'none';

export type Step = { title: string; detail: string; icon: StepIcon };
// urgent: Helper thinks this may be an emergency (a fall, chest pain, feeling unsafe).
export type Answer = { intro: string; steps: Step[]; urgent?: boolean };

export type ScamVerdict = {
  verdict: 'scam' | 'suspicious' | 'safe';
  headline: string;
  reasons: string[];
  whatToDo: string;
};

export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export type Profile = {
  seniorName: string;
  familyName: string;
  relationship: string;
  techLevel: string;
  notes: string;
};

// Thrown when the phone can't reach the internet (weak signal, airplane mode, etc.)
export class OfflineError extends Error {}

const TIMEOUT_MS = 45_000; // weak signal can be slow; give it time before giving up
const RETRY_DELAY_MS = 2_000;

async function postOnce<T>(path: string, body: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-token': config.appToken },
      body,
      signal: controller.signal,
    });
  } catch {
    throw new OfflineError('Could not reach the server');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`Server error ${res.status}`);
  return res.json();
}

// Tries again automatically if the connection drops or the server hiccups,
// so a weak signal doesn't mean an error on the first try.
async function post<T>(path: string, body: unknown): Promise<T> {
  const json = JSON.stringify(body);
  try {
    return await postOnce<T>(path, json);
  } catch (e) {
    const retryable = e instanceof OfflineError || /Server error 5\d\d/.test(String(e));
    if (!retryable) throw e;
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    return postOnce<T>(path, json);
  }
}

// Friendly words for the senior, depending on what went wrong.
export const errorMessage = (e: unknown, what: 'answer' | 'check') =>
  e instanceof OfflineError
    ? "I can't reach the internet right now. If the signal is weak, try again in a minute or when you're on Wi-Fi."
    : what === 'answer'
      ? 'Sorry, something went wrong on my end. Please try again in a minute.'
      : "Sorry, I couldn't check that just now. Please try again in a minute.";

// Which kind of phone, so Helper's steps match what they see.
// In the website version, read it from the browser.
const platformName = () => {
  if (Platform.OS === 'ios') return 'iPhone';
  if (Platform.OS === 'android') return 'Android phone';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return /Android/.test(ua) ? 'Android phone' : 'iPhone';
};

export type ImageInput = { base64: string; mediaType: string };

export const askQuestion = (history: ChatTurn[], profile?: Profile, image?: ImageInput) =>
  post<Answer>('/api/ask', { history, profile, image, platform: platformName() });

export const checkScam = (input: { text?: string; imageBase64?: string; mediaType?: string }, profile?: Profile) =>
  post<ScamVerdict>('/api/scam', { ...input, profile });
