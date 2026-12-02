import LocationAutocomplete, { SelectedLocation } from '@/components/LocationAutocomplete';
import { useAccessibility } from '@/contexts/AccessibilityContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { ThemeContext } from '@/contexts/ThemeContext';
import { auth, db } from '@/firebase/firebase';
import { checkMatchForRequest } from '@/services/matchingService';
import { getFontSizeValue } from '@/utils/fontSizes';
import { homeTranslations } from '@/utils/translations';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { useRouter } from 'expo-router';
import { addDoc, collection, doc, getDoc, getDocs, serverTimestamp } from 'firebase/firestore';
import React, { useContext, useEffect, useState } from 'react';
import {
	Alert,
	KeyboardAvoidingView,
	Platform,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from 'react-native';

const CERT_CATALOG_PATH = 'escort/certifications/catalog';
const HOSPITAL_DOC_PATH = ['escort', 'hospital'];


type HospitalItem = {
	id: string;
	name: string;
	address?: string;
	active?: boolean;
};

export default function RequireEscort() {
	const router = useRouter();
	const { theme } = useContext(ThemeContext);
	const { fontSize } = useAccessibility();
	const { lang } = useLanguage();
	const textSize = getFontSizeValue(fontSize);
	const t = homeTranslations[lang];
	const dateLocale = { en: 'en-SG', zh: 'zh-CN', ms: 'ms-MY', ta: 'ta-IN' }[lang];

	const [date, setDate] = useState(new Date());
	const [time, setTime] = useState(new Date());
	const [endTime, setEndTime] = useState(new Date());
	const [showDatePicker, setShowDatePicker] = useState(false);
	const [showTimePicker, setShowTimePicker] = useState(false);
	const [showEndTimePicker, setShowEndTimePicker] = useState(false);

	const [hospitalCatalog, setHospitalCatalog] = useState<HospitalItem[]>([]);
	const [selectedHospitalId, setSelectedHospitalId] = useState('');
	const [pickupLocation, setPickupLocation] = useState('');
	const [pickupCoordinates, setPickupCoordinates] = useState<SelectedLocation | null>(null);
	const [appointmentInfo, setAppointmentInfo] = useState('');
	const [medicalDetails, setMedicalDetails] = useState('');
	const [age, setAge] = useState('');
	const [contactPhone, setContactPhone] = useState('');
	const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
	const [certCatalog, setCertCatalog] = useState<{ id: string; name: string; description?: string; active?: boolean }[]>([]);
	const [selectedCertId, setSelectedCertId] = useState('');
	const [instructions, setInstructions] = useState('');
	const [submitting, setSubmitting] = useState(false);

	useEffect(() => {
		const loadCatalog = async () => {
			try {
				const snap = await getDocs(collection(db, CERT_CATALOG_PATH));
				const items = snap.docs
					.map((d) => ({ id: d.id, ...(d.data() as any) }))
					.filter((item) => item.active !== false)
					.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
				setCertCatalog(items);
				if (items.length) {
					setSelectedCertId(items[0].id);
				}
			} catch (error) {
				console.error('Failed to load escort certification catalog:', error);
			}
		};

		const loadHospitals = async () => {
			try {
				const snap = await getDoc(doc(db, 'escort', 'hospital'));
				const data = snap.exists() ? (snap.data() as any) : {};
				const items = Array.isArray(data.list)
					? data.list.filter((item: any) => item.active !== false).map((item: any, index: number) => ({ id: item.id || `hospital-${index}`, ...item }))
					: [];
				setHospitalCatalog(items);
				if (items.length) {
					setSelectedHospitalId(items[0].id);
				}
			} catch (error) {
				console.error('Failed to load hospital catalog:', error);
				setHospitalCatalog([]);
				setSelectedHospitalId('');
			}
		};

		loadCatalog();
		loadHospitals();
	}, []);

	// Helpers
	const formatDate = (d: Date) => d.toISOString().split('T')[0];
	const formatDateLabel = (d: Date) => d.toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' });
	const formatTime = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

	const selectedHospital = hospitalCatalog.find((item) => item.id === selectedHospitalId);

	const handleSubmit = async () => {
		const dateStr = formatDate(date);
		const timeStr = formatTime(time);
		const endTimeStr = formatTime(endTime);

		if (!selectedHospital?.name || !appointmentInfo.trim()) {
			Alert.alert(t.incompleteForm, t.selectHospitalAndAppointment);
			return;
		}

		const currentUid = auth?.currentUser?.uid;
		if (!currentUid) {
			Alert.alert(t.loginRequired, t.signInFirst);
			return;
		}

		const userSnap = await getDoc(doc(db, 'users', currentUid));
		const userData = userSnap.exists() ? userSnap.data() : {};
		const role = String(userData.role || 'user');
		const userType = String(userData.userType || '');
		const canSubmitRequest = role === 'admin' || userType === 'standard' || !userType;
		if (!canSubmitRequest) {
			Alert.alert(t.notAllowed, t.patientEscortRequestOnly);
			return;
		}

		const selectedCert = certCatalog.find((item) => item.id === selectedCertId);
		const certName = selectedCert?.name || '';
		const hospitalName = selectedHospital?.name || '';

		setSubmitting(true);
		try {
			const docRef = await addDoc(collection(db, 'escort', 'request', 'entries'), {
				userId: auth?.currentUser?.uid ?? 'guest',
				userEmail: auth?.currentUser?.email ?? 'guest',
				date: dateStr,
				time: timeStr,
				endTime: endTimeStr,
				hospital: hospitalName,
				location: pickupLocation.trim(),
				locationCoordinates: pickupCoordinates ? {
					latitude: pickupCoordinates.latitude,
					longitude: pickupCoordinates.longitude,
				} : null,
				appointmentInfo,
				appointmentReason: appointmentInfo,
				medicalDetails,
				age: age ? Number(age) : null,
				contactPhone,
				emergencyContactPhone,
				requiredCertificationId: selectedCert?.id || null,
				requiredCertificationName: certName || null,
				volunteerRequirements: certName || '',
				instructions,
				additionalNotes: instructions,
				createdAt: serverTimestamp(),
				status: 'pending'
			});

			const requestData = {
				userId: auth?.currentUser?.uid ?? 'guest',
				userEmail: auth?.currentUser?.email ?? 'guest',
				date: dateStr,
				time: timeStr,
				endTime: endTimeStr,
				hospital: hospitalName,
				location: pickupLocation.trim(),
				locationCoordinates: pickupCoordinates ? {
					latitude: pickupCoordinates.latitude,
					longitude: pickupCoordinates.longitude,
				} : null,
				appointmentInfo,
				appointmentReason: appointmentInfo,
				medicalDetails,
				age: age ? Number(age) : null,
				contactPhone,
				emergencyContactPhone,
				requiredCertificationId: selectedCert?.id || null,
				requiredCertificationName: certName || null,
				volunteerRequirements: certName || '',
				instructions,
				additionalNotes: instructions,
				status: 'pending'
			};

			checkMatchForRequest(docRef.id, requestData);

			Alert.alert(t.requestSent, t.medicalEscortRequestSubmitted);
			router.back();
		} catch (error) {
			console.error('Failed to submit escort request:', error);
			Alert.alert(t.error, t.unableProcessRequest);
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<KeyboardAvoidingView
			style={{ flex: 1, backgroundColor: theme.background }}
			behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
			keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 80}
		>
			<ScrollView
				style={{ flex: 1, backgroundColor: theme.background }}
				contentContainerStyle={{ paddingBottom: 60 }}
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
			>
			<TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
				<Ionicons name="arrow-back" size={28} color={theme.text} />
			</TouchableOpacity>

			<View style={styles.header}>
				<View style={[styles.iconCircle, { backgroundColor: '#fdf2f2' }]}>
					<Ionicons name="medical-outline" size={32} color="#ef4444" />
				</View>
				<Text style={[styles.title, { color: theme.text, fontSize: textSize + 8 }]}>{t.requestEscortTitle}</Text>
				<Text style={[styles.subtitle, { color: theme.textDim, fontSize: textSize - 2 }]}>
					{t.requestEscortSubtitle}
				</Text>
			</View>

			<View style={[styles.card, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
				<Text style={[styles.cardHeading, { color: theme.text, fontSize: textSize + 2 }]}>{t.timeAndSchedule}</Text>

				<View style={styles.inputWrapper}>
					<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.appointmentDate}</Text>
					<TouchableOpacity
						onPress={() => setShowDatePicker(true)}
						style={[styles.datePicker, { backgroundColor: '#F1F5F9' }]}
					>
						<Ionicons name="calendar-outline" size={20} color={theme.primary} style={{ marginRight: 10 }} />
						<Text style={[styles.dateText, { color: theme.text, fontSize: textSize - 1 }]}>{formatDateLabel(date)}</Text>
					</TouchableOpacity>
				</View>

				<View style={[styles.formRow, { gap: 12 }]}>
					<View style={styles.inputWrapper}>
						<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.starts}</Text>
						<TouchableOpacity
							onPress={() => setShowTimePicker(true)}
							style={[styles.timePicker, { backgroundColor: '#F1F5F9' }]}
						>
							<Ionicons name="time-outline" size={20} color={theme.primary} style={{ marginRight: 8 }} />
							<Text style={[styles.timeText, { color: theme.text, fontSize: textSize - 2 }]}>{formatTime(time)}</Text>
						</TouchableOpacity>
					</View>
					<View style={styles.inputWrapper}>
						<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.estimatedEnd}</Text>
						<TouchableOpacity
							onPress={() => setShowEndTimePicker(true)}
							style={[styles.timePicker, { backgroundColor: '#F1F5F9' }]}
						>
							<Ionicons name="time-outline" size={20} color={theme.primary} style={{ marginRight: 8 }} />
							<Text style={[styles.timeText, { color: theme.text, fontSize: textSize - 2 }]}>{formatTime(endTime)}</Text>
						</TouchableOpacity>
					</View>
				</View>

				{showDatePicker && (
					<DateTimePicker
						value={date}
						mode="date"
						display="default"
						minimumDate={new Date()}
						onChange={(event, selectedDate) => {
							setShowDatePicker(false);
							if (selectedDate) setDate(selectedDate);
						}}
					/>
				)}
				{showTimePicker && (
					<DateTimePicker
						value={time}
						mode="time"
						is24Hour={true}
						display="default"
						minuteInterval={5}
						onChange={(event, selectedDate) => {
							setShowTimePicker(false);
							if (selectedDate) setTime(selectedDate);
						}}
					/>
				)}
				{showEndTimePicker && (
					<DateTimePicker
						value={endTime}
						mode="time"
						is24Hour={true}
						display="default"
						minuteInterval={5}
						onChange={(event, selectedDate) => {
							setShowEndTimePicker(false);
							if (selectedDate) setEndTime(selectedDate);
						}}
					/>
				)}
			</View>

			<View style={[styles.card, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
				<Text style={[styles.cardHeading, { color: theme.text, fontSize: textSize + 2 }]}>{t.patientAppointmentInfo}</Text>

				<View style={styles.inputWrapper}>
					<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.hospitalClinic}</Text>
			<View style={[styles.pickerWrap, { borderColor: theme.border }]}> 
				<Picker
					selectedValue={selectedHospitalId}
					onValueChange={(value) => setSelectedHospitalId(String(value))}
					style={{ color: theme.text, fontSize: textSize - 1 }}
				>
					{hospitalCatalog.length === 0 ? (
						<Picker.Item label={t.loadingHospitals} value="" />
					) : (
						hospitalCatalog.map((item) => (
							<Picker.Item key={item.id} label={item.name} value={item.id} />
						))
					)}
				</Picker>
			</View>
				</View>
				<View style={styles.inputWrapper}>
					<LocationAutocomplete
						label={t.pickupLocation}
						placeholder={t.searchAddress}
						value={pickupLocation}
						onChangeText={setPickupLocation}
						onLocationSelected={setPickupCoordinates}
						disabled={submitting}
						theme={theme}
					/>
				</View>

				<View style={styles.inputWrapper}>
					<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.appointmentInfo}</Text>
					<TextInput
						style={[styles.input, { color: theme.text, fontSize: textSize - 1 }]}
						placeholder={t.appointmentExample}
						placeholderTextColor="#94a3b8"
						value={appointmentInfo}
						onChangeText={setAppointmentInfo}
					/>
				</View>

				<View style={styles.formRow}>
					<View style={[styles.inputWrapper, { flex: 1, marginRight: 12 }]}>
						<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.patientAge}</Text>
						<TextInput
							style={[styles.input, { color: theme.text, fontSize: textSize - 1 }]}
							placeholder="70"
							value={age}
							onChangeText={setAge}
							keyboardType="numeric"
						/>
					</View>
					<View style={[styles.inputWrapper, { flex: 2 }]}>
						<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.phoneNumber}</Text>
						<TextInput
							style={[styles.input, { color: theme.text, fontSize: textSize - 1 }]}
							placeholder={t.phoneNumber}
							placeholderTextColor="#94a3b8"
							value={contactPhone}
							onChangeText={setContactPhone}
							keyboardType="phone-pad"
						/>
					</View>
				</View>

				<View style={styles.inputWrapper}>
					<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.emergencyContactNumber}</Text>
					<TextInput
						style={[styles.input, { color: theme.text, fontSize: textSize - 1 }]}
						placeholder={t.emergencyContactNumber}
						placeholderTextColor="#94a3b8"
						value={emergencyContactPhone}
						onChangeText={setEmergencyContactPhone}
						keyboardType="phone-pad"
					/>
				</View>

				<View style={styles.inputWrapper}>
					<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.medicalDetailsNotesConstraints}</Text>
					<TextInput
						style={[styles.input, { color: theme.text, fontSize: textSize - 1, minHeight: 80, textAlignVertical: 'top' }]}
						placeholder={t.medicalDetailsNotesConstraints}
						placeholderTextColor="#94a3b8"
						value={medicalDetails}
						onChangeText={setMedicalDetails}
						multiline
					/>
				</View>

				<View style={styles.inputWrapper}>
					<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.requiredCertification}</Text>
					<View style={[styles.pickerWrap, { borderColor: theme.border }]}>
						<Picker
							enabled={!submitting && certCatalog.length > 0}
							selectedValue={selectedCertId}
							onValueChange={(value) => setSelectedCertId(String(value))}
							style={{ color: theme.text, fontSize: textSize - 1 }}
						>
							{certCatalog.length === 0 ? (
								<Picker.Item label={t.noCertTypesConfigured} value="" />
							) : (
								certCatalog.map((item) => (
									<Picker.Item key={item.id} label={item.name} value={item.id} />
								))
							)}
						</Picker>
					</View>
					{selectedCertId ? (
						<Text style={[styles.helperText, { color: theme.textDim, fontSize: textSize - 4 }]}>
							{certCatalog.find((item) => item.id === selectedCertId)?.description || t.certSharedWithVolunteers}
						</Text>
					) : null}
				</View>

				<View style={styles.inputWrapper}>
					<Text style={[styles.label, { color: theme.textDim, fontSize: textSize - 5 }]}>{t.instructions}</Text>
					<TextInput
						style={[styles.input, { color: theme.text, fontSize: textSize - 1, minHeight: 60, textAlignVertical: 'top' }]}
						placeholder={t.additionalInfoPlaceholder}
						placeholderTextColor="#94a3b8"
						value={instructions}
						onChangeText={setInstructions}
						multiline
					/>
				</View>

				<TouchableOpacity
					style={[
						styles.submitButton,
						{ borderColor: theme.primary, borderWidth: 2, backgroundColor: theme.surface },
						submitting && { opacity: 0.7, backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' }
					]}
					onPress={handleSubmit}
					disabled={submitting}
					activeOpacity={0.8}
				>
					<Text style={[styles.submitText, { color: submitting ? '#94B3B8' : theme.primary, fontSize: textSize }]}>
						{submitting ? t.processing : t.submitRequest}
					</Text>
					{!submitting && <Ionicons name="send-outline" size={18} color={theme.primary} style={{ marginLeft: 8 }} />}
				</TouchableOpacity>
			</View>
		</ScrollView>
	</KeyboardAvoidingView>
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
		backgroundColor: 'rgba(0,0,0,0.03)',
	},
	header: {
		marginTop: 100,
		marginBottom: 30,
		alignItems: 'center',
		paddingHorizontal: 20,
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
	subtitle: { fontSize: 14, fontWeight: '500', marginTop: 4, textAlign: 'center', paddingHorizontal: 20 },
	card: {
		marginHorizontal: 20,
		padding: 24,
		borderRadius: 32,
		marginBottom: 20,
	},
	cardHeading: {
		fontSize: 18,
		fontWeight: '800',
		marginBottom: 20,
	},
	inputWrapper: {
		marginBottom: 16,
	},
	label: {
		fontSize: 11,
		fontWeight: '800',
		marginBottom: 8,
		textTransform: 'uppercase',
		letterSpacing: 1,
	},
	datePicker: {
		flexDirection: 'row',
		alignItems: 'center',
		borderRadius: 16,
		paddingHorizontal: 16,
		paddingVertical: 14,
	},
	dateText: {
		fontSize: 15,
		fontWeight: '700',
	},
	timePicker: {
		flex: 1,
		flexDirection: 'row',
		alignItems: 'center',
		borderRadius: 16,
		paddingHorizontal: 12,
		paddingVertical: 14,
	},
	timeText: {
		fontSize: 14,
		fontWeight: '700',
	},
	formRow: {
		flexDirection: 'row',
	},
	input: {
		backgroundColor: '#F1F5F9',
		borderRadius: 16,
		paddingHorizontal: 16,
		paddingVertical: 14,
		fontSize: 15,
		fontWeight: '600',
	},
	pickerWrap: {
		backgroundColor: '#F1F5F9',
		borderRadius: 16,
		borderWidth: 1,
		overflow: 'hidden',
	},
	helperText: {
		marginTop: 8,
		fontSize: 12,
		fontWeight: '500',
	},
	submitButton: {
		flexDirection: 'row',
		justifyContent: 'center',
		alignItems: 'center',
		paddingVertical: 16,
		borderRadius: 18,
		marginTop: 10,
	},
	submitText: {
		fontWeight: '800',
		fontSize: 16,
	},
});
