import { useAccessibility } from '@/contexts/AccessibilityContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { ThemeContext } from '@/contexts/ThemeContext';
import { getFontSizeValue } from '@/utils/fontSizes';
import { homeTranslations } from '@/utils/translations';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { EmailAuthProvider, getAuth, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import React, { useContext, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function ChangePassword() {
  const router = useRouter();
  const { fontSize } = useAccessibility();
  const { lang } = useLanguage();
  const { theme } = useContext(ThemeContext);
  const textSize = getFontSizeValue(fontSize);
  const t = homeTranslations[lang];

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [loading, setLoading] = useState(false);

  const auth = getAuth();
  const user = auth.currentUser;

  const handleChangePassword = async () => {
    if (!user) {
      Alert.alert(t.error, t.noUserLoggedIn);
      return;
    }
    if (!currentPw || !newPw || !confirmPw) {
      Alert.alert(t.error, t.fillAllFields);
      return;
    }
    if (newPw !== confirmPw) {
      Alert.alert(t.error, t.passwordsDoNotMatch);
      return;
    }

    setLoading(true);

    try {
      const credential = EmailAuthProvider.credential(user.email!, currentPw);
      await reauthenticateWithCredential(user, credential);

      await updatePassword(user, newPw);
      Alert.alert(t.success, t.passwordChanged);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      router.back();
    } catch (err: any) {
      console.error('Password change error:', err);
      if (err.code === 'auth/wrong-password') {
        Alert.alert(t.error, t.currentPasswordIncorrect);
      } else {
        Alert.alert(t.error, t.passwordChangeFailed);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
        <View style={styles.logoCircle}>
          <Ionicons name="key-outline" size={32} color={theme.primary} />
        </View>

        <Text style={[styles.title, { color: theme.text, fontSize: textSize + 10 }]}>{t.changePasswordTitle}</Text>
        <Text style={[styles.subtitle, { color: theme.textDim, fontSize: textSize - 2 }]}>
          {t.updateYourPassword}
        </Text>

        <View style={styles.inputWrapper}>
          <Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 6 }]}>{t.currentPassword}</Text>
          <View style={[styles.inputContainer, { borderColor: theme.border }]}>
            <Ionicons name="lock-closed-outline" size={20} color={theme.textDim} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: theme.text, fontSize: textSize - 2 }]}
              placeholder="••••••••"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={currentPw}
              onChangeText={setCurrentPw}
              autoCapitalize="none"
            />
          </View>
        </View>

        <View style={styles.inputWrapper}>
          <Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 6 }]}>{t.newPassword}</Text>
          <View style={[styles.inputContainer, { borderColor: theme.border }]}>
            <Ionicons name="shield-outline" size={20} color={theme.textDim} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: theme.text, fontSize: textSize - 2 }]}
              placeholder="••••••••"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={newPw}
              onChangeText={setNewPw}
              autoCapitalize="none"
            />
          </View>
        </View>

        <View style={styles.inputWrapper}>
          <Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 6 }]}>{t.confirmNewPassword}</Text>
          <View style={[styles.inputContainer, { borderColor: theme.border }]}>
            <Ionicons name="checkmark-done-circle-outline" size={20} color={theme.textDim} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: theme.text, fontSize: textSize - 2 }]}
              placeholder="••••••••"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={confirmPw}
              onChangeText={setConfirmPw}
              autoCapitalize="none"
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.button, { borderColor: theme.primary, borderWidth: 2, backgroundColor: theme.surface }]}
          onPress={handleChangePassword}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color={theme.primary} />
          ) : (
            <>
              <Text style={[styles.buttonText, { color: theme.primary, fontSize: textSize - 2 }]}>{t.updatePassword}</Text>
              <Ionicons name="arrow-forward" size={18} color={theme.primary} style={{ marginLeft: 8 }} />
            </>
          )}
        </TouchableOpacity>
      </View>
      </ScrollView>
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={28} color={theme.text} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 80,
    paddingHorizontal: 20,
    paddingBottom: 24,
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    zIndex: 10,
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  card: {
    padding: 30,
    borderRadius: 32,
    width: '100%',
    alignItems: 'center',
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(129, 173, 231, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontWeight: "800",
    marginBottom: 8,
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: 25,
    fontWeight: '500',
  },
  inputWrapper: {
    width: '100%',
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    backgroundColor: '#F1F5F9',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    fontWeight: '500',
  },
  button: {
    flexDirection: 'row',
    width: "100%",
    paddingVertical: 18,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: 'center',
    marginTop: 16,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },
});
