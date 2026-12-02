import { useAccessibility } from '@/contexts/AccessibilityContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { ThemeContext } from '@/contexts/ThemeContext';
import { Link, Stack } from 'expo-router';
import React, { useContext } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getFontSizeValue } from '@/utils/fontSizes';
import { homeTranslations } from '@/utils/translations';

export default function NotFoundScreen() {
  const { theme } = useContext(ThemeContext);
  const { lang } = useLanguage();
  const { fontSize } = useAccessibility();
  const textSize = getFontSizeValue(fontSize);
  const t = homeTranslations[lang];
  return (
    <>
      <Stack.Screen options={{ title: t.oops }} />
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <Text style={{ color: theme.text, fontSize: textSize - 2, textAlign: 'center' }}>{t.screenNotFound}</Text>
        <Link href="/(tabs)" style={styles.link}>
          <Text style={{ color: theme.primary, fontSize: textSize - 2, textAlign: 'center' }}>{t.goToHome}</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  link: {
    marginTop: 15,
    paddingVertical: 15,
  },
});
