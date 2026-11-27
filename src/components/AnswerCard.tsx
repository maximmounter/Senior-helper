import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Answer } from '../api';
import { callNumber, textNumber } from '../family';
import { useSaved } from '../saved';
import { useSettings, useTextScale } from '../settings';
import { colors, fonts, radius, shadow } from '../theme';
import { BigButton } from './BigButton';
import { StepPicture } from './StepPicture';

type Props = {
  answer: Answer;
  question: string;
  onExplainAgain?: (stepNumber: number) => void; // not available on the Saved screen
  speak?: boolean; // read out loud even if auto-read is off (they asked by talking)
};

// One step at a time, so nobody gets lost in a wall of text.
export function AnswerCard({ answer, question, onExplainAgain, speak = false }: Props) {
  const { settings } = useSettings();
  const { isSaved, toggle } = useSaved();
  const scale = useTextScale();
  const fs = (n: number) => ({ fontSize: Math.round(n * scale), lineHeight: Math.round(n * scale * 1.38) });

  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [stuckOpen, setStuckOpen] = useState(false);

  const autoRead = (settings?.autoRead ?? false) || speak;
  const steps = answer.steps ?? [];
  const step = steps[index];
  const isLast = index >= steps.length - 1;
  const saved = isSaved(question, answer);
  const familyName = settings?.familyName ?? 'family';

  const readAloud = () => {
    Speech.stop();
    const parts = index === 0 ? [answer.intro] : [];
    if (step) parts.push(step.title, step.detail);
    Speech.speak(parts.filter(Boolean).join('. '), { rate: 0.85 });
  };

  // Read each step out loud as it appears, if turned on.
  useEffect(() => {
    if (autoRead && !done) readAloud();
    return () => {
      Speech.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, autoRead]);

  const go = (i: number) => {
    setStuckOpen(false);
    setIndex(i);
  };

  const textFamily = () => {
    if (!settings?.familyPhone) return;
    const where = step ? ` I got stuck on step ${index + 1}: "${step.title}".` : '';
    textNumber(
      settings.familyPhone,
      `Hi ${familyName}, it's ${settings.seniorName}. I need a hand with: "${question}".${where} Can you call me when you have a minute?`,
    );
  };

  if (done) {
    return (
      <View style={[styles.card, styles.doneCard]}>
        <View style={styles.doneRow}>
          <View style={styles.doneIcon}>
            <Ionicons name="checkmark" size={26} color={colors.white} />
          </View>
          <Text style={[styles.doneText, fs(21)]}>Well done!</Text>
        </View>
        <View style={styles.quietRow}>
          <QuietButton icon="refresh" label="See steps again" onPress={() => { setDone(false); go(0); }} />
          <QuietButton icon={saved ? 'bookmark' : 'bookmark-outline'} label={saved ? 'Saved' : 'Save'} onPress={() => toggle(question, answer)} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {answer.urgent ? (
        <View style={styles.urgent} accessibilityRole="alert">
          <View style={styles.urgentHead}>
            <Ionicons name="alert-circle" size={30} color={colors.white} />
            <Text style={[styles.urgentTitle, fs(22)]}>If this is an emergency, call 911 now.</Text>
          </View>
          <BigButton label="Call 911" icon="call" color={colors.white} variant="outline" onPress={() => callNumber('911')} style={styles.urgentButton} />
          {settings?.familyPhone ? (
            <BigButton label={`Call ${familyName}`} icon="call-outline" variant="ghost" color={colors.white} onPress={() => callNumber(settings.familyPhone)} compact />
          ) : null}
        </View>
      ) : null}

      <View style={styles.card}>
        {index === 0 && answer.intro ? <Text style={[styles.intro, fs(21)]}>{answer.intro}</Text> : null}

        {step ? (
          <>
            <View style={styles.stepHead}>
              {steps.length > 1 ? (
                <View style={styles.progress} accessibilityLabel={`Step ${index + 1} of ${steps.length}`}>
                  <Text style={[styles.counter, fs(16)]}>Step {index + 1} of {steps.length}</Text>
                  <View style={styles.dots}>
                    {steps.map((_, i) => (
                      <View key={i} style={[styles.dot, i <= index && styles.dotOn]} />
                    ))}
                  </View>
                </View>
              ) : (
                <View />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={saved ? 'Saved. Tap to remove from saved help' : 'Save this answer'}
                onPress={() => toggle(question, answer)}
                style={styles.saveChip}
              >
                <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={colors.accent} />
                <Text style={styles.saveText}>{saved ? 'Saved' : 'Save'}</Text>
              </Pressable>
            </View>
            <Text style={[styles.title, fs(26)]} accessibilityRole="header">{step.title}</Text>
            <Text style={[styles.detail, fs(20)]}>{step.detail}</Text>
            <StepPicture icon={step.icon} />
          </>
        ) : null}

        {step ? (
          isLast ? (
            <BigButton label="That worked" icon="checkmark" onPress={() => { Speech.stop(); setDone(true); }} />
          ) : (
            <BigButton label="Next step" icon="arrow-forward" onPress={() => go(index + 1)} />
          )
        ) : null}

        <View style={styles.quietRow}>
          {index > 0 ? <QuietButton icon="arrow-back" label="Back" onPress={() => go(index - 1)} /> : null}
          <QuietButton icon="volume-high-outline" label="Read to me" onPress={readAloud} />
          <QuietButton icon="help-circle-outline" label="I'm stuck" onPress={() => setStuckOpen(!stuckOpen)} />
        </View>

        {stuckOpen ? (
          <View style={styles.stuck}>
            <Text style={[styles.stuckTitle, fs(19)]}>No problem. What would help?</Text>
            {onExplainAgain ? (
              <BigButton label="Explain it another way" variant="plain" compact onPress={() => { setStuckOpen(false); onExplainAgain(index + 1); }} />
            ) : null}
            {settings?.familyPhone ? (
              <BigButton label={`Text ${familyName} for help`} icon="chatbubble-outline" variant="outline" color={colors.ok} compact onPress={textFamily} />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function QuietButton({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.quiet, pressed && { backgroundColor: colors.soft }]}>
      <Ionicons name={icon} size={22} color={colors.accent} />
      <Text style={styles.quietText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', gap: 12 },
  card: { gap: 14, padding: 20, borderRadius: radius.lg, backgroundColor: colors.white, ...shadow },
  intro: { fontFamily: fonts.regular, color: colors.ink },
  stepHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  progress: { gap: 6 },
  counter: { fontFamily: fonts.bold, color: colors.muted },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 22, height: 6, borderRadius: 3, backgroundColor: colors.soft },
  dotOn: { backgroundColor: colors.accent },
  saveChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14,
    borderRadius: 22, backgroundColor: colors.accentSoft,
  },
  saveText: { fontFamily: fonts.bold, fontSize: 17, color: colors.accent },
  title: { fontFamily: fonts.bold, color: colors.ink },
  detail: { fontFamily: fonts.regular, color: colors.ink },
  quietRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  quiet: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 12, borderRadius: 24 },
  quietText: { fontFamily: fonts.bold, fontSize: 17, color: colors.accent },
  stuck: { gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.softer },
  stuckTitle: { fontFamily: fonts.bold, color: colors.ink },
  doneCard: { gap: 8 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  doneIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.ok, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontFamily: fonts.bold, color: colors.ink },
  urgent: { gap: 10, padding: 18, borderRadius: radius.lg, backgroundColor: colors.warn },
  urgentHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  urgentTitle: { flex: 1, fontFamily: fonts.bold, color: colors.white },
  urgentButton: { backgroundColor: 'rgba(255,255,255,0.12)' },
});
