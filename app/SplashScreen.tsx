import { useAccessibility } from '@/contexts/AccessibilityContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { ThemeContext } from '@/contexts/ThemeContext';
import { getFontSizeValue } from '@/utils/fontSizes';
import { homeTranslations } from '@/utils/translations';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const LOADING_PHRASES = [
  { text: 'Mining diamonds', chance: 25 },
  { text: 'Brewing coffee', chance: 25 },
  { text: 'Cleaning equipment', chance: 25 },
  { text: 'Starting the van', chance: 25 },
  { text: 'Printing labels', chance: 25 },
  { text: 'Feeding the dog', chance: 25 },
  { text: 'Applying discounts', chance: 25},
  { text: 'Sorting packages', chance: 25 },
  { text: 'Baking cookies', chance: 25 },
  { text: 'Converting prices', chance: 25 },
  { text: 'Checking inventory', chance: 25 },
  { text: 'Crossing customs', chance: 25 },
  { text: 'Watering the plants', chance: 25 },
  { text: 'Styling buttons', chance: 25 },
  { text: 'Soldering capacitors', chance: 25 },
  { text: 'Buying RAM', chance: 25 },
  { text: 'Battling Daemons', chance: 25 },
  { text: 'Dyeing Bluetooth red', chance: 25 },
  { text: 'Fluffing pillows', chance: 25 },
  { text: 'Sharpening pencils', chance: 25 },
  { text: 'Polishing shoes', chance: 25 },
  { text: 'Tuning the piano', chance: 25 },
  { text: '3D printing', chance: 25 },
  { text: 'Translating languages', chance: 25 },
  { text: 'Constructing malls', chance: 25 },
  { text: 'Renovating offices', chance: 25 },
  { text: 'Recycling paper', chance: 25 },
  { text: 'Repairing escalators', chance: 25 },
  { text: 'Printing PCBs', chance: 25 },
  { text: 'Uncutting avocados', chance: 25 },
  { text: 'Stamping letters', chance: 25 },
  { text: 'Casting spells', chance: 25 },
  { text: 'Opening apertures', chance: 25 },
  { text: 'Buying earbuds', chance: 25 },
  { text: 'Woodworking', chance: 25 },
  { text: 'Caulking servers', chance: 25 },
  { text: 'Clearance for takeoff', chance: 25 },
  { text: 'Painting flaps', chance: 25 },
  { text: 'Feeding engines', chance: 25 },
  { text: 'Finding a playlist', chance: 25 },
  { text: 'Pranking dalmatians', chance: 25 },
  { text: 'McDonalds meetup', chance: 1 },
];

const LOADING_PHRASE_INTERVAL_MS = 2000;

const createLoadingPhraseQueue = () => {
  const remaining = [...LOADING_PHRASES];
  const queue: string[] = [];

  while (remaining.length > 0) {
    const totalChance = remaining.reduce((total, phrase) => total + phrase.chance, 0);
    let roll = Math.random() * totalChance;
    let selectedIndex = remaining.findIndex((phrase) => {
      roll -= phrase.chance;
      return roll < 0;
    });

    if (selectedIndex < 0) selectedIndex = 0;
    queue.push(remaining.splice(selectedIndex, 1)[0].text);
  }

  return queue;
};

export type PermissionStatus = 'checking' | 'granted' | 'notGranted' | 'blocked' | 'unavailable';

export type PermissionCheck = {
  label: string;
  status: PermissionStatus;
};

type Props = {
  message?: string;
  permissionChecks?: PermissionCheck[];
  internetAvailable?: boolean | null;
  updateInfo?: {
    detail: string;
    buttonLabel: string;
    url: string;
  };
};

