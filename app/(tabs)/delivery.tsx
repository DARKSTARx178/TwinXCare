import { useAccessibility } from '@/contexts/AccessibilityContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { ThemeContext } from '@/contexts/ThemeContext';
import { auth, db } from '@/firebase/firebase';
import { getFontSizeValue } from '@/utils/fontSizes';
import { normalizeRemoteImageUrl } from '@/utils/imageUrl';
import { homeTranslations } from '@/utils/translations';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc } from 'firebase/firestore';
import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  LayoutAnimation,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';

if (Platform.OS === 'android') {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

export default function DeliveryPage() {
  const { lang } = useLanguage();
  const t = homeTranslations[lang];
  const { theme } = useContext(ThemeContext);
  const { fontSize } = useAccessibility();
  const textSize = getFontSizeValue(fontSize);

  const [orderHistory, setOrderHistory] = useState<any[]>([]);
  const [expandedOrders, setExpandedOrders] = useState<Set<number>>(new Set());
  const [expandedDetails, setExpandedDetails] = useState<Set<number>>(new Set());
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterValue, setFilterValue] = useState<'all' | 'orders' | 'bookings' | 'processing' | 'pending' | 'confirmed'>('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  const fetchUserHistory = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    const userRef = doc(db, 'users', currentUser.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const data = userSnap.data();
      const combined = [
        ...(data.history || []).map((h: any) => ({ ...h, type: 'order' })),
        ...(data.booking || []).map((b: any) => ({ ...b, type: 'booking' })),
      ];
      combined.sort((a, b) => {
        if (a.createdAt && b.createdAt) {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        return 0;
      });

      const imageRequests = new Map<string, Promise<string>>();
      const historyWithImages = await Promise.all(combined.map(async (entry: any) => {
        const storedImage = normalizeRemoteImageUrl(entry.image);
        if (storedImage) return { ...entry, image: storedImage };

        const documentId = entry.type === 'order' ? entry.productId : entry.serviceId;
        if (typeof documentId !== 'string' || !documentId) return entry;

        const collectionName = entry.type === 'order' ? 'equipment' : 'services';
        const cacheKey = `${collectionName}/${documentId}`;
        let imageRequest = imageRequests.get(cacheKey);
        if (!imageRequest) {
          imageRequest = getDoc(doc(db, collectionName, documentId))
            .then((imageSnap) => imageSnap.exists() ? normalizeRemoteImageUrl(imageSnap.data().image) : '')
            .catch((error: unknown) => {
              console.warn('Unable to load delivery card image:', error);
              return '';
            });
          imageRequests.set(cacheKey, imageRequest);
        }

        const image = await imageRequest;
        return image ? { ...entry, image } : entry;
      }));

      setFailedImages(new Set());
      setOrderHistory(historyWithImages);
    }
  };

  useEffect(() => {
    fetchUserHistory();
  }, []);

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return t.notAvailable;
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const displayStatus = (status: unknown) => {
    const normalizedStatus = String(status ?? '').trim().toLowerCase();
    if (normalizedStatus === 'pending') return t.pending;
    if (normalizedStatus === 'processing') return t.processing;
    if (normalizedStatus === 'confirmed') return t.confirmed;
    return status ? String(status) : t.confirmed;
  };

  const getDetailLabel = (key: string) => {
    const labels: Record<string, string> = {
      transactionId: t.reference,
      totalPrice: t.total,
      price: t.total,
      deliveryAddress: t.deliveryAddress,
      warehouseLocationName: t.warehouseLocation,
      status: t.finalStatus,
      bookingDate: t.date,
      rentalDays: t.rentalDays,
      timeSlot: t.slotDetails,
    };

    return labels[key] ?? key
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
      .replace(/\bId\b/g, 'ID');
  };

  const formatDetailValue = (value: unknown): string => {
    if (value === null || value === undefined || value === '') return t.notAvailable;
    if (value instanceof Date) return formatDate(value.toISOString());
    if (Array.isArray(value)) return value.map(formatDetailValue).join(', ');
    if (typeof value === 'object') {
      return Object.entries(value)
        .map(([key, nestedValue]) => `${getDetailLabel(key)}: ${formatDetailValue(nestedValue)}`)
        .join('\n');
    }

    return String(value);
  };

  const getOrderDetailValue = (key: string, value: unknown) => {
    if (key === 'status') return displayStatus(value);
    if (['price', 'totalPrice'].includes(key) && value !== null && value !== undefined && String(value).trim()) {
      const amount = String(value).trim();
      return amount.startsWith('$') ? amount : `$${amount}`;
    }
    if (
      typeof value === 'string' &&
      ['bookingDate', 'createdAt', 'orderTime', 'rentalEnd', 'rentalStart'].includes(key)
    ) {
      return formatDate(value);
    }
    return formatDetailValue(value);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchUserHistory();
    setRefreshing(false);
  }, []);

  const toggleExpand = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const newSet = new Set(expandedOrders);
    if (newSet.has(index)) {
      newSet.delete(index);
      setExpandedDetails((current) => {
        const next = new Set(current);
        next.delete(index);
        return next;
      });
    } else {
      newSet.add(index);
    }
    setExpandedOrders(newSet);
  };

  const toggleDetails = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedDetails((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const visibleHistory = orderHistory
    .filter((entry) => {
      const status = String(entry.status || '').toLowerCase();
      return !(status.includes('completed') || status.includes('delivered'));
    })
    .filter((entry) => {
      if (filterValue === 'orders') return entry.type === 'order';
      if (filterValue === 'bookings') return entry.type === 'booking';
      const status = String(entry.status || '').toLowerCase();
      if (filterValue === 'processing') return status.includes('processing');
      if (filterValue === 'pending') return status.includes('pending');
      if (filterValue === 'confirmed') return status.includes('confirmed');
      return true;
    })
    .filter((entry) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const ref = String(entry.transactionId || '');
      const name = entry.type === 'order' ? String(entry.name || '') : String(entry.title || '');
      const details = entry.type === 'order'
        ? `${entry.deliveryAddress || ''} ${entry.warehouseLocationName || ''} ${entry.warehouseLocationAddress || ''}`
        : `${entry.timeSlot || ''} ${entry.description || ''}`;
      return `${name} ${ref} ${details}`.toLowerCase().includes(q);
    });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingBottom: 60 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />
      }
    >
      <View style={styles.headerArea}>
        <Text style={[styles.screenTitle, { color: theme.text, fontSize: textSize + 16 }]}>{t.delivery}</Text>

        <View style={[styles.searchBox, { backgroundColor: theme.unselectedTab }]}>
          <Ionicons name="search" size={20} color={theme.textDim} />
          <TextInput
            style={[styles.searchInput, { color: theme.text, fontSize: textSize - 1 }]}
            placeholder={t.searchPlaceholder}
            placeholderTextColor={theme.textDim + '80'}
            value={search}
            onChangeText={setSearch}
          />
          <TouchableOpacity
            style={[styles.searchFilterBtn, { borderColor: theme.primary, backgroundColor: theme.surface }]}
            onPress={() => setShowFilterMenu((v) => !v)}
          >
            <Ionicons name="options-outline" size={20} color={theme.primary} />
          </TouchableOpacity>
        </View>

        {showFilterMenu && (
          <View style={[styles.filterMenu, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            {[
              ['all', t.allActive],
              ['orders', t.orders],
              ['bookings', t.bookings],
              ['processing', t.processing],
              ['pending', t.pending],
              ['confirmed', t.confirmed],
            ].map(([value, label]) => (
              <TouchableOpacity
                key={value}
                style={[styles.filterOption, filterValue === value && { backgroundColor: theme.primaryGlow }]}
                onPress={() => {
                  setFilterValue(value as typeof filterValue);
                  setShowFilterMenu(false);
                }}
              >
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: textSize - 4 }}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <View style={styles.historySection}>
        <View style={styles.historyHeader}>
          <Text style={[styles.historyTitle, { color: theme.text, fontSize: textSize + 4 }]}>{t.orders}</Text>
          <View style={[styles.countBadge, { backgroundColor: '#F1F5F9' }]}>
            <Text style={[styles.countText, { fontSize: textSize - 4 }]}>{visibleHistory.length}</Text>
          </View>
        </View>

        {visibleHistory.map((entry, idx) => {
          const expanded = expandedOrders.has(idx);
          const detailsExpanded = expandedDetails.has(idx);
          const isOrder = entry.type === 'order';
          const imageUri = normalizeRemoteImageUrl(entry.image);
          const imageKey = `${entry.type}:${entry.transactionId || entry.createdAt || entry.serviceId || idx}`;
          const warehouseLocationValue = [
            entry.warehouseLocationName || entry.warehouseLocation?.name,
            entry.warehouseLocationAddress || entry.warehouseLocation?.address,
          ]
            .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
            .join(' • ') || t.notAvailable;
          const summaryKeys = new Set([
            'type',
            'image',
            'name',
            'quantity',
            'rentalDays',
            'totalPrice',
            'deliveryAddress',
            'warehouseLocationName',
            'warehouseLocationAddress',
          ]);
          const advancedEntries = Object.entries(entry)
            .filter(([key]) => !summaryKeys.has(key))
            .sort(([firstKey], [secondKey]) => {
              const priority = (key: string) => key === 'transactionId' ? 0 : key === 'productId' ? 1 : 2;
              return priority(firstKey) - priority(secondKey);
            });
          return (
            <View
              key={idx}
              style={[styles.timelineCard, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}
            >
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => toggleExpand(idx)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                style={styles.timelineMain}
              >
                <View style={[styles.timelineIcon, { backgroundColor: isOrder ? '#eff6ff' : '#f5f3ff' }]}>
                  {imageUri && !failedImages.has(imageKey) ? (
                    <Image
                      source={{ uri: imageUri }}
                      style={styles.deliveryImage}
                      resizeMode="cover"
                      accessible={false}
                      onError={() => setFailedImages((current) => new Set(current).add(imageKey))}
                    />
                  ) : (
                    <Ionicons
                      name={isOrder ? "cube-outline" : "calendar-outline"}
                      size={20}
                      color={isOrder ? "#3b82f6" : "#8b5cf6"}
                    />
                  )}
                </View>
                <View style={{ flex: 1, marginLeft: 16 }}>
                  <Text style={[styles.timelineName, { color: theme.text, fontSize: textSize - 2 }]}>
                    {isOrder ? entry.name : entry.title}
                  </Text>
                  <Text style={[styles.timelineDate, { color: theme.textDim, fontSize: textSize - 4 }]}>
                    {isOrder ? formatDate(entry.orderTime) : formatDate(entry.bookingDate)}
                  </Text>
                </View>
                <Ionicons
                  name={expanded ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={theme.textDim}
                />
              </TouchableOpacity>

              {expanded && (
                <View style={[styles.expandedContent, { borderTopColor: theme.border }]}>
                  {isOrder && (
                    <View style={[styles.orderSummary, { borderColor: theme.border, backgroundColor: theme.background }]}>
                      <View style={styles.orderSummaryGrid}>
                        <View style={styles.orderSummaryItem}>
                          <Text style={[styles.orderSummaryLabel, { color: theme.textDim, fontSize: textSize - 6 }]}>
                            {t.total}
                          </Text>
                          <Text style={[styles.orderSummaryValue, { color: theme.text, fontSize: textSize - 3 }]}>
                            {getOrderDetailValue('totalPrice', entry.totalPrice)}
                          </Text>
                        </View>
                        <View style={styles.orderSummaryItem}>
                          <Text style={[styles.orderSummaryLabel, { color: theme.textDim, fontSize: textSize - 6 }]}>
                            {t.quantity}
                          </Text>
                          <Text style={[styles.orderSummaryValue, { color: theme.text, fontSize: textSize - 3 }]}>
                            {formatDetailValue(entry.quantity)}
                          </Text>
                        </View>
                        <View style={styles.orderSummaryItem}>
                          <Text style={[styles.orderSummaryLabel, { color: theme.textDim, fontSize: textSize - 6 }]}>
                            {t.rentalDays}
                          </Text>
                          <Text style={[styles.orderSummaryValue, { color: theme.text, fontSize: textSize - 3 }]}>
                            {formatDetailValue(entry.rentalDays)}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.orderSummaryItem}>
                        <Text style={[styles.orderSummaryLabel, { color: theme.textDim, fontSize: textSize - 6 }]}>
                          {t.warehouseLocation}
                        </Text>
                        <Text style={[styles.orderSummaryValue, { color: theme.text, fontSize: textSize - 3 }]}>
                          {formatDetailValue(entry.warehouseLocationName)}
                        </Text>
                      </View>
                      <View style={styles.orderSummaryItem}>
                        <Text style={[styles.orderSummaryLabel, { color: theme.textDim, fontSize: textSize - 6 }]}>
                          {t.deliveryAddress}
                        </Text>
                        <Text style={[styles.orderSummaryValue, { color: theme.text, fontSize: textSize - 3 }]}>
                          {formatDetailValue(entry.deliveryAddress)}
                        </Text>
                      </View>
                    </View>
                  )}

                  <TouchableOpacity
                    onPress={() => toggleDetails(idx)}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: detailsExpanded }}
                    style={[styles.advancedToggle, { borderColor: theme.border, backgroundColor: theme.background }]}
                  >
                    <Ionicons name="list-outline" size={16} color={theme.primary} />
                    <Text style={[styles.advancedToggleText, { color: theme.text, fontSize: textSize - 5 }]}>
                      {t.advancedDetails}
                    </Text>
                    <Ionicons
                      name={detailsExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={theme.textDim}
                    />
                  </TouchableOpacity>

                  {detailsExpanded && (
                    <View style={[styles.advancedDetailsList, { borderColor: theme.border }]}>
                      {advancedEntries.map(([key, value]) => (
                        <View key={key} style={[styles.advancedDetailRow, { borderBottomColor: theme.border }]}>
                          <Text style={[styles.detailLabel, { color: theme.textDim, fontSize: textSize - 6 }]}>
                            {getDetailLabel(key)}
                          </Text>
                          <Text style={[styles.detailValue, { color: theme.text, fontSize: textSize - 3 }]}>
                            {getOrderDetailValue(key, value)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          );
        })}
        {visibleHistory.length === 0 && (
          <View style={[styles.timelineCard, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, alignItems: 'center' }]}>
            <Ionicons name="hourglass-outline" size={32} color={theme.textDim} style={{ opacity: 0.4 }} />
            <Text style={[styles.emptyHeroText, { color: theme.textDim, fontSize: textSize - 2, marginTop: 8 }]}>{t.noActiveDeliveries}</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerArea: { marginTop: 80, marginBottom: 20, paddingHorizontal: 20 },
  screenTitle: { fontSize: 32, fontWeight: '900', letterSpacing: -0.5, marginBottom: 24 },
  screenSubtitle: { fontSize: 13, fontWeight: '600', marginTop: 4, marginBottom: 24 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 54,
    borderRadius: 18,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  searchFilterBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  filterMenu: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
    marginBottom: 14,
  },
  filterOption: {
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  emptyHeroText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
  },
  historySection: {
    paddingHorizontal: 20,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  historyTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  countText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
  },
  timelineCard: {
    padding: 16,
    borderRadius: 24,
    marginBottom: 12,
  },
  timelineMain: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timelineIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deliveryImage: {
    width: '100%',
    height: '100%',
  },
  timelineName: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 2,
  },
  timelineDate: {
    fontSize: 12,
    fontWeight: '600',
  },
  expandedContent: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  orderSummary: {
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 12,
    padding: 12,
  },
  orderSummaryGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  orderSummaryItem: {
    flex: 1,
    minWidth: 0,
    marginBottom: 10,
  },
  orderSummaryLabel: {
    fontWeight: '700',
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  orderSummaryValue: {
    fontWeight: '600',
    flexShrink: 1,
  },
  advancedToggle: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  advancedToggleText: {
    fontWeight: '700',
    marginHorizontal: 7,
    flexShrink: 1,
  },
  advancedDetailsList: {
    borderLeftWidth: 2,
    marginTop: 10,
    marginLeft: 7,
    paddingLeft: 12,
  },
  advancedDetailRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
  },
});
