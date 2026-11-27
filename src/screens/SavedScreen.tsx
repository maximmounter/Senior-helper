import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnswerCard } from '../components/AnswerCard';
import { FadeIn } from '../components/FadeIn';
import { useSaved } from '../saved';
import { useTextScale } from '../settings';
import { colors, fonts, radius, shadow } from '../theme';

// Answers they chose to keep. Tap one to open its steps again.
export function SavedScreen({ onDone }: { onDone: () => void }) {
  const { items, remove } = useSaved();
  const [openId, setOpenId] = useState<string | null>(null);
  const scale = useTextScale();
  const fs = (n: number) => ({ fontSize: Math.round(n * scale), lineHeight: Math.round(n * scale * 1.35) });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.body}>
        <Pressable accessibilityRole="button" onPress={onDone} style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={colors.accent} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={[styles.title, fs(32)]} accessibilityRole="header">My saved help</Text>

        {items.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="bookmark-outline" size={32} color={colors.ok} />
            </View>
            <Text style={[styles.emptyText, fs(20)]}>
              Nothing saved yet. When an answer helps, tap “Save” on it and it will be here next time.
            </Text>
          </View>
        ) : (
          items.map((item) => {
            const open = openId === item.id;
            return (
              <FadeIn key={item.id} style={{ gap: 10 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  onPress={() => setOpenId(open ? null : item.id)}
                  style={({ pressed }) => [styles.item, pressed && { opacity: 0.9 }]}
                >
                  <Text style={[styles.itemText, fs(20)]}>{item.question}</Text>
                  <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={24} color={colors.muted} />
                </Pressable>
                {open ? (
                  <>
                    <AnswerCard answer={item.answer} question={item.question} />
                    <Pressable accessibilityRole="button" onPress={() => { remove(item.id); setOpenId(null); }} style={styles.remove}>
                      <Ionicons name="trash-outline" size={20} color={colors.warn} />
                      <Text style={styles.removeText}>Remove from saved</Text>
                    </Pressable>
                  </>
                ) : null}
              </FadeIn>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  body: { flexGrow: 1, padding: 20, gap: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, alignSelf: 'flex-start' },
  backText: { fontFamily: fonts.bold, fontSize: 20, color: colors.accent },
  title: { fontFamily: fonts.bold, color: colors.ink, marginBottom: 6 },
  empty: { alignItems: 'center', gap: 14, padding: 24, borderRadius: radius.lg, backgroundColor: colors.white, ...shadow },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.okSoft, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: fonts.regular, color: colors.muted, textAlign: 'center' },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 14, paddingHorizontal: 18,
    borderRadius: radius.lg, backgroundColor: colors.white, ...shadow,
  },
  itemText: { flex: 1, fontFamily: fonts.bold, color: colors.ink },
  remove: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 },
  removeText: { fontFamily: fonts.bold, fontSize: 17, color: colors.warn },
});
