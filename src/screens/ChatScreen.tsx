import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { useRef, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, ScrollViewInstance, StyleSheet, Text, TextInput, TextInputInstance, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Answer, askQuestion, ChatTurn, errorMessage } from '../api';
import { AnswerCard } from '../components/AnswerCard';
import { FadeIn } from '../components/FadeIn';
import { callNumber } from '../family';
import { Picture, pickPicture } from '../images';
import { useSaved } from '../saved';
import { useProfile, useSettings, useTextScale } from '../settings';
import { colors, fonts, radius, shadow } from '../theme';
import { useVoiceInput } from '../voice';

type Message =
  | { id: string; role: 'user'; text: string; imageUri?: string }
  | { id: string; role: 'assistant'; text?: string; answer?: Answer; question?: string; spoken?: boolean };

const SCREEN_QUESTION = 'What should I do on this screen?';
const EXAMPLES = ['How do I make the words bigger?', 'How do I video call my family?', 'Why is my phone so quiet?'];

const greeting = (name: string) => {
  const h = new Date().getHours();
  return `${h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}, ${name}.`;
};

// Turn the chat into plain text Claude can read back as context.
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

type Props = { onOpenScamCheck: () => void; onOpenSetup: () => void; onOpenSaved: () => void };

export function ChatScreen({ onOpenScamCheck, onOpenSetup, onOpenSaved }: Props) {
  const { settings } = useSettings();
  const { items: savedItems } = useSaved();
  const seniorName = settings?.seniorName ?? 'friend';
  const familyName = settings?.familyName ?? 'family';
  const profile = useProfile();
  const scale = useTextScale();
  const fs = (n: number) => ({ fontSize: Math.round(n * scale), lineHeight: Math.round(n * scale * 1.38) });

  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const inputRef = useRef<TextInputInstance>(null);
  const started = messages.length > 0;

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
      setMessages((m) => [...m, { id: `${Date.now()}a`, role: 'assistant', answer, question, spoken }]);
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
      setNotice('To talk instead of type, tap the small microphone on the keyboard, then say your question.');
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

  const startOver = () => {
    Speech.stop();
    setMessages([]);
    setNotice(null);
    voice.clearError();
  };

  const tip = voiceProblem ?? notice;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header: just the name and the one button that matters most. */}
        <View style={styles.header}>
          {/* Press and hold to reach Setup. Hidden on purpose so it isn't tapped by accident. */}
          <Pressable onLongPress={onOpenSetup} delayLongPress={1500} style={styles.brand} accessibilityHint="Press and hold to change settings">
            <View style={styles.logo}>
              <Text style={styles.logoLetter}>H</Text>
            </View>
            <Text style={styles.brandText}>Helper</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Call ${familyName}`}
            onPress={() => settings?.familyPhone && callNumber(settings.familyPhone)}
            style={({ pressed }) => [styles.callPill, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="call" size={20} color={colors.white} />
            <Text style={styles.callText} numberOfLines={1}>Call {familyName}</Text>
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[styles.thread, !started && styles.threadHome]}
          onContentSizeChange={() => started && scrollRef.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
        >
          {!started ? (
            <FadeIn style={styles.home}>
              <View style={{ gap: 4 }}>
                <Text style={[styles.hello, fs(32)]} accessibilityRole="header">{greeting(seniorName)}</Text>
                <Text style={[styles.helloSub, fs(21)]}>Ask me anything about your phone.</Text>
              </View>

              <View style={styles.choices}>
                <HomeChoice icon="shield-checkmark-outline" tint={colors.warn} bg={colors.warnSoft} title="Is this a scam?" sub="Check a text, email or letter" onPress={onOpenScamCheck} />
                <HomeChoice icon="image-outline" tint={colors.accent} bg={colors.accentSoft} title="Help with my screen" sub="Show me a screenshot" onPress={addPicture} />
                <HomeChoice
                  icon="bookmark-outline"
                  tint={colors.ok}
                  bg={colors.okSoft}
                  title="My saved help"
                  sub={savedItems.length ? `${savedItems.length} saved` : 'Answers you keep'}
                  onPress={onOpenSaved}
                />
              </View>

              <View style={{ gap: 10 }}>
                <Text style={[styles.tryLabel, fs(17)]}>Or try asking</Text>
                {EXAMPLES.map((q) => (
                  <Pressable key={q} accessibilityRole="button" onPress={() => send(q)} style={({ pressed }) => [styles.example, pressed && { backgroundColor: colors.soft }]}>
                    <Text style={[styles.exampleText, fs(19)]}>“{q}”</Text>
                  </Pressable>
                ))}
              </View>
            </FadeIn>
          ) : (
            messages.map((m) => (
              <FadeIn key={m.id}>
                {m.role === 'user' ? (
                  <View style={styles.userGroup}>
                    {m.imageUri ? (
                      <Image source={{ uri: m.imageUri }} style={styles.sentPicture} resizeMode="cover" accessibilityLabel="Your screenshot" />
                    ) : null}
                    <Text style={[styles.bubble, styles.userBubble, fs(21)]}>{m.text}</Text>
                  </View>
                ) : m.answer ? (
                  <AnswerCard
                    answer={m.answer}
                    question={m.question ?? ''}
                    speak={m.spoken}
                    onExplainAgain={(n) => send(`I'm stuck on step ${n}. Can you explain it another way?`)}
                  />
                ) : (
                  <Text style={[styles.bubble, styles.helperBubble, fs(21)]}>{m.text}</Text>
                )}
              </FadeIn>
            ))
          )}
          {loading ? (
            <FadeIn>
              <View style={[styles.bubble, styles.helperBubble, styles.thinking]}>
                <ActivityIndicator color={colors.accent} />
                <Text style={[styles.thinkingText, fs(20)]}>Thinking…</Text>
              </View>
            </FadeIn>
          ) : null}
          {tip ? (
            <FadeIn>
              <Text style={[styles.bubble, styles.helperBubble, fs(20)]}>{tip}</Text>
            </FadeIn>
          ) : null}
        </ScrollView>

        {/* While chatting, the extras live in one small row instead of the header. */}
        {started ? (
          <View style={styles.chips}>
            <Chip icon="shield-checkmark-outline" label="Scam check" color={colors.warn} onPress={onOpenScamCheck} />
            <Chip icon="bookmark-outline" label="Saved" color={colors.ok} onPress={onOpenSaved} />
            <Chip icon="refresh" label="Start over" color={colors.accent} onPress={startOver} />
          </View>
        ) : null}

        {picture ? (
          <View style={styles.attachment}>
            <Image source={{ uri: picture.uri }} style={styles.attachmentThumb} resizeMode="cover" accessibilityLabel="The picture you added" />
            <Text style={[styles.attachmentText, fs(18)]}>Picture added. Ask about it, or tap the arrow.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Remove picture" onPress={() => setPicture(null)} style={styles.removeButton}>
              <Ionicons name="close" size={24} color={colors.ink} />
            </Pressable>
          </View>
        ) : null}

        {/* One tidy box: picture button, typing, and the microphone, all together. */}
        <View style={styles.composerWrap}>
          <View style={[styles.composer, voice.listening && styles.composerListening]}>
            {voice.listening ? (
              <View style={styles.listening} accessibilityLiveRegion="polite">
                <Text style={[styles.listeningLabel, fs(16)]}>Listening… say your question</Text>
                <Text style={[styles.heard, fs(20)]} numberOfLines={3}>{voice.heard || ' '}</Text>
              </View>
            ) : (
              <>
                <Pressable accessibilityRole="button" accessibilityLabel="Add a screenshot or photo" onPress={addPicture} style={styles.iconButton}>
                  <Ionicons name="image-outline" size={26} color={colors.accent} />
                </Pressable>
                <TextInput
                  ref={inputRef}
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={picture ? 'Ask about the picture…' : 'Type or tap the mic…'}
                  placeholderTextColor="#6B675F"
                  accessibilityLabel="Your question"
                  style={[styles.input, { fontSize: Math.round(20 * scale) }]}
                  multiline
                  returnKeyType="send"
                  submitBehavior="submit"
                  onSubmitEditing={() => send(draft)}
                />
              </>
            )}
            {!voice.listening && (draft.trim() || picture) ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Send question" onPress={() => send(draft)} style={styles.roundButton}>
                <Ionicons name="arrow-up" size={28} color={colors.white} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={voice.listening ? 'Stop listening' : 'Talk to Helper'}
                onPress={onMic}
                style={[styles.roundButton, voice.listening && { backgroundColor: colors.warn }]}
              >
                <Ionicons name={voice.listening ? 'stop' : 'mic'} size={28} color={colors.white} />
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function HomeChoice(props: { icon: keyof typeof Ionicons.glyphMap; tint: string; bg: string; title: string; sub: string; onPress: () => void }) {
  const scale = useTextScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${props.title}. ${props.sub}`}
      onPress={props.onPress}
      style={({ pressed }) => [styles.choice, pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 }]}
    >
      <View style={[styles.choiceIcon, { backgroundColor: props.bg }]}>
        <Ionicons name={props.icon} size={28} color={props.tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.choiceTitle, { fontSize: Math.round(21 * scale) }]}>{props.title}</Text>
        <Text style={[styles.choiceSub, { fontSize: Math.round(17 * scale) }]}>{props.sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color={colors.lineStrong} />
    </Pressable>
  );
}

function Chip({ icon, label, color, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.chip, pressed && { backgroundColor: colors.soft }]}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 6 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  logo: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  logoLetter: { fontFamily: fonts.bold, fontSize: 22, color: colors.white, marginTop: -1 },
  brandText: { fontFamily: fonts.bold, fontSize: 24, color: colors.ink },
  callPill: {
    flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingHorizontal: 18,
    borderRadius: 25, backgroundColor: colors.ok,
  },
  callText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 18, color: colors.white },
  thread: { padding: 20, gap: 16 },
  threadHome: { flexGrow: 1 },
  home: { gap: 26, paddingTop: 8 },
  hello: { fontFamily: fonts.bold, color: colors.ink },
  helloSub: { fontFamily: fonts.regular, color: colors.muted },
  choices: { gap: 12 },
  choice: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84, paddingVertical: 14, paddingHorizontal: 16,
    borderRadius: radius.lg, backgroundColor: colors.white, ...shadow,
  },
  choiceIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  choiceTitle: { fontFamily: fonts.bold, color: colors.ink },
  choiceSub: { fontFamily: fonts.regular, color: colors.muted, marginTop: 2 },
  tryLabel: { fontFamily: fonts.bold, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  example: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line },
  exampleText: { fontFamily: fonts.regular, color: colors.ink },
  userGroup: { alignSelf: 'flex-end', alignItems: 'flex-end', gap: 8, maxWidth: '88%' },
  sentPicture: { width: 170, height: 230, borderRadius: radius.md, backgroundColor: colors.soft },
  bubble: { maxWidth: '88%', paddingVertical: 14, paddingHorizontal: 18, borderRadius: radius.md, fontFamily: fonts.regular, overflow: 'hidden' },
  helperBubble: { alignSelf: 'flex-start', backgroundColor: colors.soft, color: colors.ink, borderBottomLeftRadius: 6 },
  userBubble: { backgroundColor: colors.accent, color: colors.white, borderBottomRightRadius: 6 },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thinkingText: { fontFamily: fonts.regular, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 12, paddingTop: 6 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, paddingHorizontal: 10,
    borderRadius: 22, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line,
  },
  chipText: { fontFamily: fonts.bold, fontSize: 16 },
  attachment: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 8, padding: 10,
    borderRadius: radius.md, backgroundColor: colors.white, ...shadow,
  },
  attachmentThumb: { width: 48, height: 64, borderRadius: 10, backgroundColor: colors.soft },
  attachmentText: { flex: 1, fontFamily: fonts.regular, color: colors.ink },
  removeButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  composerWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 },
  composer: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 6, minHeight: 68, padding: 6,
    borderRadius: 34, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.ink,
  },
  composerListening: { borderColor: colors.warn },
  iconButton: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  input: { flex: 1, minHeight: 52, maxHeight: 140, paddingVertical: 13, paddingHorizontal: 6, fontFamily: fonts.regular, color: colors.ink },
  roundButton: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  listening: { flex: 1, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 4, gap: 2, minHeight: 52 },
  listeningLabel: { fontFamily: fonts.bold, color: colors.warn },
  heard: { fontFamily: fonts.regular, color: colors.ink },
});
