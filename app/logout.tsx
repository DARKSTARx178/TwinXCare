import { useAccessibility } from '@/contexts/AccessibilityContext';
import { ThemeContext } from '@/contexts/ThemeContext';
import { getFontSizeValue } from '@/utils/fontSizes';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import React, { useContext } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { auth } from '../firebase/firebase';
import { clearSessionStamp } from '@/utils/sessionSecurity';
import { useLanguage } from '@/contexts/LanguageContext';
import { homeTranslations } from '@/utils/translations';

const Logout: React.FC = () => {
  const router = useRouter();
  const { theme } = useContext(ThemeContext);
  const { fontSize } = useAccessibility();
  const { lang } = useLanguage();
  const textSize = getFontSizeValue(fontSize);
  const t = homeTranslations[lang];

  const handleLogout = async () => {
    try {
      await clearSessionStamp();
      await signOut(auth);
      Alert.alert(t.signedOut, t.signedOutSuccessfully);
      router.replace('/login');
    } catch (error) {
      console.error('Error signing out:', error);
      Alert.alert(t.error, t.logoutFailed);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.header}>
        <View style={[styles.iconCircle, { backgroundColor: '#fef2f2' }]}>
          <Ionicons name="log-out-outline" size={32} color="#ef4444" />
        </View>
        <Text style={[styles.title, { color: theme.text, fontSize: textSize + 2 }]}>{t.securitySignOut}</Text>
        <Text style={[styles.subtitle, { color: theme.textDim, fontSize: textSize - 2 }]}>
          {t.confirmEndSession}
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
        <Ionicons name="shield-checkmark-outline" size={48} color={theme.primary} style={{ marginBottom: 20 }} />
        <Text style={[styles.cardTitle, { color: theme.text, fontSize: textSize - 2 }]}>{t.safeAndSecure}</Text>
        <Text style={[styles.cardSubtitle, { color: theme.textDim, fontSize: textSize - 4 }]}>
          {t.logoutExplanation}
        </Text>

        <TouchableOpacity
          style={[styles.logoutBtn, { borderColor: '#ef4444', borderWidth: 2, backgroundColor: theme.surface }]}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Text style={[styles.logoutBtnText, { color: '#ef4444', fontSize: textSize - 2 }]}>{t.confirmLogout}</Text>
          <Ionicons name="log-out" size={20} color="#ef4444" style={{ marginLeft: 8 }} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => router.back()}
          activeOpacity={0.6}
        >
          <Text style={[styles.cancelBtnText, { color: theme.textDim, fontSize: textSize - 4 }]}>{t.stayLoggedIn}</Text>
        </TouchableOpacity>
      </View>
      </ScrollView>
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={28} color={theme.text} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 80,
    paddingBottom: 24,
  },
  backButton: {
    position: "absolute",
    top: 50,
    left: 20,
    zIndex: 10,
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  header: {
    marginBottom: 40,
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: '900', textAlign: 'center' },
  subtitle: { fontSize: 14, fontWeight: '500', marginTop: 4, textAlign: 'center', maxWidth: '80%' },
  card: {
    padding: 32,
    borderRadius: 32,
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  cardSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 32,
  },
  logoutBtn: {
    flexDirection: 'row',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
  cancelBtn: {
    marginTop: 16,
    paddingVertical: 12,
  },
  cancelBtnText: {
    fontWeight: '700',
    fontSize: 14,
  },
});

export default Logout;
