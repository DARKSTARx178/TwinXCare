import { AccessibilityProvider } from '@/contexts/AccessibilityContext';
import { AIAssistantProvider } from '@/contexts/AIAssistantContext';
import { LanguageProvider, useLanguage } from '@/contexts/LanguageContext';
import { ThemeContext, ThemeProvider } from '@/contexts/ThemeContext';
import { auth, db } from '@/firebase/firebase';
import { APP_VERSION } from '@/utils/appversion';
import { homeTranslations } from '@/utils/translations';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import * as Notifications from 'expo-notifications';
import { Slot } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useContext, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import NotificationsSetup from './notifs/notifs-setup';
import SplashScreen, { type PermissionCheck } from './SplashScreen';

function SystemNavigationBar() {
  const { theme } = useContext(ThemeContext);

  if (Platform.OS !== 'android') return null;

  return (
    <NavigationBar
      hidden
      style={theme.text === '#ffffff' ? 'dark' : 'light'}
    />
  );
}

function RootLayoutContent() {
  const { theme } = useContext(ThemeContext);
  const { lang } = useLanguage();
  const t = homeTranslations[lang];
  const [checking, setChecking] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [permissionsChecked, setPermissionsChecked] = useState(false);
  const [networkChecked, setNetworkChecked] = useState(false);
  const [internetAvailable, setInternetAvailable] = useState<boolean | null>(null);
  const [permissionChecks, setPermissionChecks] = useState<PermissionCheck[]>([
    { label: 'Location', status: 'checking' },
    { label: 'Notifications', status: 'checking' },
  ]);
  const [blocked, setBlocked] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, () => setAuthReady(true));
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const docRef = doc(db, 'version', 'verProd');
        const snap = await getDoc(docRef);
        if (!mounted) return;
        if (snap.exists()) {
          const data = snap.data();
          let remote: string | undefined = undefined;
          if (typeof data.version === 'string') remote = data.version;
          else {
            const keys = Object.keys(data || {});
            if (keys.length > 0) {
              if (/^\d+\.\d+\.\d+/.test(keys[0])) remote = keys[0];
              else if (typeof data[keys[0]] === 'string') remote = data[keys[0]] as string;
            }
          }

          if (remote) {
            setRemoteVersion(remote);
            if (remote !== APP_VERSION) {
              setBlocked(true);
            }
          }
        }
      } catch (e) {
        console.warn('Version check failed', e);
      } finally {
        if (mounted) setChecking(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const networkState = await Network.getNetworkStateAsync();
        if (mounted) {
          setInternetAvailable(
            networkState.isInternetReachable ??
              (networkState.isConnected === false ? false : null),
          );
        }
      } catch (error) {
        console.warn('Internet connectivity check failed', error);
        if (mounted) setInternetAvailable(null);
      } finally {
        if (mounted) setNetworkChecked(true);
      }
    })();

    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;

    const checkPermission = async (
      label: string,
      readPermission: () => Promise<{ status: string; canAskAgain: boolean }>,
    ): Promise<PermissionCheck> => {
      try {
        const permission = await readPermission();
        const status = permission.status === 'granted'
          ? 'granted'
          : permission.canAskAgain
            ? 'notGranted'
            : 'blocked';
        return { label, status };
      } catch (error) {
        console.warn(`Failed to check ${label.toLowerCase()} permission`, error);
        return { label, status: 'unavailable' };
      }
    };

    Promise.all([
      checkPermission('Location', () => Location.getForegroundPermissionsAsync()),
      checkPermission('Notifications', () => Notifications.getPermissionsAsync()),
    ]).then((checks) => {
      if (!mounted) return;
      setPermissionChecks(checks);
      setPermissionsChecked(true);
    });

    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (checking || !permissionsChecked || !networkChecked) return;
    const t = setTimeout(() => setShowSplash(false), 750);
    return () => clearTimeout(t);
  }, [checking, permissionsChecked, networkChecked]);

  if (checking || !permissionsChecked || !networkChecked || !authReady) {
    return (
      <SplashScreen
        message={t.checkingVersion}
        permissionChecks={permissionChecks}
        internetAvailable={internetAvailable}
      />
    );
  }

  if (blocked) {
    return (
      <SplashScreen
        message={t.updateRequired}
        permissionChecks={permissionChecks}
        internetAvailable={internetAvailable}
        updateInfo={{
          detail: t.versionOutOfDate.replace('{current}', APP_VERSION).replace('{latest}', remoteVersion ?? APP_VERSION),
          buttonLabel: t.updateOnGooglePlay,
          url: 'https://play.google.com/store/apps/details?id=com.darkstarx178.TwinXCare',
        }}
      />
    );
  }

  if (showSplash) {
    return (
      <SplashScreen
        message={t.done}
        permissionChecks={permissionChecks}
        internetAvailable={internetAvailable}
      />
    );
  }

  return (
    <>
      <NotificationsSetup />
      <StatusBar style={theme.text === '#ffffff' ? 'light' : 'dark'} />
      <Slot />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AIAssistantProvider>
        <AccessibilityProvider>
          <LanguageProvider>
            <ThemeProvider>
              <>
                <SystemNavigationBar />
                <RootLayoutContent />
              </>
            </ThemeProvider>
          </LanguageProvider>
        </AccessibilityProvider>
      </AIAssistantProvider>
    </GestureHandlerRootView>
  );
}
