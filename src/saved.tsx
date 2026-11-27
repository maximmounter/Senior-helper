import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import type { Answer } from './api';

// Answers they want to keep, like "how to video call Lily". Saved on this phone only.
export type SavedItem = { id: string; question: string; answer: Answer; savedAt: number };

const KEY = 'helper.saved.v1';
const keyOf = (question: string, answer: Answer) => `${question.trim().toLowerCase()}|${answer.intro}`;

type Ctx = {
  items: SavedItem[];
  isSaved: (question: string, answer: Answer) => boolean;
  toggle: (question: string, answer: Answer) => void;
  remove: (id: string) => void;
  clear: () => Promise<void>;
};

const SavedContext = createContext<Ctx>({
  items: [], isSaved: () => false, toggle: () => {}, remove: () => {}, clear: async () => {},
});

export function SavedProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<SavedItem[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => raw && setItems(JSON.parse(raw))).catch(() => {});
  }, []);

  const write = (next: SavedItem[]) => {
    setItems(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };

  const isSaved = (q: string, a: Answer) => items.some((i) => keyOf(i.question, i.answer) === keyOf(q, a));

  const toggle = (q: string, a: Answer) => {
    const k = keyOf(q, a);
    if (items.some((i) => keyOf(i.question, i.answer) === k)) write(items.filter((i) => keyOf(i.question, i.answer) !== k));
    else write([{ id: `${Date.now()}`, question: q.trim(), answer: a, savedAt: Date.now() }, ...items].slice(0, 50));
  };

  const remove = (id: string) => write(items.filter((i) => i.id !== id));

  const clear = async () => {
    setItems([]);
    await AsyncStorage.removeItem(KEY).catch(() => {});
  };

  return <SavedContext.Provider value={{ items, isSaved, toggle, remove, clear }}>{children}</SavedContext.Provider>;
}

export const useSaved = () => useContext(SavedContext);
