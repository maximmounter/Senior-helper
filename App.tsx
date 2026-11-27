import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SavedProvider, useSaved } from './src/saved';
import { ChatScreen } from './src/screens/ChatScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { ScamScreen } from './src/screens/ScamScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { SettingsProvider, useSettings } from './src/settings';
import { colors } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold });
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SettingsProvider>
        <SavedProvider>
          {/* If the font can't load (bad signal, etc.), open anyway with the phone's normal font. */}
          {fontsLoaded || fontError ? <Main /> : <Loading />}
        </SavedProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

function Loading() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ground }}>
      <ActivityIndicator size="large" color={colors.accent} />
    </View>
  );
}

type Screen = 'chat' | 'scam' | 'setup' | 'saved';

function Main() {
  const { settings, loaded, clear } = useSettings();
  const saved = useSaved();
  const [screen, setScreen] = useState<Screen>('chat');
  const home = () => setScreen('chat');

  // Erase everything Helper keeps on this phone, then show the first-time Setup again.
  const erase = async () => {
    await Promise.all([clear(), saved.clear()]);
    home();
  };

  if (!loaded) return <Loading />;
  // First time: the family member fills in Setup before anything else.
  if (!settings || screen === 'setup') return <SetupScreen onDone={home} onErase={erase} />;

  return (
    <>
      {/* Chat stays mounted so the conversation isn't lost when opening another screen. */}
      <View style={{ flex: 1, display: screen === 'chat' ? 'flex' : 'none' }}>
        {/* key: restart the chat if the name changes */}
        <ChatScreen
          key={settings.seniorName}
          onOpenScamCheck={() => setScreen('scam')}
          onOpenSetup={() => setScreen('setup')}
          onOpenSaved={() => setScreen('saved')}
        />
      </View>
      {screen === 'scam' ? <ScamScreen onDone={home} /> : null}
      {screen === 'saved' ? <SavedScreen onDone={home} /> : null}
    </>
  );
}
