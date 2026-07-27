import React, { useCallback, useEffect, useState } from "react";
import { View, TouchableOpacity, Text, TextInput, Image, ActivityIndicator, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Icon from "../components/Icon.jsx";
import AdminSidebar from "./AdminSidebar.jsx";
import AdminHeader from "./AdminHeader.jsx";
import LocationPickerMap from "../components/LocationPickerMap.jsx";
import {
	listCommunityEvents,
	createCommunityEvent,
	deleteCommunityEvent,
	listEventRegistrations,
	countRegistrationsByEvent,
	subscribeToCommunityEvents,
} from "../supabase/communityEvents.js";
import { uploadConcernImage } from "../supabase/concerns.js";
import { pickPhotoFromFile } from "../utils/cameraCapture.js";
import { getGeotag, getGeolocationErrorMessage, reverseGeocode } from "../services/geolocation.js";
import { isWithinPulilan, searchPlacesInPulilan } from "../utils/pulilanBoundary.js";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import { timeAgo } from "../utils/timeAgo.js";

const CARD_SHADOW = {
	backgroundColor: "#FFFFFF",
	borderRadius: 16,
	shadowColor: "#1565C012",
	shadowOpacity: 0.1,
	shadowOffset: { width: 0, height: 2 },
	shadowRadius: 8,
	elevation: 8,
};

const CATEGORIES = [
	{ id: "Leadership", label: "Leadership", color: "#1565C0", bg: "#E3F2FD" },
	{ id: "Workshop", label: "Workshop", color: "#6A1B9A", bg: "#EDE7F6" },
	{ id: "Training", label: "Training", color: "#2E7D32", bg: "#E8F5E9" },
	{ id: "Celebration", label: "Celebration", color: "#F57F17", bg: "#FFF9C4" },
];

function categoryMeta(id) {
	return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

/** Today's date as YYYY-MM-DD (local). */
function todayIso() {
	const d = new Date();
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${y}-${m}-${day}`;
}

/** YYYY-MM-DD → "Aug 16, 2026" */
function formatDisplayDate(isoDate) {
	const d = new Date(`${isoDate}T12:00:00`);
	if (Number.isNaN(d.getTime())) return isoDate;
	return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** HH:mm → "9:00 AM" */
function formatDisplayTime(hhmm) {
	const [hRaw, mRaw] = (hhmm || "").split(":");
	const h = Number(hRaw);
	const m = Number(mRaw);
	if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
	const ampm = h >= 12 ? "PM" : "AM";
	const h12 = h % 12 || 12;
	return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

const pickerStyle = {
	width: "100%",
	boxSizing: "border-box",
	backgroundColor: "#F4F7FC",
	border: "1px solid #E0E0E0",
	borderRadius: 12,
	padding: "12px 14px",
	fontSize: 13,
	color: "#263238",
	fontFamily: "inherit",
	outline: "none",
};

function FieldError({ message }) {
	if (!message) return null;
	return <Text style={{ color: "#E53935", fontSize: 11, marginTop: 4, marginBottom: 2 }}>{message}</Text>;
}

/** Modal: detalye ng event + listahan ng mga nag-register. */
function EventRegistrantsModal({ event, registrants, loading, onClose }) {
	if (!event) return null;
	const hasMap = event.latitude != null && event.longitude != null;

	return (
		<View
			style={{
				position: "fixed",
				top: 0,
				left: 0,
				right: 0,
				bottom: 0,
				backgroundColor: "rgba(13, 27, 62, 0.55)",
				zIndex: 300,
				alignItems: "center",
				justifyContent: "center",
				padding: 20,
			}}>
			<TouchableOpacity
				activeOpacity={1}
				onPress={onClose}
				style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
			/>
			<View
				style={{
					width: "100%",
					maxWidth: 560,
					maxHeight: "90vh",
					backgroundColor: "#FFFFFF",
					borderRadius: 18,
					overflow: "hidden",
					zIndex: 301,
				}}>
				<View
					style={{
						flexDirection: "row",
						alignItems: "center",
						paddingVertical: 12,
						paddingHorizontal: 16,
						borderBottomWidth: 1,
						borderBottomColor: "#F0F3F7",
					}}>
					<View style={{ flex: 1 }}>
						<Text numberOfLines={1} style={{ color: "#1A237E", fontSize: 15, fontWeight: "bold" }}>
							{event.title}
						</Text>
						<Text style={{ color: "#90A4AE", fontSize: 11 }}>
							{event.event_date}
							{event.event_time ? ` · ${event.event_time}` : ""}
						</Text>
					</View>
					<TouchableOpacity onPress={onClose} activeOpacity={0.85} style={{ padding: 4 }}>
						<Icon name="close" size={20} color="#546E7A" />
					</TouchableOpacity>
				</View>

				<ScrollView style={{ maxHeight: "80vh" }}>
					<View style={{ padding: 16 }}>
						{event.location ? (
							<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
								<Icon name="place" size={16} color="#E53935" style={{ marginRight: 6 }} />
								<Text style={{ color: "#546E7A", fontSize: 13, flex: 1 }}>{event.location}</Text>
							</View>
						) : null}
						{hasMap ? (
							<View style={{ marginBottom: 16 }}>
								<LocationPickerMap
									latitude={event.latitude}
									longitude={event.longitude}
									selectable={false}
									height={180}
								/>
							</View>
						) : null}

						<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
							<Icon name="how_to_reg" size={18} color="#1565C0" style={{ marginRight: 8 }} />
							<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold", flex: 1 }}>
								Mga Nag-register ({registrants.length})
							</Text>
						</View>

						{loading ? (
							<View style={{ alignItems: "center", paddingVertical: 30 }}>
								<ActivityIndicator color="#1565C0" />
							</View>
						) : registrants.length ? (
							registrants.map((reg, index) => (
								<View
									key={reg.id}
									style={{
										flexDirection: "row",
										alignItems: "center",
										paddingVertical: 10,
										borderTopWidth: index === 0 ? 0 : 1,
										borderTopColor: "#F0F3F7",
									}}>
									<Text style={{ color: "#90A4AE", fontSize: 12, width: 24 }}>{index + 1}.</Text>
									<ProfileAvatar uri={reg.user_photo} name={reg.user_name || "User"} size={36} />
									<View style={{ flex: 1, marginLeft: 10 }}>
										<Text style={{ color: "#263238", fontSize: 13, fontWeight: "600" }}>
											{reg.user_name || "User"}
										</Text>
										{reg.user_email ? (
											<Text style={{ color: "#90A4AE", fontSize: 11 }}>{reg.user_email}</Text>
										) : null}
										<Text style={{ color: "#B0BEC5", fontSize: 10 }}>{timeAgo(reg.created_at)}</Text>
									</View>
								</View>
							))
						) : (
							<View
								style={{
									backgroundColor: "#F4F7FC",
									borderRadius: 12,
									padding: 20,
									alignItems: "center",
								}}>
								<Icon name="group" size={28} color="#B0BEC5" style={{ marginBottom: 8 }} />
								<Text style={{ color: "#546E7A", fontSize: 13 }}>Wala pang nag-register</Text>
							</View>
						)}
					</View>
				</ScrollView>
			</View>
		</View>
	);
}

export default function AdminCommunity({ onNavigate }) {
	const [events, setEvents] = useState([]);
	const [regCounts, setRegCounts] = useState(new Map());
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [success, setSuccess] = useState("");
	const [fieldErrors, setFieldErrors] = useState({});
	const [selectedEvent, setSelectedEvent] = useState(null);
	const [registrants, setRegistrants] = useState([]);
	const [regsLoading, setRegsLoading] = useState(false);

	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [category, setCategory] = useState("Leadership");
	const [eventDate, setEventDate] = useState("");
	const [startTime, setStartTime] = useState("");
	const [endTime, setEndTime] = useState("");
	const [location, setLocation] = useState("");
	const [latitude, setLatitude] = useState(null);
	const [longitude, setLongitude] = useState(null);
	const [placeQuery, setPlaceQuery] = useState("");
	const [placeResults, setPlaceResults] = useState([]);
	const [placeSearching, setPlaceSearching] = useState(false);
	const [placeSearched, setPlaceSearched] = useState(false);
	const [geoLoading, setGeoLoading] = useState(false);
	const [geoError, setGeoError] = useState("");
	const [imageFile, setImageFile] = useState(null);
	const [imagePreview, setImagePreview] = useState(null);
	const [posting, setPosting] = useState(false);
	const [busyId, setBusyId] = useState(null);

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const rows = await listCommunityEvents({ limit: 100 });
			setEvents(rows);
			if (rows.length) {
				const counts = await countRegistrationsByEvent(rows.map((r) => r.id));
				setRegCounts(counts);
			} else {
				setRegCounts(new Map());
			}
		} catch (err) {
			setError(err?.message || "Hindi makuha ang mga events mula sa Supabase.");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	useEffect(() => {
		return subscribeToCommunityEvents({
			onInsert: (row) => {
				if (!row?.id) return;
				setEvents((prev) => {
					if (prev.some((e) => e.id === row.id)) return prev;
					return [row, ...prev];
				});
			},
			onUpdate: (row) => {
				if (!row?.id) return;
				setEvents((prev) => prev.map((e) => (e.id === row.id ? { ...e, ...row } : e)));
				setSelectedEvent((prev) => (prev?.id === row.id ? { ...prev, ...row } : prev));
			},
			onDelete: (row) => {
				if (!row?.id) return;
				setEvents((prev) => prev.filter((e) => e.id !== row.id));
				setSelectedEvent((prev) => (prev?.id === row.id ? null : prev));
			},
		});
	}, []);

	const openEventRegistrants = async (event) => {
		setSelectedEvent(event);
		setRegsLoading(true);
		setRegistrants([]);
		try {
			const rows = await listEventRegistrations(event.id);
			setRegistrants(rows);
		} catch (err) {
			setError(err?.message || "Hindi makuha ang listahan ng registrants.");
		} finally {
			setRegsLoading(false);
		}
	};

	const handlePickImage = async () => {
		try {
			const result = await pickPhotoFromFile();
			if (!result) return;
			setImageFile(result.file);
			setImagePreview(result.previewUrl);
		} catch (err) {
			setError(err?.message || "Hindi ma-upload ang litrato.");
		}
	};

	const resetForm = () => {
		setTitle("");
		setDescription("");
		setCategory("Leadership");
		setEventDate("");
		setStartTime("");
		setEndTime("");
		setLocation("");
		setLatitude(null);
		setLongitude(null);
		setPlaceQuery("");
		setPlaceResults([]);
		setPlaceSearched(false);
		setGeoError("");
		setImageFile(null);
		setImagePreview(null);
		setFieldErrors({});
	};

	const handleMapSelect = async (lat, lng) => {
		setGeoError("");
		setLatitude(lat);
		setLongitude(lng);
		setLocation("");
		if (fieldErrors.location) setFieldErrors((e) => ({ ...e, location: undefined }));
		const name = await reverseGeocode(lat, lng);
		setLocation(name);
		setPlaceQuery(name);
	};

	const handleUseCurrentLocation = async () => {
		setGeoLoading(true);
		setGeoError("");
		try {
			const { latitude: lat, longitude: lng, locationName } = await getGeotag();
			const inside = await isWithinPulilan(lat, lng);
			if (!inside) {
				setGeoError("Ang kasalukuyan mong lokasyon ay wala sa loob ng Pulilan. I-tap na lang sa mapa.");
				return;
			}
			setLatitude(lat);
			setLongitude(lng);
			setLocation(locationName);
			setPlaceQuery(locationName);
			if (fieldErrors.location) setFieldErrors((e) => ({ ...e, location: undefined }));
		} catch (err) {
			setGeoError(getGeolocationErrorMessage(err));
		} finally {
			setGeoLoading(false);
		}
	};

	const handlePlaceSearch = async () => {
		const query = placeQuery.trim();
		if (!query) return;
		setPlaceSearching(true);
		setPlaceSearched(false);
		setGeoError("");
		try {
			const results = await searchPlacesInPulilan(query);
			setPlaceResults(results);
			setPlaceSearched(true);
		} catch (err) {
			setGeoError(err?.message || "Hindi makapaghanap ng lugar.");
		} finally {
			setPlaceSearching(false);
		}
	};

	const handlePickPlace = (place) => {
		setPlaceResults([]);
		setPlaceSearched(false);
		setPlaceQuery(place.name);
		setLocation(place.name);
		setLatitude(place.latitude);
		setLongitude(place.longitude);
		setGeoError("");
		if (fieldErrors.location) setFieldErrors((e) => ({ ...e, location: undefined }));
	};

	/** Validate form fields; returns { ok, errors, payload }. */
	const validateForm = () => {
		const errors = {};
		const trimmedTitle = title.trim();
		const today = todayIso();

		if (!trimmedTitle) errors.title = "Kailangan ng title ng event.";
		else if (trimmedTitle.length < 5) errors.title = "Dapat hindi bababa sa 5 characters ang title.";

		if (!eventDate) errors.eventDate = "Pumili ng petsa ng event.";
		else if (eventDate < today) errors.eventDate = "Hindi pwedeng petsa sa nakaraan. Pumili ng ngayon o hinaharap.";

		if (!startTime) errors.startTime = "Pumili ng start time.";
		if (!endTime) errors.endTime = "Pumili ng end time.";
		if (startTime && endTime && endTime <= startTime) {
			errors.endTime = "Dapat mas late ang end time kaysa sa start time.";
		}

		if (latitude == null || longitude == null) {
			errors.location = "Pumili ng lokasyon sa mapa (search, tap, o current location).";
		}

		const ok = Object.keys(errors).length === 0;
		const payload = ok
			? {
					title: trimmedTitle,
					description: description.trim() || null,
					category,
					eventDate: formatDisplayDate(eventDate),
					eventTime: `${formatDisplayTime(startTime)} - ${formatDisplayTime(endTime)}`,
					location: location.trim() || "Pulilan, Bulacan",
					latitude,
					longitude,
				}
			: null;

		return { ok, errors, payload };
	};

	const handlePost = async () => {
		const { ok, errors, payload } = validateForm();
		setFieldErrors(errors);
		if (!ok) {
			setError("May kulang o mali sa form. Tingnan ang mga naka-red na field.");
			setSuccess("");
			return;
		}

		setPosting(true);
		setError(null);
		setSuccess("");
		try {
			let imageUrl = null;
			if (imageFile) {
				imageUrl = await uploadConcernImage(imageFile, "admin-events");
			}
			const created = await createCommunityEvent({
				...payload,
				imageUrl,
				ctaLabel: "Register Now",
				isPrimary: true,
			});
			setEvents((prev) => [created, ...prev]);
			resetForm();
			const notified = created._notifiedCount ?? 0;
			setSuccess(
				notified > 0
					? `Na-post ang event! ${notified} user(s) ang nabigyan ng notification.`
					: "Na-post ang event. Walang registered user pa — mag-login muna ang users.",
			);
		} catch (err) {
			setError(err?.message || "Hindi ma-post ang event.");
		} finally {
			setPosting(false);
		}
	};

	const handleDelete = async (event) => {
		if (typeof window !== "undefined" && !window.confirm(`Delete "${event.title}"?`)) return;
		setBusyId(event.id);
		try {
			await deleteCommunityEvent(event.id);
			setEvents((prev) => prev.filter((e) => e.id !== event.id));
		} catch (err) {
			setError(err?.message || "Hindi ma-delete ang event.");
		} finally {
			setBusyId(null);
		}
	};

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
				<View style={{ flexDirection: "row", alignItems: "stretch", backgroundColor: "#F4F7FC", minHeight: "100vh" }}>
					<AdminSidebar activeItem="community" onNavigate={onNavigate} />
					<View style={{ flex: 1 }}>
						<AdminHeader
							title="Community Events"
							subtitle="Mag-post ng leadership at community events para sa users"
							onNavigate={onNavigate}
						/>

						{error ? (
							<View
								style={{
									backgroundColor: "#FFEBEE",
									borderColor: "#E5393533",
									borderWidth: 1,
									borderRadius: 12,
									padding: 14,
									marginHorizontal: 24,
									marginBottom: 14,
								}}>
								<Text style={{ color: "#C62828", fontSize: 12 }}>{error}</Text>
							</View>
						) : null}
						{success ? (
							<View
								style={{
									backgroundColor: "#E8F5E9",
									borderColor: "#2E7D3233",
									borderWidth: 1,
									borderRadius: 12,
									padding: 14,
									marginHorizontal: 24,
									marginBottom: 14,
								}}>
								<Text style={{ color: "#2E7D32", fontSize: 12 }}>{success}</Text>
							</View>
						) : null}

						{/* Compose form */}
						<View style={{ ...CARD_SHADOW, marginHorizontal: 24, marginBottom: 20, padding: 18 }}>
							<Text style={{ color: "#1A237E", fontSize: 15, fontWeight: "bold", marginBottom: 12 }}>
								Gumawa ng Leadership / Community Event
							</Text>

							<TextInput
								value={title}
								onChangeText={(v) => {
									setTitle(v);
									if (fieldErrors.title) setFieldErrors((e) => ({ ...e, title: undefined }));
								}}
								placeholder="Title (hal. Youth Leadership Training 2026)"
								placeholderTextColor="#90A4AE"
								style={{
									backgroundColor: "#F4F7FC",
									borderColor: fieldErrors.title ? "#E53935" : "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 12,
									paddingHorizontal: 14,
									fontSize: 14,
									color: "#263238",
									marginBottom: fieldErrors.title ? 0 : 10,
								}}
							/>
							<FieldError message={fieldErrors.title} />
							{fieldErrors.title ? <View style={{ marginBottom: 8 }} /> : null}

							<TextInput
								value={description}
								onChangeText={setDescription}
								placeholder="Detalye ng event (optional)..."
								placeholderTextColor="#90A4AE"
								multiline
								style={{
									backgroundColor: "#F4F7FC",
									borderColor: "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 12,
									paddingHorizontal: 14,
									fontSize: 14,
									color: "#263238",
									minHeight: 70,
									textAlignVertical: "top",
									marginBottom: 12,
								}}
							/>

							{/* Category chips */}
							<View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
								<Text style={{ color: "#546E7A", fontSize: 12, marginRight: 10, marginBottom: 6 }}>Category:</Text>
								{CATEGORIES.map((cat) => {
									const active = category === cat.id;
									return (
										<TouchableOpacity
											key={cat.id}
											onPress={() => setCategory(cat.id)}
											activeOpacity={0.85}
											style={{
												backgroundColor: active ? cat.bg : "#FFFFFF",
												borderColor: active ? cat.color : "#E0E0E0",
												borderRadius: 999,
												borderWidth: 1,
												paddingVertical: 6,
												paddingHorizontal: 12,
												marginRight: 6,
												marginBottom: 6,
											}}>
											<Text style={{ color: active ? cat.color : "#546E7A", fontSize: 12, fontWeight: active ? "600" : "400" }}>
												{cat.label}
											</Text>
										</TouchableOpacity>
									);
								})}
							</View>

							{/* Date picker */}
							<Text style={{ color: "#546E7A", fontSize: 12, fontWeight: "600", marginBottom: 6 }}>Petsa</Text>
							<View style={{ marginBottom: fieldErrors.eventDate ? 0 : 12 }}>
								<input
									type="date"
									value={eventDate}
									min={todayIso()}
									onChange={(e) => {
										setEventDate(e.target.value);
										if (fieldErrors.eventDate) setFieldErrors((err) => ({ ...err, eventDate: undefined }));
									}}
									style={{
										...pickerStyle,
										borderColor: fieldErrors.eventDate ? "#E53935" : "#E0E0E0",
									}}
								/>
								<FieldError message={fieldErrors.eventDate} />
							</View>

							{/* Time pickers */}
							<Text style={{ color: "#546E7A", fontSize: 12, fontWeight: "600", marginBottom: 6 }}>Oras</Text>
							<View style={{ flexDirection: "row", marginBottom: 4 }}>
								<View style={{ flex: 1, marginRight: 8 }}>
									<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 4 }}>Start</Text>
									<input
										type="time"
										value={startTime}
										onChange={(e) => {
											setStartTime(e.target.value);
											if (fieldErrors.startTime) setFieldErrors((err) => ({ ...err, startTime: undefined }));
										}}
										style={{
											...pickerStyle,
											borderColor: fieldErrors.startTime ? "#E53935" : "#E0E0E0",
										}}
									/>
									<FieldError message={fieldErrors.startTime} />
								</View>
								<View style={{ flex: 1 }}>
									<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 4 }}>End</Text>
									<input
										type="time"
										value={endTime}
										min={startTime || undefined}
										onChange={(e) => {
											setEndTime(e.target.value);
											if (fieldErrors.endTime) setFieldErrors((err) => ({ ...err, endTime: undefined }));
										}}
										style={{
											...pickerStyle,
											borderColor: fieldErrors.endTime ? "#E53935" : "#E0E0E0",
										}}
									/>
									<FieldError message={fieldErrors.endTime} />
								</View>
							</View>
							{startTime && endTime && endTime > startTime ? (
								<Text style={{ color: "#1565C0", fontSize: 11, marginBottom: 12 }}>
									{`${formatDisplayTime(startTime)} - ${formatDisplayTime(endTime)}`}
									{eventDate ? ` · ${formatDisplayDate(eventDate)}` : ""}
								</Text>
							) : (
								<View style={{ marginBottom: 12 }} />
							)}

							{/* Location map picker (Pulilan lang) */}
							<Text style={{ color: "#546E7A", fontSize: 12, fontWeight: "600", marginBottom: 4 }}>Lokasyon</Text>
							<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 8 }}>
								Maghanap o i-tap ang mapa. Sa loob lang ng Pulilan pwedeng pumili.
							</Text>

							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#F4F7FC",
									borderColor: fieldErrors.location ? "#E53935" : "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingHorizontal: 12,
									marginBottom: 8,
								}}>
								<Icon name="search" size={18} color="#90A4AE" style={{ marginRight: 8 }} />
								<TextInput
									placeholder="Hanapin (hal. Municipal Hall)"
									placeholderTextColor="#90A4AE"
									value={placeQuery}
									onChangeText={(value) => {
										setPlaceQuery(value);
										if (!value.trim()) {
											setPlaceResults([]);
											setPlaceSearched(false);
										}
									}}
									onSubmitEditing={handlePlaceSearch}
									returnKeyType="search"
									style={{ flex: 1, paddingVertical: 12, fontSize: 13, color: "#263238", outlineStyle: "none" }}
								/>
								{placeSearching ? (
									<ActivityIndicator color="#1565C0" size="small" />
								) : (
									<TouchableOpacity onPress={handlePlaceSearch} activeOpacity={0.85} style={{ padding: 4 }}>
										<Text style={{ color: "#1565C0", fontSize: 12, fontWeight: "600" }}>Hanapin</Text>
									</TouchableOpacity>
								)}
							</View>

							{placeResults.length > 0 && (
								<View
									style={{
										backgroundColor: "#FFFFFF",
										borderColor: "#E0E0E0",
										borderRadius: 12,
										borderWidth: 1,
										marginBottom: 8,
										overflow: "hidden",
									}}>
									{placeResults.map((place, index) => (
										<TouchableOpacity
											key={place.id}
											onPress={() => handlePickPlace(place)}
											activeOpacity={0.85}
											style={{
												flexDirection: "row",
												alignItems: "center",
												paddingVertical: 11,
												paddingHorizontal: 12,
												borderTopWidth: index === 0 ? 0 : 1,
												borderTopColor: "#F0F3F7",
											}}>
											<Icon name="place" size={16} color="#E53935" style={{ marginRight: 8 }} />
											<Text numberOfLines={1} style={{ flex: 1, color: "#37474F", fontSize: 13 }}>
												{place.name}
											</Text>
										</TouchableOpacity>
									))}
								</View>
							)}
							{placeSearched && !placeResults.length && (
								<Text style={{ color: "#90A4AE", fontSize: 12, marginBottom: 8 }}>
									Walang nahanap sa loob ng Pulilan. I-tap na lang ang mapa.
								</Text>
							)}

							<View style={{ marginBottom: 10 }}>
								<LocationPickerMap
									latitude={latitude}
									longitude={longitude}
									onSelect={handleMapSelect}
									onOutOfBounds={() =>
										setGeoError("Sa loob lang ng bayan ng Pulilan pwedeng pumili. Tingnan ang asul na hangganan.")
									}
									height={220}
								/>
							</View>

							<TouchableOpacity
								onPress={handleUseCurrentLocation}
								disabled={geoLoading}
								activeOpacity={0.85}
								style={{
									flexDirection: "row",
									alignItems: "center",
									justifyContent: "center",
									backgroundColor: "#E3F2FD",
									borderColor: "#1565C033",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 11,
									marginBottom: 8,
									opacity: geoLoading ? 0.6 : 1,
								}}>
								{geoLoading ? (
									<ActivityIndicator color="#1565C0" style={{ marginRight: 8 }} />
								) : (
									<Icon name="my_location" size={18} color="#1565C0" style={{ marginRight: 8 }} />
								)}
								<Text style={{ color: "#1565C0", fontSize: 13, fontWeight: "600" }}>
									{geoLoading ? "Kinukuha ang lokasyon..." : "Use my current location"}
								</Text>
							</TouchableOpacity>

							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: latitude != null ? "#E8F5E9" : "#F4F7FC",
									borderColor: fieldErrors.location ? "#E53935" : latitude != null ? "#2E7D3233" : "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 10,
									paddingHorizontal: 12,
									marginBottom: 4,
								}}>
								<Icon
									name={latitude != null ? "place" : "location_searching"}
									size={18}
									color={latitude != null ? "#2E7D32" : "#1565C0"}
									style={{ marginRight: 8 }}
								/>
								<View style={{ flex: 1 }}>
									{latitude != null ? (
										<>
											<Text style={{ color: "#2E7D32", fontSize: 12, fontWeight: "600" }}>
												{location || "Napong lokasyon"}
											</Text>
											<Text style={{ color: "#90A4AE", fontSize: 11 }}>
												{`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`}
											</Text>
										</>
									) : (
										<Text style={{ color: "#546E7A", fontSize: 12 }}>
											Wala pang napipiling lokasyon sa mapa.
										</Text>
									)}
								</View>
							</View>
							<FieldError message={fieldErrors.location || geoError} />
							<View style={{ marginBottom: 12 }} />

							{/* Photo */}
							{imagePreview ? (
								<View style={{ marginBottom: 12 }}>
									<img
										src={imagePreview}
										alt="Event"
										style={{ width: "100%", height: 160, objectFit: "cover", borderRadius: 12, display: "block" }}
									/>
									<TouchableOpacity
										onPress={() => {
											setImageFile(null);
											setImagePreview(null);
										}}
										activeOpacity={0.85}
										style={{
											position: "absolute",
											top: 8,
											right: 8,
											backgroundColor: "#000000AA",
											borderRadius: 999,
											padding: 6,
										}}>
										<Icon name="close" size={16} color="#FFFFFF" />
									</TouchableOpacity>
								</View>
							) : (
								<TouchableOpacity
									onPress={handlePickImage}
									activeOpacity={0.85}
									style={{
										flexDirection: "row",
										alignItems: "center",
										justifyContent: "center",
										backgroundColor: "#F4F7FC",
										borderColor: "#1565C0",
										borderRadius: 12,
										borderWidth: 1,
										borderStyle: "dashed",
										paddingVertical: 14,
										marginBottom: 12,
									}}>
									<Icon name="image" size={20} color="#1565C0" style={{ marginRight: 8 }} />
									<Text style={{ color: "#1565C0", fontSize: 13, fontWeight: "600" }}>
										Maglagay ng cover photo (optional)
									</Text>
								</TouchableOpacity>
							)}

							<TouchableOpacity
								onPress={handlePost}
								disabled={posting}
								activeOpacity={0.85}
								style={{ opacity: posting ? 0.6 : 1 }}>
								<LinearGradient
									start={{ x: 0, y: 0 }}
									end={{ x: 0, y: 1 }}
									colors={["#1565C0", "#42A5F5"]}
									style={{
										flexDirection: "row",
										alignItems: "center",
										justifyContent: "center",
										borderRadius: 12,
										paddingVertical: 13,
									}}>
									{posting ? (
										<ActivityIndicator color="#FFFFFF" style={{ marginRight: 8 }} />
									) : (
										<Icon name="event" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
									)}
									<Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "bold" }}>
										{posting ? "Pino-post..." : "I-post ang Event"}
									</Text>
								</LinearGradient>
							</TouchableOpacity>
						</View>

						{/* Events list */}
						<View style={{ flexDirection: "row", alignItems: "center", marginHorizontal: 24, marginBottom: 10 }}>
							<Text style={{ flex: 1, color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>
								Mga Na-post na Events ({events.length})
							</Text>
							<TouchableOpacity onPress={load} activeOpacity={0.85} style={{ padding: 4 }}>
								<Icon name="refresh" size={18} color="#1565C0" />
							</TouchableOpacity>
						</View>

						{loading && !events.length ? (
							<View style={{ alignItems: "center", paddingVertical: 40 }}>
								<ActivityIndicator size="large" color="#1565C0" />
							</View>
						) : events.length ? (
							<View style={{ marginHorizontal: 24, paddingBottom: 24 }}>
								{events.map((event) => {
									const cat = categoryMeta(event.category);
									const count = regCounts.get(event.id) || 0;
									return (
										<TouchableOpacity
											key={event.id}
											activeOpacity={0.9}
											onPress={() => openEventRegistrants(event)}
											style={{
												...CARD_SHADOW,
												flexDirection: "row",
												padding: 12,
												marginBottom: 10,
												borderColor: "#E8EEF7",
												borderWidth: 1,
											}}>
											{event.image_url ? (
												<Image
													source={{ uri: event.image_url }}
													resizeMode="cover"
													style={{ width: 90, height: 74, borderRadius: 10, marginRight: 12 }}
												/>
											) : (
												<View
													style={{
														width: 90,
														height: 74,
														borderRadius: 10,
														marginRight: 12,
														backgroundColor: "#E3F2FD",
														alignItems: "center",
														justifyContent: "center",
													}}>
													<Icon name="event" size={26} color="#1565C0" />
												</View>
											)}
											<View style={{ flex: 1 }}>
												<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 3 }}>
													<View
														style={{
															backgroundColor: cat.bg,
															borderRadius: 999,
															paddingVertical: 2,
															paddingHorizontal: 8,
															marginRight: 8,
														}}>
														<Text style={{ color: cat.color, fontSize: 10, fontWeight: "bold" }}>{cat.label}</Text>
													</View>
													<Text style={{ color: "#90A4AE", fontSize: 11 }}>{timeAgo(event.created_at)}</Text>
												</View>
												<Text numberOfLines={1} style={{ color: "#1A237E", fontSize: 13, fontWeight: "600" }}>
													{event.title}
												</Text>
												<Text numberOfLines={1} style={{ color: "#546E7A", fontSize: 12, marginTop: 2 }}>
													{event.event_date}
													{event.event_time ? ` · ${event.event_time}` : ""}
												</Text>
												<View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
													<Icon name="how_to_reg" size={14} color="#1565C0" style={{ marginRight: 5 }} />
													<Text style={{ color: "#1565C0", fontSize: 11, fontWeight: "600" }}>
														{count} registered · View list
													</Text>
												</View>
											</View>
											<TouchableOpacity
												disabled={busyId === event.id}
												onPress={(e) => {
													e?.stopPropagation?.();
													handleDelete(event);
												}}
												activeOpacity={0.85}
												style={{
													alignSelf: "flex-start",
													backgroundColor: "#FFEBEE",
													borderRadius: 8,
													padding: 6,
													marginLeft: 10,
												}}>
												{busyId === event.id ? (
													<ActivityIndicator size="small" color="#E53935" />
												) : (
													<Icon name="delete_outline" size={16} color="#E53935" />
												)}
											</TouchableOpacity>
										</TouchableOpacity>
									);
								})}
							</View>
						) : (
							<View style={{ ...CARD_SHADOW, alignItems: "center", paddingVertical: 40, marginHorizontal: 24, marginBottom: 24 }}>
								<Icon name="event" size={36} color="#B0BEC5" style={{ marginBottom: 10 }} />
								<Text style={{ color: "#546E7A", fontSize: 13, fontWeight: "600" }}>Wala pang na-post na event</Text>
								<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 3 }}>
									Gamitin ang form sa taas para mag-post ng leadership event.
								</Text>
							</View>
						)}
					</View>
				</View>
			</View>

			{selectedEvent ? (
				<EventRegistrantsModal
					event={selectedEvent}
					registrants={registrants}
					loading={regsLoading}
					onClose={() => {
						setSelectedEvent(null);
						setRegistrants([]);
						load();
					}}
				/>
			) : null}
		</SafeAreaView>
	);
}
