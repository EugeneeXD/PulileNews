import React, { useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import AppHeader, { FLOATING_HEADER_OFFSET } from "../components/AppHeader.jsx";
import { View, ScrollView, TouchableOpacity, Text, TextInput, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomNavBar, { FLOATING_NAV_OFFSET } from "../components/BottomNavBar.jsx";
import { capturePhotoFromCamera, pickPhotoFromFile } from "../utils/cameraCapture.js";
import { getGeotag, getGeolocationErrorMessage, reverseGeocode } from "../services/geolocation.js";
import LocationPickerMap from "../components/LocationPickerMap.jsx";
import { isWithinPulilan, searchPlacesInPulilan } from "../utils/pulilanBoundary.js";

export default function Details({
	category,
	reportData,
	onChange,
	onContinue,
	onBack,
	onNavigate,
}) {
	const [geoLoading, setGeoLoading] = useState(false);
	const [geoError, setGeoError] = useState("");
	const [photoBusy, setPhotoBusy] = useState(false);
	const [placeQuery, setPlaceQuery] = useState("");
	const [placeResults, setPlaceResults] = useState([]);
	const [placeSearching, setPlaceSearching] = useState(false);
	const [placeSearched, setPlaceSearched] = useState(false);

	// Laging pinakabagong reportData para hindi ma-overwrite ng async updates.
	const dataRef = useRef(reportData);
	dataRef.current = reportData;

	const applyPhoto = (result) => {
		if (!result) return;
		onChange({
			...dataRef.current,
			imageFile: result.file,
			imagePreview: result.previewUrl,
		});
	};

	const handleTakePhoto = async () => {
		setPhotoBusy(true);
		setGeoError("");
		try {
			applyPhoto(await capturePhotoFromCamera());
		} catch (err) {
			setGeoError(err.message || "Hindi makuha ang litrato mula sa camera.");
		} finally {
			setPhotoBusy(false);
		}
	};

	const handleUploadPhoto = async () => {
		setPhotoBusy(true);
		setGeoError("");
		try {
			applyPhoto(await pickPhotoFromFile());
		} catch (err) {
			setGeoError(err.message || "Hindi ma-upload ang litrato.");
		} finally {
			setPhotoBusy(false);
		}
	};

	/** Pindot sa mapa (o drag ng pin) → i-save at hanapin ang pangalan ng lugar. */
	const handleMapSelect = async (latitude, longitude) => {
		setGeoError("");
		onChange({ ...dataRef.current, latitude, longitude, locationName: "" });
		const locationName = await reverseGeocode(latitude, longitude);
		onChange({ ...dataRef.current, locationName });
	};

	const handleUseCurrentLocation = async () => {
		setGeoLoading(true);
		setGeoError("");
		try {
			const { latitude, longitude, locationName } = await getGeotag();
			const inside = await isWithinPulilan(latitude, longitude);
			if (!inside) {
				setGeoError(
					"Ang kasalukuyan mong lokasyon ay wala sa loob ng bayan ng Pulilan. I-tap na lang sa mapa ang eksaktong lugar ng concern.",
				);
				return;
			}
			onChange({ ...dataRef.current, latitude, longitude, locationName });
		} catch (err) {
			setGeoError(getGeolocationErrorMessage(err));
		} finally {
			setGeoLoading(false);
		}
	};

	/** Maghanap ng lugar sa loob ng Pulilan at ipakita ang mga resulta. */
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
			setGeoError(err?.message || "Hindi makapaghanap ng lugar ngayon.");
		} finally {
			setPlaceSearching(false);
		}
	};

	/** Pinili ang lugar mula sa search results → i-pin sa mapa. */
	const handlePickPlace = (place) => {
		setPlaceResults([]);
		setPlaceSearched(false);
		setPlaceQuery(place.name);
		setGeoError("");
		onChange({
			...dataRef.current,
			latitude: place.latitude,
			longitude: place.longitude,
			locationName: place.name,
		});
	};

	const hasLocation = reportData.latitude != null && reportData.longitude != null;
	const canContinue = reportData.title.trim() && reportData.imageFile && hasLocation;

	const updateField = (field, value) => {
		onChange({ ...reportData, [field]: value });
	};

	function PhotoPreview({ uri }) {
		return (
			<img
				src={uri}
				alt="Concern photo"
				style={{
					width: "100%",
					height: 200,
					objectFit: "cover",
					borderRadius: 12,
					display: "block",
				}}
			/>
		);
	}

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<AppHeader variant="back" title="Report Details" onBack={onBack} />
			<ScrollView
				style={{ flex: 1, backgroundColor: "#FFFFFF" }}
				contentContainerStyle={{
					paddingTop: FLOATING_HEADER_OFFSET,
					paddingBottom: FLOATING_NAV_OFFSET,
				}}>
				<View style={{ backgroundColor: "#F4F7FC", paddingBottom: 32 }}>
					{/* Step indicator */}
					<View
						style={{
							flexDirection: "row",
							alignItems: "center",
							marginBottom: 16,
							marginHorizontal: 16,
						}}>
						<View
							style={{
								backgroundColor: "#E0E0E0",
								borderRadius: 33554400,
								paddingVertical: 6,
								paddingHorizontal: 12,
								marginRight: 8,
							}}>
							<Text style={{ color: "#546E7A", fontSize: 12 }}>1</Text>
						</View>
						<Text style={{ color: "#90A4AE", fontSize: 12, marginRight: 8 }}>Category</Text>
						<View style={{ height: 2, flex: 1, backgroundColor: "#004D99", marginRight: 8 }} />
						<LinearGradient
							colors={["#004D99", "#1565C0"]}
							style={{
								borderRadius: 33554400,
								paddingVertical: 6,
								paddingHorizontal: 12,
								marginRight: 8,
							}}>
							<Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "bold" }}>2</Text>
						</LinearGradient>
						<Text style={{ color: "#004D99", fontSize: 12, fontWeight: "bold", marginRight: 8 }}>
							Details
						</Text>
						<View style={{ height: 2, flex: 1, backgroundColor: "#E0E0E0", marginRight: 8 }} />
						<View
							style={{
								backgroundColor: "#E0E0E0",
								borderRadius: 33554400,
								paddingVertical: 6,
								paddingHorizontal: 12,
								marginRight: 8,
							}}>
							<Text style={{ color: "#546E7A", fontSize: 12 }}>3</Text>
						</View>
						<Text style={{ color: "#90A4AE", fontSize: 12 }}>Review</Text>
					</View>

					{/* Selected category */}
					<View
						style={{
							flexDirection: "row",
							alignItems: "center",
							backgroundColor: "#E3F2FD",
							borderColor: "#004D992E",
							borderRadius: 18,
							borderWidth: 1,
							paddingVertical: 14,
							paddingHorizontal: 21,
							marginBottom: 20,
							marginHorizontal: 16,
						}}>
						<Icon name={category.icon} size={24} color={category.iconColor} style={{ marginRight: 12 }} />
						<Text style={{ color: category.labelColor, fontSize: 13, fontWeight: "600", flex: 1 }}>
							{category.label}
						</Text>
						<Text style={{ color: "#90A4AE", fontSize: 11 }}>selected category</Text>
					</View>

					<View
						style={{
							backgroundColor: "#FFFFFF",
							borderRadius: 18,
							marginHorizontal: 16,
							paddingVertical: 20,
							paddingHorizontal: 21,
							shadowColor: "#004D991A",
							shadowOpacity: 0.1,
							shadowOffset: { width: 0, height: 4 },
							shadowRadius: 16,
							elevation: 16,
						}}>
						<Text style={{ color: "#004D99", fontSize: 17, fontWeight: "bold", marginBottom: 6 }}>
							Fill in the details
						</Text>
						<Text style={{ color: "#546E7A", fontSize: 13, marginBottom: 20 }}>
							Kunan o mag-upload ng litrato, tapos piliin sa mapa ang eksaktong lokasyon ng concern.
						</Text>

						{/* Report title */}
						<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "bold", marginBottom: 8 }}>
							Report Title
						</Text>
						<TextInput
							placeholder="e.g. Pothole on Main Street near Barangay Hall"
							placeholderTextColor="#90A4AE"
							value={reportData.title}
							onChangeText={(value) => updateField("title", value)}
							style={{
								backgroundColor: "#F4F7FC",
								borderColor: "#E0E0E0",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 14,
								paddingHorizontal: 17,
								marginBottom: 18,
								fontSize: 14,
								color: "#263238",
							}}
						/>

						{/* Description */}
						<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "bold", marginBottom: 8 }}>
							Description
						</Text>
						<TextInput
							placeholder="Describe the issue in detail..."
							placeholderTextColor="#90A4AE"
							value={reportData.description}
							onChangeText={(value) => updateField("description", value)}
							multiline
							style={{
								backgroundColor: "#F4F7FC",
								borderColor: "#E0E0E0",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 14,
								paddingHorizontal: 17,
								marginBottom: 18,
								minHeight: 100,
								textAlignVertical: "top",
								fontSize: 14,
								color: "#263238",
							}}
						/>

						{/* Photo upload */}
						<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "bold", marginBottom: 8 }}>
							Photo of Concern
						</Text>
						{reportData.imagePreview ? (
							<View style={{ marginBottom: 12 }}>
								<PhotoPreview uri={reportData.imagePreview} />
								<View style={{ position: "absolute", top: 8, right: 8, flexDirection: "row" }}>
									<TouchableOpacity
										onPress={handleTakePhoto}
										disabled={photoBusy}
										activeOpacity={0.85}
										style={{
											flexDirection: "row",
											alignItems: "center",
											backgroundColor: "#000000AA",
											borderRadius: 999,
											paddingVertical: 6,
											paddingHorizontal: 12,
											marginRight: 6,
										}}>
										<Icon name="photo_camera" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
										<Text style={{ color: "#FFFFFF", fontSize: 12 }}>Retake</Text>
									</TouchableOpacity>
									<TouchableOpacity
										onPress={handleUploadPhoto}
										disabled={photoBusy}
										activeOpacity={0.85}
										style={{
											flexDirection: "row",
											alignItems: "center",
											backgroundColor: "#000000AA",
											borderRadius: 999,
											paddingVertical: 6,
											paddingHorizontal: 12,
										}}>
										<Icon name="image" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
										<Text style={{ color: "#FFFFFF", fontSize: 12 }}>Change</Text>
									</TouchableOpacity>
								</View>
							</View>
						) : (
							<View style={{ flexDirection: "row", marginBottom: 12 }}>
								<TouchableOpacity
									onPress={handleTakePhoto}
									disabled={photoBusy}
									activeOpacity={0.85}
									style={{
										flex: 1,
										alignItems: "center",
										justifyContent: "center",
										backgroundColor: "#F4F7FC",
										borderColor: "#004D99",
										borderRadius: 12,
										borderWidth: 1,
										borderStyle: "dashed",
										paddingVertical: 24,
										marginRight: 10,
										opacity: photoBusy ? 0.6 : 1,
									}}>
									{photoBusy ? (
										<ActivityIndicator color="#004D99" style={{ marginBottom: 8 }} />
									) : (
										<Icon name="photo_camera" size={30} color="#004D99" style={{ marginBottom: 8 }} />
									)}
									<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "600" }}>Take a Picture</Text>
									<Text style={{ color: "#90A4AE", fontSize: 11, marginTop: 2 }}>Gamit ang camera</Text>
								</TouchableOpacity>
								<TouchableOpacity
									onPress={handleUploadPhoto}
									disabled={photoBusy}
									activeOpacity={0.85}
									style={{
										flex: 1,
										alignItems: "center",
										justifyContent: "center",
										backgroundColor: "#F4F7FC",
										borderColor: "#004D99",
										borderRadius: 12,
										borderWidth: 1,
										borderStyle: "dashed",
										paddingVertical: 24,
										opacity: photoBusy ? 0.6 : 1,
									}}>
									<Icon name="image" size={30} color="#004D99" style={{ marginBottom: 8 }} />
									<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "600" }}>Upload a Picture</Text>
									<Text style={{ color: "#90A4AE", fontSize: 11, marginTop: 2 }}>Mula sa gallery</Text>
								</TouchableOpacity>
							</View>
						)}

						{/* Location picker map (Pulilan, Bulacan lang) */}
						<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "bold", marginBottom: 4 }}>
							Saan ang concern?
						</Text>
						<Text style={{ color: "#90A4AE", fontSize: 12, marginBottom: 8 }}>
							Maghanap ng lugar o i-tap ang mapa. Sa loob lang ng asul na hangganan ng Pulilan pwedeng pumili.
						</Text>

						{/* Place search (Pulilan lang) */}
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#F4F7FC",
								borderColor: "#E0E0E0",
								borderRadius: 12,
								borderWidth: 1,
								paddingHorizontal: 12,
								marginBottom: 8,
							}}>
							<Icon name="search" size={18} color="#90A4AE" style={{ marginRight: 8 }} />
							<TextInput
								placeholder="Hanapin ang lugar (hal. Pulilan Public Market)"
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
								<ActivityIndicator color="#004D99" size="small" />
							) : (
								<TouchableOpacity onPress={handlePlaceSearch} activeOpacity={0.85} style={{ padding: 4 }}>
									<Text style={{ color: "#004D99", fontSize: 12, fontWeight: "600" }}>Hanapin</Text>
								</TouchableOpacity>
							)}
						</View>

						{/* Search results */}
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
								Walang nahanap na "{placeQuery.trim()}" sa loob ng Pulilan. Subukan ang ibang pangalan o i-tap na lang ang mapa.
							</Text>
						)}

						<View style={{ marginBottom: 10 }}>
							<LocationPickerMap
								latitude={reportData.latitude}
								longitude={reportData.longitude}
								onSelect={handleMapSelect}
								onOutOfBounds={() =>
									setGeoError("Sa loob lang ng bayan ng Pulilan pwedeng pumili ng lokasyon. Tingnan ang asul na hangganan sa mapa.")
								}
								height={240}
							/>
						</View>

						{/* Use my current location */}
						<TouchableOpacity
							onPress={handleUseCurrentLocation}
							disabled={geoLoading}
							activeOpacity={0.85}
							style={{
								flexDirection: "row",
								alignItems: "center",
								justifyContent: "center",
								backgroundColor: "#E3F2FD",
								borderColor: "#004D9933",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 12,
								marginBottom: 10,
								opacity: geoLoading ? 0.6 : 1,
							}}>
							{geoLoading ? (
								<ActivityIndicator color="#004D99" style={{ marginRight: 8 }} />
							) : (
								<Icon name="my_location" size={18} color="#004D99" style={{ marginRight: 8 }} />
							)}
							<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "600" }}>
								{geoLoading ? "Kinukuha ang lokasyon..." : "Use my current location"}
							</Text>
						</TouchableOpacity>

						{/* Selected location status */}
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: hasLocation ? "#E8F5E9" : "#F4F7FC",
								borderColor: hasLocation ? "#2E7D3233" : "#E0E0E0",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 12,
								paddingHorizontal: 14,
								marginBottom: 6,
							}}>
							<Icon
								name={hasLocation ? "place" : "location_searching"}
								size={20}
								color={hasLocation ? "#2E7D32" : "#004D99"}
								style={{ marginRight: 10 }}
							/>
							<View style={{ flex: 1 }}>
								{hasLocation ? (
									<>
										<Text style={{ color: "#2E7D32", fontSize: 13, fontWeight: "600" }}>
											{reportData.locationName || "Hinahanap ang pangalan ng lugar..."}
										</Text>
										<Text style={{ color: "#90A4AE", fontSize: 11 }}>
											{`${reportData.latitude.toFixed(5)}, ${reportData.longitude.toFixed(5)}`}
										</Text>
									</>
								) : (
									<Text style={{ color: "#546E7A", fontSize: 13 }}>
										Wala pang napipiling lokasyon. I-tap ang mapa o gamitin ang current location.
									</Text>
								)}
							</View>
						</View>
						{geoError ? (
							<Text style={{ color: "#E53935", fontSize: 12, marginBottom: 12 }}>{geoError}</Text>
						) : (
							<View style={{ marginBottom: 12 }} />
						)}

						<TouchableOpacity
							onPress={onContinue}
							disabled={!canContinue}
							activeOpacity={0.85}
							style={{ opacity: canContinue ? 1 : 0.5 }}>
							<LinearGradient
								colors={["#004D99", "#1565C0"]}
								style={{
									borderRadius: 14,
									paddingVertical: 14,
									alignItems: "center",
								}}>
								<Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "bold" }}>
									Continue to Review
								</Text>
							</LinearGradient>
						</TouchableOpacity>
						{!canContinue && (
							<Text style={{ color: "#90A4AE", fontSize: 11, textAlign: "center", marginTop: 8 }}>
								Kailangan ng title, photo, at lokasyon sa mapa bago magpatuloy.
							</Text>
						)}
					</View>
				</View>
			</ScrollView>
			<BottomNavBar activeTab="report" onTabPress={onNavigate} />
		</SafeAreaView>
	);
}
