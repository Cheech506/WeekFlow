import { Pressable } from 'react-native';

import { createAppearanceStyles } from '@/components/createAppearanceStyles';
import { Text, View } from '@/components/Themed';
import { setAppearancePreference, useAppearancePreference } from '@/components/useColorScheme.web';
import { APPEARANCE_OPTIONS } from '@/lib/webAppearance';

export function AppearanceSettings() {
  const preference = useAppearancePreference();

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>Appearance</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Color theme" style={styles.options}>
        {APPEARANCE_OPTIONS.map(({ value, label }) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: preference === value }}
            onPress={() => setAppearancePreference(value)}
            style={[styles.option, preference === value && styles.selected]}
          >
            <Text style={[styles.label, preference === value && styles.selectedLabel]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = createAppearanceStyles({
  section: { gap: 12, backgroundColor: 'transparent' },
  title: { fontSize: 22, fontWeight: '800' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, backgroundColor: 'transparent' },
  option: {
    minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: '#cbd5e1',
    borderRadius: 10, backgroundColor: '#ffffff', paddingHorizontal: 12, paddingVertical: 8,
  },
  selected: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  label: { color: '#334155', fontWeight: '700' },
  selectedLabel: { color: '#ffffff' },
});
