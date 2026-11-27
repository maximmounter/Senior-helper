import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { useRef, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Linking, Platform, Pressable,
  ScrollView, ScrollViewInstance, StyleSheet, Text, TextInput, TextInputInstance, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Answer, askQuestion, ChatTurn, errorMessage } from '../api';
import { AnswerCard } from '../components/AnswerCard';
import { Picture, pickPicture } from '../images';
import { useProfile, useSettings, useTextScale } from '../settings';
import { colors, fonts, size } from '../theme';
import { useVoiceInput } from '../voice';

type Message =
  | { id: string; role: 'user'; text: string; imageUri?: string }
  | { id: string; role: 'assistant'; text?: string; answer?: Answer; spoken?: boolean };

const SCREEN_QUESTION = 'What should I do on this screen?';

const greeting = (name: string) => {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return `${part}, ${name}. What can I help you with?`;
};

// Turn our chat into plain text the AI can read back as context.
const toHistory = (messages: Message[]): ChatTurn[] =>
  messages
    .filter((m) => m.role === 'user' || m.answer)
    .slice(-10)
    .map((m) =>
      m.role === 'user'
        ? { role: 'user', content: m.imageUri ? `${m.text}\n(They shared a screenshot with this question.)` : m.text }
        : {
            role: 'assistant',
            content: [m.answer!.intro, ...m.answer!.steps.map((s, i) => `Step ${i + 1}: ${s.title}. ${s.detail}`)].join('\n'),
          },
    );

