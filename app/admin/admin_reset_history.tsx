import { ThemeContext } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { auth, db } from '@/firebase/firebase';
import { getFontSizeValue } from '@/utils/fontSizes';
import { homeTranslations } from '@/utils/translations';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import React, { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function AdminResetHistory() {
  const router = useRouter();
  const { theme } = useContext(ThemeContext);
  const { lang } = useLanguage();
  const t = homeTranslations[lang];
  const textSize = getFontSizeValue('medium');

  const [authorized, setAuthorized] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '') || '';

  useEffect(() => {
    let active = true;

    const checkAdminAccess = async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          if (active) setAuthorized(false);
          return;
        }

        const userSnapshot = await getDoc(doc(db, 'users', user.uid));
        if (active) {
          setAuthorized(userSnapshot.exists() && userSnapshot.data().role === 'admin');
        }
      } catch (error) {
        console.error('Failed to check history-reset admin access:', error);
        Alert.alert(t.error, error instanceof Error ? error.message : t.resetHistoryFailed);
      } finally {
        if (active) setCheckingAccess(false);
      }
    };

    checkAdminAccess();
    return () => {
      active = false;
    };
  }, [t.error, t.resetHistoryFailed]);

  const openPasswordPrompt = () => {
    if (!auth.currentUser?.email) {
      Alert.alert(t.error, t.emailPasswordRequired);
      return;
    }
    if (!apiBaseUrl) {
      Alert.alert(t.error, t.serverNotConfigured);
      return;
    }
    setPassword('');
    setPasswordModalVisible(true);
  };

  const closePasswordPrompt = () => {
    if (resetting) return;
    setPassword('');
    setPasswordModalVisible(false);
  };

  const resetHistory = async () => {
    const user = auth.currentUser;
    if (!user?.email) {
      Alert.alert(t.error, t.emailPasswordRequired);
      return;
    }
    if (!password) {
      Alert.alert(t.error, t.passwordRequired);
      return;
    }

    setResetting(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, password);
      await reauthenticateWithCredential(user, credential);

      const token = await user.getIdToken(true);
      const response = await fetch(`${apiBaseUrl}/api/admin-reset-history`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const responseText = await response.text();
      let result: {
        success?: boolean;
        userProfilesUpdated?: number;
        error?: string;
      };
      try {
        result = JSON.parse(responseText);
      } catch {
        console.error('History reset endpoint returned a non-JSON response:', {
          status: response.status,
          contentType: response.headers.get('content-type'),
        });
        throw new Error(
          response.status === 404
            ? t.resetHistoryEndpointNotFound
            : t.resetHistoryInvalidResponse.replace('{status}', String(response.status)),
        );
      }

      if (!response.ok) {
        throw new Error(result.error || t.resetHistoryFailed);
      }
      if (result.success !== true || typeof result.userProfilesUpdated !== 'number') {
        throw new Error(t.resetHistoryFailed);
      }

      setPassword('');
      setPasswordModalVisible(false);
      Alert.alert(
        t.success,
        t.resetHistorySuccess.replace('{count}', String(result.userProfilesUpdated)),
      );
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : '';
      const message = code === 'auth/invalid-credential' || code === 'auth/wrong-password'
        ? t.invalidAdminPassword
        : error instanceof Error && error.message === 'Recent password verification required'
          ? t.recentPasswordRequired
        : error instanceof Error
          ? error.message
          : t.resetHistoryFailed;
      Alert.alert(t.error, message);
    } finally {
      setResetting(false);
    }
  };

  if (checkingAccess) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!authorized) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background, padding: 24 }]}>
        <Text style={{ color: theme.text, textAlign: 'center', fontSize: textSize }}>
          {t.onlyAvailableAdmin}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
    >
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={28} color={theme.text} />
      </TouchableOpacity>

      <View style={styles.header}>
        <View style={[styles.iconCircle, { backgroundColor: 'rgba(239, 68, 68, 0.12)' }]}>
          <Ionicons name="refresh-circle-outline" size={34} color="#ef4444" />
        </View>
        <Text style={[styles.title, { color: theme.text, fontSize: textSize + 8 }]}>
          {t.resetOrderHistoryTitle}
        </Text>
        <Text style={[styles.description, { color: theme.textDim, fontSize: textSize - 2 }]}>
          {t.resetOrderHistoryDescription}
        </Text>
      </View>

      <View style={[styles.warningCard, { backgroundColor: theme.surface, borderColor: '#ef4444' }]}>
        <Ionicons name="warning-outline" size={22} color="#ef4444" />
        <Text style={[styles.warningText, { color: theme.text, fontSize: textSize - 2 }]}>
          {t.resetOrderHistoryWarning}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.resetButton}
        onPress={openPasswordPrompt}
        activeOpacity={0.8}
      >
        <Ionicons name="trash-outline" size={20} color="#ffffff" />
        <Text style={[styles.resetButtonText, { fontSize: textSize - 1 }]}>
          {t.resetOrderHistoryButton}
        </Text>
      </TouchableOpacity>

      <Modal
        visible={passwordModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closePasswordPrompt}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text, fontSize: textSize + 2 }]}>
              {t.enterAdminPassword}
            </Text>
            <TextInput
              style={[styles.passwordInput, { color: theme.text, borderColor: theme.border }]}
              placeholder={t.enterAdminPassword}
              placeholderTextColor={theme.textDim}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoFocus
              autoComplete="current-password"
              textContentType="password"
              editable={!resetting}
              accessibilityLabel={t.enterAdminPassword}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelButton, { borderColor: theme.border }]}
                onPress={closePasswordPrompt}
                disabled={resetting}
              >
                <Text style={{ color: theme.text }}>{t.cancelAction}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmButton}
                onPress={resetHistory}
                disabled={resetting}
              >
                {resetting ? (
                  <View style={styles.resettingLabel}>
                    <ActivityIndicator color="#ffffff" />
                    <Text style={styles.confirmButtonText}>{t.resettingHistory}</Text>
                  </View>
                ) : (
                  <Text style={styles.confirmButtonText}>{t.resetOrderHistoryButton}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 60,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    top: 50,
    left: 16,
    zIndex: 2,
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  header: {
    alignItems: 'center',
    marginTop: 72,
    marginBottom: 28,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  description: {
    textAlign: 'center',
    lineHeight: 22,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  warningText: {
    flex: 1,
    lineHeight: 21,
  },
  resetButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: '#dc2626',
  },
  resetButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontWeight: '800',
    marginBottom: 16,
  },
  passwordInput: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancelButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  confirmButton: {
    minHeight: 44,
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#dc2626',
  },
  confirmButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    textAlign: 'center',
  },
  resettingLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
