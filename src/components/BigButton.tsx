import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, fonts, size } from '../theme';

type Props = {
  label: string;
  onPress: () => void;
  // filled: main action. outline: second choice. plain: white with a border. ghost: quiet, no border.
  variant?: 'filled' | 'outline' | 'plain' | 'ghost';
  icon?: keyof typeof Ionicons.glyphMap;
  color?: string;
  style?: ViewStyle;
  disabled?: boolean;
  compact?: boolean;
};

export function BigButton({ label, onPress, variant = 'filled', icon, color = colors.accent, style, disabled, compact }: Props) {
  const filled = variant === 'filled';
  const textColor = filled ? colors.white : variant === 'plain' ? colors.ink : color;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        filled && { backgroundColor: color, borderColor: color },
        variant === 'outline' && { borderColor: color, backgroundColor: colors.white },
        variant === 'plain' && { borderColor: colors.lineStrong, backgroundColor: colors.white },
        variant === 'ghost' && { borderColor: 'transparent', backgroundColor: 'transparent' },
        pressed && { opacity: 0.7, transform: [{ scale: 0.98 }] },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={compact ? 22 : 24} color={textColor} /> : null}
      <Text style={[styles.text, compact && styles.compactText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 60,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  compact: { minHeight: 50, paddingHorizontal: 12, gap: 8 },
  text: { fontFamily: fonts.bold, fontSize: size.body },
  compactText: { fontSize: 18 },
});