export default function SplashScreen({ message, permissionChecks = [], internetAvailable, updateInfo }: Props) {
  const { theme } = useContext(ThemeContext);
  const { lang } = useLanguage();
  const { fontSize } = useAccessibility();
  const textSize = getFontSizeValue(fontSize);
  const t = homeTranslations[lang];
  const [loadingPhraseQueue] = useState(createLoadingPhraseQueue);
  const [loadingPhraseIndex, setLoadingPhraseIndex] = useState(0);
  const loadingPhrase = loadingPhraseQueue[loadingPhraseIndex];
  const scale = useRef(new Animated.Value(0.98)).current;
  const fadeIn = useRef(new Animated.Value(0)).current;
  const dotAnims = useMemo(
    () => [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)],
    [],
  );

  useEffect(() => {
    if (loadingPhraseIndex >= loadingPhraseQueue.length - 1) return;
    const phraseTimer = setTimeout(() => {
      setLoadingPhraseIndex((index) => index + 1);
    }, LOADING_PHRASE_INTERVAL_MS);

    return () => clearTimeout(phraseTimer);
  }, [loadingPhraseIndex, loadingPhraseQueue.length]);

  useEffect(() => {
    const logoLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.03, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.02, duration: 700, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ])
    );

    const fade = Animated.timing(fadeIn, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true });

    const dotLoops = dotAnims.map((anim, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(anim, { toValue: 1, duration: 420, easing: Easing.out(Easing.circle), useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 420, easing: Easing.in(Easing.circle), useNativeDriver: true }),
          Animated.delay(180),
        ])
      )
    );

    fade.start();
    logoLoop.start();
    dotLoops.forEach(d => d.start());

    return () => {
      logoLoop.stop();
      fade.stop();
      dotLoops.forEach(d => d.stop());
    };
  }, [scale, fadeIn, dotAnims]);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Animated.View style={[styles.logoWrap, { transform: [{ scale }], opacity: fadeIn }]}>
        <View style={[styles.logoCircle, { backgroundColor: theme.primaryGlow, borderWidth: 1, borderColor: theme.border }]}>
          <Image source={require('@/assets/images/logo_transparent.png')} style={[styles.logo, { tintColor: theme.primary }]} />
        </View>
      </Animated.View>

      <View style={styles.textContainer}>
        <Animated.Text style={[styles.title, { color: theme.text, fontSize: textSize + 6, opacity: fadeIn }]}>TwinXCare</Animated.Text>
        <Text style={[styles.loadingPhrase, { color: theme.primary, fontSize: textSize - 2 }]}>
          {loadingPhrase}...
        </Text>
        {internetAvailable === false && (
          <View style={styles.offlineNotice}>
            <Ionicons name="cloud-offline-outline" size={16} color={theme.warning} />
            <Text style={[styles.offlineNoticeText, { color: theme.warning, fontSize: textSize - 6 }]}>
              Going offline
            </Text>
          </View>
        )}
      </View>

      {updateInfo && (
        <View style={styles.updateInfo}>
          <Text style={[styles.updateDetail, { color: theme.textDim, fontSize: textSize - 4 }]}>
            {updateInfo.detail}
          </Text>
          <TouchableOpacity
            style={[styles.updateButton, { backgroundColor: theme.primary }]}
            onPress={() => {
              Linking.openURL(updateInfo.url).catch((error) => {
                console.warn('Failed to open app update link', error);
              });
            }}
            accessibilityRole="link"
          >
            <Text style={[styles.updateButtonText, { color: '#fff', fontSize: textSize - 2 }]}>
              {updateInfo.buttonLabel}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.loaderWrap} pointerEvents="none">
        <View style={styles.dotsRow}>
          {dotAnims.map((a, i) => (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: theme.primary },
                {
                  opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
                  transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }],
                },
              ]}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logoWrap: {
    marginBottom: 32,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: 100,
    height: 100,
    resizeMode: 'contain',
  },
  textContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  message: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 6,
    opacity: 0.7,
  },
  loadingPhrase: {
    fontWeight: '800',
    marginTop: 12,
  },
  offlineNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  offlineNoticeText: { fontWeight: '700' },
  updateInfo: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
    marginBottom: 18,
  },
  updateDetail: {
    textAlign: 'center',
    lineHeight: 20,
  },
  updateButton: {
    minHeight: 46,
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateButtonText: { fontWeight: '800' },
  permissionList: {
    width: '100%',
    maxWidth: 280,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 16,
  },
  permissionRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  permissionLabel: { flex: 1, fontWeight: '700' },
  permissionStatus: { fontWeight: '600' },
  loaderWrap: {
    justifyContent: 'center',
    height: 48,
    width: '100%',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 5,
  },
});
