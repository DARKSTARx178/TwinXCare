import { useAccessibility } from '@/contexts/AccessibilityContext';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { ThemeContext } from '@/contexts/ThemeContext';
import { EquipmentStockLocation, PICKUP_LOCATIONS } from '@/utils/equipmentStock';
import { getFontSizeValue } from '@/utils/fontSizes';
import { homeTranslations } from '@/utils/translations';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useContext, useMemo, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

const SCREEN_WIDTH = Dimensions.get('window').width;
// Avoid registering native Google Maps on Android builds without a Maps API key.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const NativeMaps = Platform.OS === 'android' ? null : require('react-native-maps');
const MapView = NativeMaps?.default;
const Marker = NativeMaps?.Marker;

export default function OrderPage() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { fontSize } = useAccessibility();
  const { lang } = useLanguage();
  const { theme } = useContext(ThemeContext);
  const textSize = getFontSizeValue(fontSize);
  const t = homeTranslations[lang];
  const dateLocale = { en: 'en-SG', zh: 'zh-CN', ms: 'ms-MY', ta: 'ta-IN' }[lang];
  const formatDate = (date: Date) => date.toLocaleDateString(dateLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const [quantity, setQuantity] = useState(1);
  const [rentalStart, setRentalStart] = useState(new Date());
  const [rentalEnd, setRentalEnd] = useState(new Date(Date.now() + 24 * 60 * 60 * 1000));
  const [swipeX] = useState(new Animated.Value(0));
  const [swiped, setSwiped] = useState(false);
  const [showStart, setShowStart] = useState(false);
  const [showEnd, setShowEnd] = useState(false);

  const pricePerDay = Number(params.price) || 0;
  const stockLocations = useMemo<EquipmentStockLocation[]>(() => {
    try {
      if (typeof params.stockLocations === 'string') {
        return JSON.parse(params.stockLocations);
      }
    } catch (error) {
      console.warn('Failed to parse stock locations:', error);
    }
    const fallback = PICKUP_LOCATIONS[0];
    return [{ ...fallback, stock: Number(params.stock || 0) }];
  }, [params.stock, params.stockLocations]);
  const fallbackStock = Number(params.stock) || 0;
  const totalStock = stockLocations.length
    ? stockLocations.reduce((sum, location) => sum + Number(location.stock || 0), 0)
    : fallbackStock;
  const inStockLocations = stockLocations.filter((location) => Number(location.stock || 0) > 0);
  const canRenderNativePickupMap = Platform.OS !== 'android' && stockLocations.every((location) =>
    Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude))
  );
  const [selectedPickupId, setSelectedPickupId] = useState<string | null>(inStockLocations[0]?.id || null);
  const selectedPickup = stockLocations.find((location) => location.id === selectedPickupId) || null;
  const selectedStock = selectedPickup ? Number(selectedPickup.stock || 0) : fallbackStock;
  const maxQty = Math.max(1, selectedStock);
  const canRent = !!user && totalStock > 0 && !!selectedPickup && selectedStock >= quantity;

  const getRentalDays = () => {
    const msPerDay = 24 * 60 * 60 * 1000;
    const days = Math.ceil((rentalEnd.getTime() - rentalStart.getTime()) / msPerDay);
    return days > 0 ? days : 1;
  };

  const responsiveText = (base: number) => Math.max(base * (SCREEN_WIDTH / 400), base * 0.85);
  let startX = 0;
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gestureState) =>
      Math.abs(gestureState.dx) > 10 && Math.abs(gestureState.dy) < 20,
    onPanResponderGrant: (_, gestureState) => {
      swipeX.setValue(0);
      startX = gestureState.x0;
    },
    onPanResponderMove: (_, gestureState) => {
      const dx = Math.max(0, Math.min(gestureState.moveX - startX, 260 - 64));
      swipeX.setValue(dx);
      if (dx >= 218 - 64 - 2 && canRent && !swiped) handleSwipe();
    },
    onPanResponderRelease: (_, gestureState) => {
      if (!swiped) {
        const swipeDistance = gestureState.moveX - startX;
        const threshold = 260 - 64 - 10;
        if (swipeDistance >= threshold && canRent) handleSwipe();
        else Animated.spring(swipeX, { toValue: 0, useNativeDriver: false }).start();
      }
    },
  });

  function handleSwipe() {
    if (!user || !canRent || swiped) return;
    setSwiped(true);
    setTimeout(() => {
      router.replace({
        pathname: '/rental/payment',
        params: {
          docId: String(params.docId),
          name: String(params.name),
          brand: String(params.brand),
          pricePerDay: String(pricePerDay),
          quantity: String(quantity),
          rentalDays: String(getRentalDays()),
          rentalStart: rentalStart.toISOString(),
          rentalEnd: rentalEnd.toISOString(),
          image: String(params.image),
          description: String(params.description || ''),
          pickupLocationId: selectedPickup?.id || '',
          pickupLocationName: selectedPickup?.name || '',
          pickupLocationAddress: selectedPickup?.address || '',
          pickupLocationLatitude: selectedPickup ? String(selectedPickup.latitude) : '',
          pickupLocationLongitude: selectedPickup ? String(selectedPickup.longitude) : '',
        },
      });

    }, 400);
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 160 }} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={28} color={theme.text} />
        </TouchableOpacity>

        <View style={styles.content}>
          <View style={[styles.imageCard, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
            <Image source={{ uri: params.image as string }} style={styles.image} resizeMode="cover" />
            <View style={styles.priceBadge}>
              <Text style={[styles.priceBadgeText, { fontSize: responsiveText(textSize - 2) }]}>
                {t.pricePerDay.replace('{price}', `$${pricePerDay}`)}
              </Text>
            </View>
          </View>

          <View style={styles.headerInfo}>
            <Text style={[styles.title, { color: theme.text, fontSize: responsiveText(textSize + 12) }]}>{params.name}</Text>
            <Text style={[styles.brand, { color: theme.textDim, fontSize: responsiveText(textSize) }]}>{params.brand}</Text>

            <View style={[styles.stockBadge, { backgroundColor: totalStock > 0 ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)' }]}>
              <View style={[styles.stockDot, { backgroundColor: totalStock > 0 ? '#10b981' : '#ef4444' }]} />
              <Text style={[styles.stockText, { color: totalStock > 0 ? '#10b981' : '#ef4444', fontSize: responsiveText(textSize - 4) }]}>
                {totalStock > 0 ? t.unitsAvailable.replace('{count}', String(totalStock)) : t.outOfStock}
              </Text>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text, fontSize: responsiveText(textSize - 2) }]}>{t.description}</Text>
            <Text style={[styles.description, { color: theme.textDim, fontSize: responsiveText(textSize - 2) }]}>
              {params.description || t.noDescription}
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={[styles.sectionTitle, { color: theme.text, fontSize: responsiveText(textSize - 2), marginBottom: 4 }]}>{t.quantity}</Text>
              </View>
              <View style={styles.qtyControls}>
                <TouchableOpacity
                  style={[styles.qtyBtn, { backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border }, (quantity === 1 || totalStock === 0) && { opacity: 0.5 }]}
                  onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity === 1 || totalStock === 0}
                >
                  <Ionicons name="remove" size={22} color={theme.text} />
                </TouchableOpacity>
                <Text style={[styles.qtyValue, { color: theme.text, fontSize: responsiveText(textSize) }]}>{quantity}</Text>
                <TouchableOpacity
                  style={[styles.qtyBtn, { backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border }, (quantity === maxQty || !canRent) && { opacity: 0.5 }]}
                  onPress={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  disabled={quantity === maxQty || !canRent}
                >
                  <Ionicons name="add" size={22} color={theme.text} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text, fontSize: responsiveText(textSize - 2) }]}>{t.pickupPoint}</Text>

            {stockLocations.length > 0 && canRenderNativePickupMap && MapView && Marker && (
              <MapView
                style={styles.pickupMap}
                initialRegion={{
                  latitude: selectedPickup?.latitude || stockLocations[0].latitude,
                  longitude: selectedPickup?.longitude || stockLocations[0].longitude,
                  latitudeDelta: 0.08,
                  longitudeDelta: 0.08,
                }}
              >
                {stockLocations.map((location) => {
                  const available = Number(location.stock || 0) > 0;
                  const active = location.id === selectedPickupId;
                  return (
                    <Marker
                      key={location.id}
                      coordinate={{ latitude: location.latitude, longitude: location.longitude }}
                      title={location.name}
                      description={`${location.stock} ${t.inStock}`}
                      pinColor={!available ? '#ef4444' : active ? theme.primary : '#10b981'}
                      onPress={() => {
                        if (!available) {
                          Alert.alert(t.outOfStock, t.locationHasNoStock.replace('{location}', location.name));
                          return;
                        }
                        setSelectedPickupId(location.id);
                        setQuantity((q) => Math.min(q, Number(location.stock || 1)));
                      }}
                    />
                  );
                })}
              </MapView>
            )}

            <View style={styles.pickupCardList}>
              {stockLocations.map((location) => {
                const available = Number(location.stock || 0) > 0;
                const active = location.id === selectedPickupId;
                return (
                  <TouchableOpacity
                    key={location.id}
                    style={[
                      styles.pickupOption,
                      {
                        borderColor: active ? theme.primary : theme.border,
                        backgroundColor: active ? theme.primaryGlow : theme.surface,
                        opacity: available ? 1 : 0.5,
                      },
                    ]}
                    disabled={!available}
                    onPress={() => {
                      setSelectedPickupId(location.id);
                      setQuantity((q) => Math.min(q, Number(location.stock || 1)));
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pickupOptionName, { color: active ? theme.primary : theme.text, fontSize: responsiveText(textSize - 4) }]}>
                        {location.name}
                      </Text>
                    </View>
                    <Text style={[styles.pickupOptionStock, { color: available ? theme.primary : '#ef4444', fontSize: responsiveText(textSize - 2) }]}>
                      {available ? `${location.stock}` : '0'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text, fontSize: responsiveText(textSize - 2) }]}>{t.rentalPeriod}</Text>

            <View style={styles.calendarContainer}>
              <TouchableOpacity
                style={[styles.datePicker, { backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border }]}
                onPress={() => setShowStart(true)}
              >
                <Ionicons name="calendar-outline" size={18} color={theme.primary} style={{ marginRight: 10 }} />
                <View>
                  <Text style={[styles.dateLabel, { color: theme.textDim, fontSize: responsiveText(textSize - 6) }]}>{t.starts}</Text>
                  <Text style={[styles.dateValue, { color: theme.text, fontSize: responsiveText(textSize - 4) }]}>{formatDate(rentalStart)}</Text>
                </View>
              </TouchableOpacity>

              <View style={styles.dateDivider}>
                <Ionicons name="arrow-down" size={16} color={theme.textDim} />
              </View>

              <TouchableOpacity
                style={[styles.datePicker, { backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.border }]}
                onPress={() => setShowEnd(true)}
              >
                <Ionicons name="calendar-outline" size={18} color={theme.primary} style={{ marginRight: 10 }} />
                <View>
                  <Text style={[styles.dateLabel, { color: theme.textDim, fontSize: responsiveText(textSize - 6) }]}>{t.ends}</Text>
                  <Text style={[styles.dateValue, { color: theme.text, fontSize: responsiveText(textSize - 4) }]}>{formatDate(rentalEnd)}</Text>
                </View>
              </TouchableOpacity>
            </View>

            {showStart && (
              <DateTimePicker
                value={rentalStart}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(_, date) => { if (date) { setRentalStart(date); if (date > rentalEnd) setRentalEnd(date); } setShowStart(false); }}
                minimumDate={new Date()}
              />
            )}
            {showEnd && (
              <DateTimePicker
                value={rentalEnd}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(_, date) => { if (date && date >= rentalStart) setRentalEnd(date); setShowEnd(false); }}
                minimumDate={rentalStart}
              />
            )}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { backgroundColor: theme.surface, borderTopWidth: 1, borderTopColor: theme.border }]}>
        <View style={styles.priceInfo}>
          <Text style={[styles.totalLabel, { color: theme.textDim, fontSize: responsiveText(textSize - 6) }]}>{t.total}</Text>
          <Text style={[styles.totalPrice, { color: theme.text, fontSize: responsiveText(textSize + 2) }]}>
            ${(pricePerDay * quantity * getRentalDays()).toFixed(2)}
          </Text>
        </View>

        <View style={styles.swipeArea}>
          {authLoading ? (
            <View style={[styles.signInPrompt, { backgroundColor: theme.unselectedTab, borderColor: theme.border }]}>
              <Text style={[styles.signInPromptText, { color: theme.textDim, fontSize: responsiveText(textSize - 6) }]}>
                {t.authenticatingSession}
              </Text>
            </View>
          ) : !user ? (
            <View style={[styles.signInPrompt, { backgroundColor: theme.primaryGlow, borderColor: theme.border }]}>
              <Text style={[styles.signInPromptText, { color: theme.text, fontSize: responsiveText(textSize - 6) }]}>
                {t.signInFirst}
              </Text>
              <TouchableOpacity
                style={[styles.signInButton, { backgroundColor: theme.primary }]}
                onPress={() => router.push('/login')}
              >
                <Text style={[styles.signInButtonText, { fontSize: responsiveText(textSize - 6) }]}>{t.login}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[styles.swipeTrack, { backgroundColor: '#F1F5F9' }]} {...(canRent ? panResponder.panHandlers : {})}>
              <Text style={[styles.swipeActionText, { color: theme.textDim, fontSize: responsiveText(textSize - 6) }]}>
                {swiped ? t.confirmed.toUpperCase() : canRent ? t.rent.toUpperCase() : t.selectAvailablePickup.toUpperCase()}
              </Text>
              <Animated.View style={[
                styles.swipeThumb,
                { backgroundColor: !canRent ? '#CBD5E1' : theme.primary },
                { transform: [{ translateX: swipeX }] },
                swiped && { backgroundColor: '#10b981' },
                { borderWidth: 2, borderColor: '#fff' }
              ]}>
                <Ionicons name={swiped ? 'checkmark' : 'chevron-forward'} size={24} color="#fff" />
              </Animated.View>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backButton: {
    position: "absolute",
    top: 50,
    left: 20,
    zIndex: 10,
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  content: { paddingHorizontal: 20, paddingTop: 60 },
  imageCard: {
    width: '100%',
    height: 320,
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 24,
  },
  image: { width: '100%', height: '100%' },
  priceBadge: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    backgroundColor: '#81ade7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 100,
  },
  priceBadgeText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  headerInfo: { alignItems: 'center', marginBottom: 25 },
  title: { fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  brand: { fontWeight: '600', marginBottom: 12 },
  stockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
  },
  stockDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  stockText: { fontSize: 13, fontWeight: '700' },
  card: {
    padding: 24,
    borderRadius: 28,
    marginBottom: 20,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  sectionSubtitle: { fontSize: 13, fontWeight: '500' },
  description: { lineHeight: 22 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qtyControls: { flexDirection: 'row', alignItems: 'center' },
  qtyBtn: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  qtyValue: { fontSize: 18, fontWeight: '800', marginHorizontal: 16, minWidth: 20, textAlign: 'center' },
  pickupMap: {
    height: 220,
    borderRadius: 18,
    marginBottom: 14,
  },
  pickupCardList: {
    gap: 10,
    marginBottom: 14,
  },
  pickupOption: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 12,
  },
  pickupOptionName: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 3,
  },
  pickupOptionAddress: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 16,
  },
  pickupOptionStock: {
    fontSize: 18,
    fontWeight: '900',
    marginLeft: 12,
  },
  pickerWrap: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 12,
  },
  pickupSummary: {
    borderRadius: 16,
    padding: 14,
  },
  pickupName: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  pickupAddress: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
  pickupStock: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 8,
  },
  calendarContainer: { flexDirection: 'column', alignItems: 'stretch' },
  datePicker: { width: '100%', padding: 12, borderRadius: 16, flexDirection: 'row', alignItems: 'center' },
  dateLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 2 },
  dateValue: { fontSize: 13, fontWeight: '700' },
  dateDivider: { alignSelf: 'center', paddingVertical: 6 },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 40,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    alignItems: 'center',
  },
  priceInfo: { flex: 1 },
  totalLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  totalPrice: { fontSize: 24, fontWeight: '900' },
  swipeArea: { flex: 1.5, marginLeft: 10 },
  signInPrompt: {
    minHeight: 60,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  signInPromptText: { flex: 1, fontWeight: '700' },
  signInButton: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12 },
  signInButtonText: { color: '#fff', fontWeight: '800' },
  swipeTrack: {
    width: '100%',
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  swipeActionText: {
    width: '100%',
    textAlign: 'center',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1,
  },
  swipeThumb: {
    position: 'absolute',
    left: 0,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
