import { ReactNode, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BigButton } from '../components/BigButton';
import { Choice } from '../components/Choice';
import { config } from '../config';
import { cleanPhone, DEFAULTS, Settings, TechLevel, TextSize, useSettings } from '../settings';
import { colors, fonts, radius } from '../theme';

const RELATIONSHIPS = ['Daughter', 'Son', 'Grandchild', 'Niece / Nephew', 'Spouse', 'Friend', 'Caregiver'].map((r) => ({
  value: r,
  label: r,
}));

// Filled in once by the family member who sets up the phone.
// The privacy policy lives next to the server (server/public/privacy.html).
const PRIVACY_URL = Platform.OS === 'web' ? '/privacy.html' : `${config.apiUrl}/privacy.html`;

export function SetupScreen({ onDone, onErase }: { onDone: () => void; onErase: () => void }) {
  const [confirmErase, setConfirmErase] = useState(false);
  const { settings, save } = useSettings();
  const editing = !!settings;
  const start = settings ?? { seniorName: '', familyName: '', familyPhone: '', ...DEFAULTS };

  const [seniorName, setSeniorName] = useState(start.seniorName);
  const [familyName, setFamilyName] = useState(start.familyName);
  const [familyPhone, setFamilyPhone] = useState(start.familyPhone);
  const [relationship, setRelationship] = useState(start.relationship);
  const [techLevel, setTechLevel] = useState<TechLevel>(start.techLevel);
  const [textSize, setTextSize] = useState<TextSize>(start.textSize);
  const [autoRead, setAutoRead] = useState(start.autoRead);
  const [notes, setNotes] = useState(start.notes);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const phone = cleanPhone(familyPhone);
    if (!seniorName.trim() || !familyName.trim()) return setError('Please fill in both names at the top.');
    if (phone.replace('+', '').length < 7) return setError('Please enter a full phone number at the top.');
    const next: Settings = {
      seniorName: seniorName.trim(),
      familyName: familyName.trim(),
      familyPhone: phone,
      relationship,
      techLevel,
      textSize,
      autoRead,
      notes: notes.trim().slice(0, 400),
    };
    await save(next);
    onDone();
  };

  const scale = textSize === 'xl' ? 1.2 : 1;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 8 }}>
            <Text style={styles.kicker}>{editing ? 'Settings' : 'Welcome to Helper'}</Text>
            <Text style={styles.title} accessibilityRole="header">
              {editing ? 'Change the details' : "Let's set this up for your loved one"}
            </Text>
            <Text style={styles.lead}>
              This takes about two minutes. Your answers help Helper talk to them the right way.
            </Text>
          </View>

          <Section title="About them">
            <Field
              label="Their first name"
              hint="What Helper calls them, like “Margaret” or “Grandpa Joe”."
              value={seniorName}
              onChangeText={setSeniorName}
              placeholder="Margaret"
              autoCapitalize="words"
            />
            <Question label="How comfortable are they with phones?">
              <Choice
                value={techLevel}
                onChange={setTechLevel}
                options={[
                  { value: 'new', label: 'Brand new', hint: 'Needs every button explained.' },
                  { value: 'basics', label: 'Knows the basics', hint: 'Can call, text and open apps.' },
                  { value: 'comfortable', label: 'Fairly comfortable', hint: 'Just needs help with new things.' },
                ]}
              />
            </Question>
          </Section>

          <Section title="About you">
            <Field
              label="Your name"
              hint="Shown on the Call button, like “Sarah” or “Mom”."
              value={familyName}
              onChangeText={setFamilyName}
              placeholder="Sarah"
              autoCapitalize="words"
              textContentType="givenName"
            />
            <Question label="You are their…" hint="Optional. Helps Helper say “call your daughter Sarah”.">
              <Choice layout="wrap" value={relationship} onChange={setRelationship} options={RELATIONSHIPS} />
            </Question>
            <Field
              label="Your phone number"
              hint="Helper calls or texts this number when they tap Call, or after a scam check."
              value={familyPhone}
              onChangeText={setFamilyPhone}
              placeholder="(416) 555-0123"
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
            />
          </Section>

          <Section title="Reading and listening">
            <Question label="Text size">
              <Choice
                value={textSize}
                onChange={setTextSize}
                options={[
                  { value: 'large', label: 'Large' },
                  { value: 'xl', label: 'Extra large', hint: 'Best for weaker eyesight.' },
                ]}
              />
              <View style={styles.preview}>
                <Text style={[styles.previewText, { fontSize: Math.round(21 * scale), lineHeight: Math.round(29 * scale) }]}>
                  This is how answers will look.
                </Text>
              </View>
            </Question>
            <Question label="Read answers out loud automatically?">
              <Choice
                value={autoRead ? 'yes' : 'no'}
                onChange={(v) => setAutoRead(v === 'yes')}
                options={[
                  { value: 'yes', label: 'Yes, read every answer', hint: 'Good if reading is tiring.' },
                  { value: 'no', label: 'No, only when they tap “Read to me”' },
                ]}
              />
            </Question>
          </Section>

          <Section title="Anything else?">
            <Field
              label="Notes for Helper"
              hint="Optional. Like “hard of hearing”, “uses WhatsApp to talk to the grandkids”, or “has an older iPhone”."
              value={notes}
              onChangeText={setNotes}
              placeholder="Type any notes here"
              multiline
              maxLength={400}
              style={[styles.input, styles.notes]}
            />
          </Section>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <BigButton label={editing ? 'Save changes' : 'Start using Helper'} onPress={submit} />
          {editing ? <BigButton label="Cancel" variant="plain" onPress={onDone} /> : null}

          <Text style={styles.footnote}>
            To change these later, press and hold the word “Helper” at the top of the screen.
          </Text>

          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)} style={styles.link}>
            <Text style={styles.linkText}>How Helper uses your information</Text>
          </Pressable>

          {editing ? (
            <View style={styles.erase}>
              {confirmErase ? (
                <>
                  <Text style={styles.eraseText}>
                    This removes the names, phone number and saved help from this phone. It can't be undone.
                  </Text>
                  <BigButton label="Yes, erase everything" variant="filled" color={colors.warn} compact onPress={onErase} />
                  <BigButton label="Keep everything" variant="plain" compact onPress={() => setConfirmErase(false)} />
                </>
              ) : (
                <BigButton label="Erase Helper from this phone" icon="trash-outline" variant="ghost" color={colors.warn} compact onPress={() => setConfirmErase(true)} />
              )}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

function Question({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  );
}

function Field({ label, hint, style, ...input }: { label: string; hint: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#8A857C" style={style ?? styles.input} {...input} />
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ground },
  body: { flexGrow: 1, padding: 24, gap: 22 },
  kicker: { fontFamily: fonts.bold, fontSize: 16, color: colors.accent, textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, color: colors.ink },
  lead: { fontFamily: fonts.regular, fontSize: 19, lineHeight: 27, color: colors.muted },
  section: { gap: 18, padding: 18, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 22, color: colors.ink },
  label: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink },
  input: {
    minHeight: 60, paddingHorizontal: 16, borderRadius: 16, borderWidth: 2, borderColor: colors.ink,
    backgroundColor: colors.white, fontFamily: fonts.regular, fontSize: 20, color: colors.ink,
  },
  notes: { minHeight: 110, paddingTop: 14, textAlignVertical: 'top' },
  hint: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.muted },
  preview: { padding: 14, borderRadius: 14, backgroundColor: colors.soft },
  previewText: { fontFamily: fonts.regular, color: colors.ink },
  error: { fontFamily: fonts.bold, fontSize: 18, color: colors.warn },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: fonts.bold, fontSize: 17, color: colors.accent, textDecorationLine: 'underline' },
  erase: { gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.warnSoft },
  eraseText: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 24, color: colors.ink },
  footnote: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.muted, textAlign: 'center' },
});
