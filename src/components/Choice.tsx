import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';

type Option<T extends string> = { value: T; label: string; hint?: string };

// A list of big tappable options where only one can be picked.
export function Choice<T extends string>({
  options, value, onChange, layout = 'stack',
}: { options: Option<T>[]; value: T | ''; onChange: (v: T) => void; layout?: 'stack' | 'wrap' }) {
  return (
    <View style={layout === 'wrap' ? styles.wrap : styles.stack} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.hint ? `${o.label}. ${o.hint}` : o.label}
            onPress={() => onChange(o.value)}
            style={[styles.option, layout === 'wrap' && styles.chip, selected && styles.selected]}
          >
            <Ionicons
              name={selected ? 'radio-button-on' : 'radio-button-off'}
              size={24}
              color={selected ? colors.accent : colors.muted}
            />
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.label, selected && { color: colors.accent }]}>{o.label}</Text>
              {o.hint ? <Text style={styles.hint}>{o.hint}</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 12, paddingHorizontal: 14,
    borderRadius: 16, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.white,
  },
  chip: { paddingVertical: 8, minHeight: 52 },
  selected: { borderColor: colors.accent, backgroundColor: '#EEF3FA' },
  label: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink },
  hint: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21, color: colors.muted },
});
