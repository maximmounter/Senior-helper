import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

// What the family fills in on the Setup screen. Saved on this phone only.
export type TechLevel = 'new' | 'basics' | 'comfortable';
export type TextSize = 'large' | 'xl';

export type Settings = {
  seniorName: string;
  familyName: string;
  familyPhone: string;
  relationship: string; // e.g. "Daughter"; '' if not chosen
  techLevel: TechLevel;
  textSize: TextSize;
  autoRead: boolean;
  notes: string;
};

export const DEFAULTS: Omit<Settings, 'seniorName' | 'familyName' | 'familyPhone'> = {
  relationship: '',
  techLevel: 'basics',
  textSize: 'large',
  autoRead: false,
  notes: '',
};

const KEY = 'helper.settings.v1';

type Ctx = {
  settings: Settings | null;
  loaded: boolean;
  save: (s: Settings) => Promise<void>;
  clear: () => Promise<void>;
};

const SettingsContext = createContext<Ctx>({ settings: null, loaded: false, save: async () => {}, clear: async () => {} });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        // Fill in defaults for anything saved by an older version of the app.
        if (raw) setSettings({ ...DEFAULTS, ...JSON.parse(raw) });
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const save = async (s: Settings) => {
    setSettings(s);
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  };

  const clear = async () => {
    setSettings(null);
    await AsyncStorage.removeItem(KEY).catch(() => {});
  };

  return <SettingsContext.Provider value={{ settings, loaded, save, clear }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);

// Multiply font sizes by this. Extra large = 20% bigger.
export const useTextScale = () => (useSettings().settings?.textSize === 'xl' ? 1.2 : 1);

// The parts of the settings the server uses to tailor answers. No phone number.
export const useProfile = () => {
  const s = useSettings().settings;
  return s
    ? { seniorName: s.seniorName, familyName: s.familyName, relationship: s.relationship, techLevel: s.techLevel, notes: s.notes }
    : undefined;
};

// Keep only digits and a leading +, so the phone can dial it.
export const cleanPhone = (raw: string) => {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  return trimmed.startsWith('+') ? `+${digits}` : digits;
};