export function ChatScreen({ onOpenScamCheck, onOpenSetup }: { onOpenScamCheck: () => void; onOpenSetup: () => void }) {
  const { settings } = useSettings();
  const seniorName = settings?.seniorName ?? 'friend';
  const familyName = settings?.familyName ?? 'family';
  const profile = useProfile();
  const scale = useTextScale();
  const fs = (n: number) => ({ fontSize: Math.round(n * scale), lineHeight: Math.round(n * scale * 1.38) });
  const [messages, setMessages] = useState<Message[]>([{ id: 'hello', role: 'assistant', text: greeting(seniorName) }]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [showDictationTip, setShowDictationTip] = useState(false);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const inputRef = useRef<TextInputInstance>(null);

  // `spoken`: they asked by talking, so read the answer out loud too.
  const send = async (text: string, spoken = false) => {
    const question = text.trim() || (picture ? SCREEN_QUESTION : '');
    if (!question || loading) return;
    const pic = picture;
    const next: Message[] = [...messages, { id: `${Date.now()}`, role: 'user', text: question, imageUri: pic?.uri }];
    setMessages(next);
    setDraft('');
    setPicture(null);
    setNotice(null);
    setLoading(true);
    try {
      const image = pic ? { base64: pic.base64, mediaType: pic.mediaType } : undefined;
      const answer = await askQuestion(toHistory(next), profile, image);
      setMessages((m) => [...m, { id: `${Date.now()}a`, role: 'assistant', answer, spoken }]);
    } catch (e) {
      setMessages((m) => [...m, { id: `${Date.now()}e`, role: 'assistant', text: errorMessage(e, 'answer') }]);
    } finally {
      setLoading(false);
    }
  };

  const voice = useVoiceInput((heard) => send(heard, true));

  const onMic = () => {
    if (voice.listening) return voice.stop();
    if (!voice.supported) {
      // Expo Go app: use the keyboard's own microphone instead.
      inputRef.current?.focus();
      setShowDictationTip(true);
      return;
    }
    // iPhone browsers only allow speaking out loud after a tap, so "warm up" the voice now.
    if (Platform.OS === 'web') Speech.speak(' ', { volume: 0 });
    setNotice(null);
    voice.start();
  };

  const voiceProblem =
    voice.error === 'not-allowed'
      ? 'To talk to me, Helper needs to use the microphone. Tap “Allow” when your phone asks.'
      : voice.error === 'no-speech'
        ? "I didn't hear anything. Tap the microphone and try again."
        : voice.error
          ? "Sorry, I couldn't hear that. Please try again, or type your question."
          : null;

  const addPicture = async () => {
    try {
      const pic = await pickPicture();
      if (pic) setPicture(pic);
    } catch {
      setNotice("Sorry, I couldn't open that picture. Please try a different one.");
    }
  };

  const callFamily = () => settings?.familyPhone && Linking.openURL(`tel:${settings.familyPhone}`);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          {/* Press and hold to reach Setup. Hidden on purpose so it isn't tapped by accident. */}
          <Pressable onLongPress={onOpenSetup} delayLongPress={1500} style={styles.brandWrap} accessibilityHint="Press and hold to change settings">
            <Text style={styles.brand}>Helper</Text>
          </Pressable>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Call ${familyName}`} onPress={callFamily} style={[styles.pill, styles.callPill]}>
              <Ionicons name="call" size={22} color={colors.white} />
              <Text style={[styles.pillText, { color: colors.white }]} numberOfLines={1}>
                Call {familyName}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Scam check" onPress={onOpenScamCheck} style={[styles.pill, styles.scamPill]}>
              <Ionicons name="shield-outline" size={22} color={colors.warn} />
              <Text style={[styles.pillText, { color: colors.warn }]} numberOfLines={1}>Scam check</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.thread}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((m) =>
            m.role === 'user' ? (
              <View key={m.id} style={styles.userGroup}>
                {m.imageUri ? (
                  <Image source={{ uri: m.imageUri }} style={styles.sentPicture} resizeMode="cover" accessibilityLabel="Your screenshot" />
                ) : null}
                <Text style={[styles.bubble, styles.userBubble, fs(21)]}>{m.text}</Text>
              </View>
            ) : m.answer ? (
              <AnswerCard
                key={m.id}
                answer={m.answer}
                speak={m.spoken}
                onStuck={(n) => send(`I'm stuck on step ${n}. Can you explain it another way?`)}
              />
            ) : (
              <Text key={m.id} style={[styles.bubble, styles.helperBubble, fs(21)]}>{m.text}</Text>
            ),
          )}
          {loading ? (
            <View style={[styles.bubble, styles.helperBubble, styles.thinking]}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.thinkingText}>Thinking…</Text>
            </View>
          ) : null}
          {voiceProblem || notice ? (
            <Text style={[styles.bubble, styles.helperBubble, fs(21)]}>{voiceProblem ?? notice}</Text>
          ) : null}
          {showDictationTip ? (
            <Text style={[styles.bubble, styles.helperBubble, fs(21)]}>
              To talk instead of type, tap the small microphone on the keyboard, then say your question.
            </Text>
          ) : null}
        </ScrollView>

        {picture ? (
          <View style={styles.attachment}>
            <Image source={{ uri: picture.uri }} style={styles.attachmentThumb} resizeMode="cover" accessibilityLabel="The picture you added" />
            <Text style={[styles.attachmentText, fs(18)]}>Picture added. Ask about it, or tap the arrow.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Remove picture" onPress={() => setPicture(null)} style={styles.removeButton}>
              <Ionicons name="close" size={26} color={colors.ink} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.composer}>
          {voice.listening ? (
            <View style={[styles.inputWrap, styles.listeningWrap]} accessibilityLiveRegion="polite">
              <Text style={[styles.listeningLabel, fs(16)]}>Listening… say your question</Text>
              <Text style={[styles.heard, fs(20)]}>{voice.heard || ' '}</Text>
            </View>
          ) : (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel="Add a screenshot or photo" onPress={addPicture} style={styles.pictureButton}>
                <Ionicons name="image-outline" size={28} color={colors.accent} />
              </Pressable>
              <View style={styles.inputWrap}>
                <TextInput
                  ref={inputRef}
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={picture ? 'Ask about the picture…' : 'Type your question…'}
                  placeholderTextColor="#6B675F"
                  accessibilityLabel="Your question"
                  style={styles.input}
                  multiline
                  returnKeyType="send"
                  submitBehavior="submit"
                  onSubmitEditing={() => send(draft)}
                />
              </View>
            </>
          )}
          {!voice.listening && (draft.trim() || picture) ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Send question" onPress={() => send(draft)} style={styles.sendButton}>
              <Ionicons name="arrow-up" size={30} color={colors.white} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={voice.listening ? 'Stop listening' : 'Talk to Helper'}
              onPress={onMic}
              style={[styles.sendButton, voice.listening && styles.stopButton]}
            >
              <Ionicons name={voice.listening ? 'stop' : 'mic'} size={30} color={colors.white} />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  flex: { flex: 1 },
  header: { gap: 10, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 6 },
  brandWrap: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  brand: { fontFamily: fonts.bold, fontSize: 24, color: colors.accent },
  actions: { flexDirection: 'row', gap: 10 },
  pill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 54, paddingHorizontal: 12, borderRadius: 27, borderWidth: 2,
  },
  callPill: { backgroundColor: colors.ok, borderColor: colors.ok },
  scamPill: { backgroundColor: colors.white, borderColor: colors.warn },
  pillText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 19 },
  thread: { padding: 20, gap: 14 },
  userGroup: { alignSelf: 'flex-end', alignItems: 'flex-end', gap: 8, maxWidth: '88%' },
  sentPicture: { width: 180, height: 240, borderRadius: 16, backgroundColor: colors.soft },
  bubble: {
    maxWidth: '88%', paddingVertical: 14, paddingHorizontal: 18, borderRadius: 20,
    fontFamily: fonts.regular, fontSize: size.body, lineHeight: 29, overflow: 'hidden',
  },
  helperBubble: { alignSelf: 'flex-start', backgroundColor: colors.soft, color: colors.ink, borderBottomLeftRadius: 6 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.accent, color: colors.white, borderBottomRightRadius: 6 },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thinkingText: { fontFamily: fonts.regular, fontSize: size.body, color: colors.muted },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  inputWrap: {
    flex: 1, minHeight: 64, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 32,
    borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.white,
  },
  input: { fontFamily: fonts.regular, fontSize: 20, color: colors.ink, maxHeight: 140, paddingVertical: 14 },
  sendButton: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  stopButton: { backgroundColor: colors.warn },
  pictureButton: {
    width: 56, height: 64, borderRadius: 20, borderWidth: 2, borderColor: colors.line,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  listeningWrap: { borderColor: colors.warn, paddingVertical: 10, gap: 2 },
  listeningLabel: { fontFamily: fonts.bold, color: colors.warn },
  heard: { fontFamily: fonts.regular, color: colors.ink },
  attachment: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, marginTop: 4, padding: 10,
    borderRadius: 18, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.line,
  },
  attachmentThumb: { width: 52, height: 68, borderRadius: 10, backgroundColor: colors.soft },
  attachmentText: { flex: 1, fontFamily: fonts.regular, color: colors.ink },
  removeButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
});
