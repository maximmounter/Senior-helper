import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Answer } from '../api';
import { useSettings, useTextScale } from '../settings';
import { colors, fonts } from '../theme';
import { BigButton } from './BigButton';
import { StepPicture } from './StepPicture';

// One step at a time, so nobody gets lost in a wall of text.
// `speak`: read this answer out loud even if auto-read is off (used when they asked by talking).
export function AnswerCard({ answer, onStuck, speak = false }: { answer: Answer; onStuck: (stepNumber: number) => void; speak?: boolean }) {
  const [index, setIndex] = useState(0);
  const autoRead = (useSettings().settings?.autoRead ?? false) || speak;
  const scale = useTextScale();
  const fs = (n: number) => ({ fontSize: Math.round(n * scale), lineHeight: Math.round(n * scale * 1.38) });

  const steps = answer.steps ?? [];
  const step = steps[index];
  const isLast = index === steps.length - 1;

  const readAloud = () => {
    Speech.stop();
    if (!step) return Speech.speak(answer.intro, { rate: 0.85 });
    const text = index === 0 && answer.intro ? `${answer.intro}. ${step.title}. ${step.detail}` : `${step.title}. ${step.detail}`;
    Speech.speak(text, { rate: 0.85 });
  };

  // Read each step out loud as it appears, if the family turned that on.
  useEffect(() => {
    if (autoRead) readAloud();
    return () => {
      Speech.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, autoRead]);

  if (!step) {
    return (
      <View style={styles.card}>
        <Text style={[styles.detail, fs(20)]}>{answer.intro}</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      {index === 0 && answer.intro ? <Text style={[styles.intro, fs(21)]}>{answer.intro}</Text> : null}
      {steps.length > 1 ? (
        <Text style={[styles.counter, fs(17)]}>
          Step {index + 1} of {steps.length}
        </Text>
      ) : null}
      <Text style={[styles.title, fs(26)]} accessibilityRole="header">
        {step.title}
      </Text>
      <Text style={[styles.detail, fs(20)]}>{step.detail}</Text>
      <StepPicture icon={step.icon} />
      <View style={styles.row}>
        <BigButton label="Read to me" icon="volume-high" variant="outline" onPress={readAloud} style={styles.half} />
        {isLast ? (
          <BigButton label="I'm stuck" variant="plain" onPress={() => onStuck(index + 1)} style={styles.half} />
        ) : (
          <BigButton label="Next step" onPress={() => setIndex(index + 1)} style={styles.half} />
        )}
      </View>
      {index > 0 ? (
        <View style={styles.row}>
          <BigButton label="Go back" icon="arrow-back" variant="plain" onPress={() => setIndex(index - 1)} style={styles.half} />
          {!isLast ? <BigButton label="I'm stuck" variant="plain" onPress={() => onStuck(index + 1)} style={styles.half} /> : <View style={styles.half} />}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    gap: 12,
    padding: 18,
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.line,
  },
  intro: { fontFamily: fonts.regular, color: colors.ink },
  counter: { fontFamily: fonts.bold, color: colors.muted },
  title: { fontFamily: fonts.bold, color: colors.ink },
  detail: { fontFamily: fonts.regular, color: colors.ink },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
});
