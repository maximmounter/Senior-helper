import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ChatScreen } from './src/screens/ChatScreen';
import { ScamScreen } from './src/screens/ScamScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { SettingsProvider, useSettings } from './src/settings';
import { colors } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold });
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {/* If the font can't load (bad signal, etc.), open anyway with the phone's normal font. */}
      <SettingsProvider>{fontsLoaded || fontError ? <Main /> : <Loading />}</SettingsProvider>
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

function Main() {
  const { settings, loaded } = useSettings();
  const [screen, setScreen] = useState<'chat' | 'scam' | 'setup'>('chat');

  if (!loaded) return <Loading />;
  // First time: the family member fills in Setup before anything else.
  if (!settings) return <SetupScreen onDone={() => setScreen('chat')} />;
  if (screen === 'setup') return <SetupScreen onDone={() => setScreen('chat')} />;

  return (
    <>
      {/* Chat stays mounted so the conversation isn't lost when checking a scam. */}
      <View style={{ flex: 1, display: screen === 'chat' ? 'flex' : 'none' }}>
        {/* key: restart the chat greeting if the name changes */}
        <ChatScreen
          key={settings.seniorName}
          onOpenScamCheck={() => setScreen('scam')}
          onOpenSetup={() => setScreen('setup')}
        />
      </View>
      {screen === 'scam' ? <ScamScreen onDone={() => setScreen('chat')} /> : null}
    </>
  );
}
