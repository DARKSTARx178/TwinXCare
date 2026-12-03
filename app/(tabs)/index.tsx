import { useAccessibility } from '@/contexts/AccessibilityContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { ThemeContext } from '@/contexts/ThemeContext';
import { auth, db } from '@/firebase/firebase';
import { getFontSizeValue } from '@/utils/fontSizes';
import { homeTranslations } from '@/utils/translations';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import React, { useContext, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

export default function HomeScreen() {
  const { scheme, fontSize } = useAccessibility();
  const { theme } = useContext(ThemeContext);
  const textSize = getFontSizeValue(fontSize);
  const router = useRouter();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const compactLayout = screenHeight < 800;
  const responsiveText = (base: number) => Math.max(base * (screenWidth / 400), base * 0.85);

  const [user, setUser] = useState<any>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const { lang } = useLanguage();
  const t = homeTranslations[lang];
  const welcomeText = userName ? `${t.welcome} ${userName}` : t.welcome;

  useEffect(() => {
    let mounted = true;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!mounted) return;
      if (!currentUser) {
        setUser(null);
        setUserName(null);
        return;
      }

      setUser(currentUser);

      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (!mounted) return;
        const data = userSnap.exists() ? userSnap.data() : null;
        setUserName(data?.username || currentUser.displayName || null);
      } catch (error) {
        console.error('Error fetching user profile:', error);
        if (mounted) setUserName(currentUser.displayName || null);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, alignItems: 'center', justifyContent: 'flex-start', paddingBottom: compactLayout ? 8 : 40, paddingHorizontal: 20 }}>
      <Image
        source={require('@/assets/images/logo_transparent.png')}
        style={{ height: compactLayout ? 90 : 120, marginTop: compactLayout ? 0 : 10, width: compactLayout ? 110 : 140 }}
        resizeMode='contain'
      />

      <View style={[styles.headerContainer, compactLayout && styles.compactHeaderContainer]}>
        <Text style={[styles.title, { fontSize: responsiveText(textSize + 14), color: theme.text }]}>{t.home}</Text>
        {/* <Text style={[styles.subtitle, { fontSize: responsiveText(textSize - 2), color: theme.textDim }]}>{welcomeText}</Text> */}
      </View>

      <View style={[styles.row, compactLayout && styles.compactRow]}>
        <TouchableOpacity onPress={() => router.push('/explore')} style={[styles.card, compactLayout && styles.compactCard, { backgroundColor: theme.surface, width: screenWidth / 2 - 40, borderWidth: 1, borderColor: theme.border }]}>
          <View style={[styles.iconContainer, compactLayout && styles.compactIconContainer, { backgroundColor: theme.primaryGlow }]}>
            <MaterialCommunityIcons name="hospital-box" size={32} color={theme.primary} />
          </View>
          <Text style={[styles.cardText, compactLayout && styles.compactCardText, { fontSize: responsiveText(textSize - 2), color: theme.text, fontWeight: '600' }]}>{t.bookEquipment}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push('/delivery')} style={[styles.card, compactLayout && styles.compactCard, { backgroundColor: theme.surface, width: screenWidth / 2 - 40, borderWidth: 1, borderColor: theme.border }]}>
          <View style={[styles.iconContainer, compactLayout && styles.compactIconContainer, { backgroundColor: theme.primaryGlow }]}>
            <MaterialCommunityIcons name="car" size={32} color={theme.primary} />
          </View>
          <Text style={[styles.cardText, compactLayout && styles.compactCardText, { fontSize: responsiveText(textSize - 2), color: theme.text, fontWeight: '600' }]}>{t.delivery}</Text>
        </TouchableOpacity>
      </View>

      {user ? (
        <View style={styles.row}>
          <TouchableOpacity onPress={() => router.push('/assistance')} style={[styles.card, { backgroundColor: theme.surface, width: screenWidth - 40, flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 25, borderWidth: 1, borderColor: theme.border }]}>
            <View style={[styles.iconContainer, { backgroundColor: theme.primaryGlow, marginRight: 20 }]}>
              <MaterialCommunityIcons name="hand-heart" size={32} color={theme.primary} />
            </View>
            <Text style={[styles.cardText, { fontSize: responsiveText(textSize), color: theme.text, fontWeight: '600', marginTop: 0 }]}>{t.assistance}</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color={theme.textDim} style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
        </View>
      ) : null}

      {!user ? (
        <View style={[styles.authSection, compactLayout && styles.compactAuthSection]}>
          <Text style={[styles.welcome, compactLayout && styles.compactWelcome, { fontSize: responsiveText(textSize + 4), color: theme.text }]}>{t.welcome}</Text>
          <View style={[styles.row, styles.authButtonsRow]}>
            <TouchableOpacity onPress={() => router.push('/register' as any)} style={[styles.outlineButton, styles.authButton, compactLayout && styles.compactAuthButton, { borderColor: theme.primary }]}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.outlineButtonText, { fontSize: responsiveText(textSize - 2), color: theme.primary }]}>{t.createAccount}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/login' as any)}
              style={[styles.button, styles.authButton, compactLayout && styles.compactAuthButton, { backgroundColor: theme.surface, borderWidth: 2, borderColor: theme.primary }]}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.buttonText, { fontSize: responsiveText(textSize - 2), color: theme.primary }]}>{t.login}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={[styles.row, compactLayout && styles.compactRow]}>
          <TouchableOpacity onPress={() => router.push('/feedback')} style={[styles.card, compactLayout && styles.compactCard, { backgroundColor: theme.surface, width: screenWidth - 40, flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 25, borderWidth: 1, borderColor: theme.border }]}>
            <View style={[styles.iconContainer, compactLayout && styles.compactIconContainer, { backgroundColor: theme.primaryGlow, marginRight: 20 }]}>
              <MaterialCommunityIcons name="message-text" size={32} color={theme.primary} />
            </View>
            <Text style={[styles.cardText, compactLayout && styles.compactCardText, { fontSize: responsiveText(textSize), color: theme.text, fontWeight: '600', marginTop: 0 }]}>{t.submitFeedback}</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color={theme.textDim} style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
        </View>
      )}

      {/* <View style={{ width: screenWidth - 40, marginTop: 30 }}> */}
        {/* <OrderHistoryWidget /> */}
      {/* </View> */}
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    alignItems: 'center',
    marginBottom: 25,
  },
  compactHeaderContainer: {
    marginBottom: 10,
  },
  title: {
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontWeight: '500',
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    marginVertical: 8,
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  compactRow: {
    marginVertical: 4,
  },
  authButtonsRow: {
    flexWrap: 'nowrap',
    marginVertical: 0,
    width: '100%',
  },
  card: {
    padding: 16,
    marginLeft: 8,
    marginRight: 8,
    borderRadius: 24,
    alignItems: 'center',
  },
  compactCard: {
    paddingVertical: 10,
  },
  iconContainer: {
    padding: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  compactIconContainer: {
    padding: 8,
    marginBottom: 4,
  },
  fullButton: {
    padding: 18,
    borderRadius: 16,
    marginVertical: 16,
    alignItems: 'center',
  },
  cardText: {
    marginTop: 8,
    textAlign: 'center',
  },
  compactCardText: {
    marginTop: 0,
  },
  authSection: {
    width: '100%',
    alignItems: 'center',
    marginTop: 20,
    backgroundColor: 'rgba(129, 173, 231, 0.05)',
    padding: 25,
    borderRadius: 30,
  },
  compactAuthSection: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  authButton: {
    flex: 1,
    minWidth: 0,
    margin: 4,
    paddingHorizontal: 6,
  },
  compactAuthButton: {
    paddingVertical: 10,
  },
  welcome: {
    fontWeight: '700',
    marginBottom: 15,
  },
  compactWelcome: {
    marginBottom: 8,
  },
  button: {
    padding: 16,
    borderRadius: 14,
    margin: 8,
    alignItems: 'center',
  },
  outlineButton: {
    padding: 14,
    borderRadius: 14,
    margin: 8,
    borderWidth: 2,
    alignItems: 'center',
  },
  buttonText: {
    fontWeight: '700',
    textAlign: 'center',
  },
  outlineButtonText: {
    fontWeight: '700',
    textAlign: 'center',
  },
});
