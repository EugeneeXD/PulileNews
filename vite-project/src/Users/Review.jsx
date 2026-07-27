import React, { useState } from "react";
import Icon from "../components/Icon.jsx";
import AppHeader, { FLOATING_HEADER_OFFSET } from "../components/AppHeader.jsx";
import { View, ScrollView, TouchableOpacity, Text, Image, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomNavBar, { FLOATING_NAV_OFFSET } from "../components/BottomNavBar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { createConcern, uploadConcernImage } from "../supabase/concerns.js";
import { isSupabaseConfigured } from "../supabase/config.js";
import { detectObviousSpamOrTroll } from "../services/ai.js";
import { getUserBlockStatus } from "../supabase/appUsers.js";

function Row({ label, children }) {
	return (
		<View style={{ marginBottom: 16, marginHorizontal: 21 }}>
			<Text style={{ color: "#90A4AE", fontSize: 12, fontWeight: "600", marginBottom: 6 }}>{label}</Text>
			{children}
		</View>
	);
}

export default function Review({ category, reportData, onBack, onNavigate, onSubmitted }) {
	const { user, displayName, photoURL } = useAuth();
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState("");

	const hasLocation = reportData.latitude != null && reportData.longitude != null;

	const handleSubmit = async () => {
		setError("");

		if (!isSupabaseConfigured) {
			setError(
				"Hindi pa naka-configure ang Supabase. Idagdag ang VITE_SUPABASE_URL at VITE_SUPABASE_ANON_KEY sa .env.",
			);
			return;
		}

		if (!user?.uid) {
			setError("Mag-login muna para ma-edit o ma-delete ang concern pagkatapos.");
			return;
		}

		setSubmitting(true);
		try {
			const block = await getUserBlockStatus(user.uid);
			if (block.blocked) {
				throw new Error(
					block.reason
						? `Account blocked: ${block.reason}`
						: "Na-block ang account mo. Hindi ka pwedeng mag-post.",
				);
			}

			let imageUrl = null;
			if (reportData.imageFile) {
				imageUrl = await uploadConcernImage(reportData.imageFile, user?.uid);
			}

			const title = reportData.title.trim();
			const description = reportData.description?.trim() || null;
			const spam = detectObviousSpamOrTroll({
				title,
				description,
				category_label: category.label,
				category_id: category.id,
			});

			const basePayload = {
				user_id: user.uid,
				author_name: displayName || "Anonymous",
				author_photo: photoURL || null,
				category_id: category.id,
				category_label: category.label,
				title,
				description,
				image_url: imageUrl,
				latitude: reportData.latitude,
				longitude: reportData.longitude,
				location_name: reportData.locationName || null,
				status: "pending",
			};

			// Agad i-flag ang for-sale / troll / joke posts (hindi kailangan ng Groq)
			const spamFields = spam.suspicious
				? {
						ai_score: 5,
						ai_reason: spam.reason,
						ai_suspicious: true,
						ai_suspicious_reason: spam.reason,
						ai_analyzed_at: new Date().toISOString(),
					}
				: {};

			try {
				await createConcern({ ...basePayload, ...spamFields });
			} catch (err) {
				// Kung kulang pa ang AI columns sa DB, i-submit pa rin nang walang flag fields
				if (spam.suspicious && /ai_suspicious|ai_score|ai_reason|column|42703/i.test(err?.message || "")) {
					await createConcern(basePayload);
				} else {
					throw err;
				}
			}

			onSubmitted?.();
		} catch (err) {
			setError(err.message || "Hindi na-submit ang report. Subukan ulit.");
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<AppHeader variant="back" title="Review Report" onBack={onBack} />
			<ScrollView
				style={{ flex: 1, backgroundColor: "#FFFFFF" }}
				contentContainerStyle={{
					paddingTop: FLOATING_HEADER_OFFSET,
					paddingBottom: FLOATING_NAV_OFFSET,
				}}>
				<View style={{ backgroundColor: "#F4F7FC", paddingBottom: 40 }}>
					{/* Header banner */}
					<LinearGradient
						start={{ x: 0, y: 0 }}
						end={{ x: 1, y: 1 }}
						colors={["#004D99", "#1565C0"]}
						style={{
							flexDirection: "row",
							alignItems: "center",
							borderRadius: 18,
							paddingVertical: 20,
							paddingHorizontal: 20,
							marginBottom: 20,
							marginHorizontal: 16,
						}}>
						<View
							style={{
								backgroundColor: "#FFFFFF33",
								borderRadius: 14,
								padding: 12,
								marginRight: 12,
							}}>
							<Icon name="campaign" size={24} color="#FFFFFF" />
						</View>
						<View style={{ flex: 1 }}>
							<Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "bold", marginBottom: 4 }}>
								Review Your Concern
							</Text>
							<Text style={{ color: "#FFFFFF", fontSize: 12, opacity: 0.9 }}>
								I-check bago i-submit sa Pulilan.
							</Text>
						</View>
					</LinearGradient>

					{/* Summary card */}
					<View
						style={{
							backgroundColor: "#FFFFFF",
							borderRadius: 18,
							paddingVertical: 18,
							marginBottom: 20,
							marginHorizontal: 16,
							shadowColor: "#004D990D",
							shadowOpacity: 0.1,
							shadowOffset: { width: 0, height: 2 },
							shadowRadius: 8,
							elevation: 8,
						}}>
						<Row label="Category">
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#E3F2FD",
									borderRadius: 12,
									paddingVertical: 12,
									paddingHorizontal: 14,
								}}>
								<Icon name={category.icon} size={20} color={category.iconColor} style={{ marginRight: 10 }} />
								<Text style={{ color: category.labelColor, fontSize: 13, fontWeight: "600" }}>
									{category.label}
								</Text>
							</View>
						</Row>

						<Row label="Report Title">
							<Text style={{ color: "#263238", fontSize: 14, fontWeight: "600" }}>
								{reportData.title || "—"}
							</Text>
						</Row>

						{reportData.description ? (
							<Row label="Description">
								<Text style={{ color: "#546E7A", fontSize: 13, lineHeight: 20 }}>
									{reportData.description}
								</Text>
							</Row>
						) : null}

						<Row label="Photo">
							{reportData.imagePreview ? (
								<Image
									source={{ uri: reportData.imagePreview }}
									resizeMode="cover"
									style={{ width: "100%", height: 200, borderRadius: 12 }}
								/>
							) : (
								<Text style={{ color: "#90A4AE", fontSize: 13 }}>Walang photo.</Text>
							)}
						</Row>

						<Row label="Location (Geotag)">
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: hasLocation ? "#E8F5E9" : "#F4F7FC",
									borderRadius: 12,
									paddingVertical: 12,
									paddingHorizontal: 14,
								}}>
								<Icon
									name={hasLocation ? "my_location" : "location_searching"}
									size={20}
									color={hasLocation ? "#2E7D32" : "#90A4AE"}
									style={{ marginRight: 10 }}
								/>
								<View style={{ flex: 1 }}>
									<Text style={{ color: "#263238", fontSize: 13, fontWeight: "600" }}>
										{reportData.locationName || (hasLocation ? "Location captured" : "Walang lokasyon")}
									</Text>
									{hasLocation && (
										<Text style={{ color: "#90A4AE", fontSize: 11 }}>
											{`${reportData.latitude.toFixed(5)}, ${reportData.longitude.toFixed(5)}`}
										</Text>
									)}
								</View>
							</View>
						</Row>

						<View
							style={{
								backgroundColor: "#E3F2FD",
								borderColor: "#004D992E",
								borderRadius: 14,
								borderWidth: 1,
								paddingVertical: 14,
								paddingHorizontal: 16,
								marginHorizontal: 21,
							}}>
							<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "bold", marginBottom: 4 }}>
								Isasapubliko ang concern na ito.
							</Text>
							<Text style={{ color: "#546E7A", fontSize: 12, lineHeight: 18 }}>
								Makikita ito ng ibang residente sa Concerns feed at ng Pulilan Municipal Office.
							</Text>
						</View>
					</View>

					{error ? (
						<Text style={{ color: "#E53935", fontSize: 13, marginBottom: 12, marginHorizontal: 24 }}>
							{error}
						</Text>
					) : null}

					{/* Actions */}
					<View
						style={{
							flexDirection: "row",
							alignItems: "center",
							marginHorizontal: 24,
						}}>
						<TouchableOpacity
							disabled={submitting}
							onPress={onBack}
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#FFFFFF",
								borderColor: "#E0E0E0",
								borderRadius: 14,
								borderWidth: 1,
								paddingVertical: 14,
								paddingHorizontal: 22,
								marginRight: 12,
							}}>
							<Icon name="arrow_back" size={18} color="#546E7A" style={{ marginRight: 6 }} />
							<Text style={{ color: "#546E7A", fontSize: 13 }}>Back</Text>
						</TouchableOpacity>

						<TouchableOpacity
							disabled={submitting}
							onPress={handleSubmit}
							activeOpacity={0.85}
							style={{ flex: 1, opacity: submitting ? 0.7 : 1 }}>
							<LinearGradient
								start={{ x: 0, y: 0 }}
								end={{ x: 1, y: 0 }}
								colors={["#004D99", "#1565C0"]}
								style={{
									flexDirection: "row",
									justifyContent: "center",
									alignItems: "center",
									borderRadius: 14,
									paddingVertical: 14,
								}}>
								{submitting ? (
									<ActivityIndicator color="#FFFFFF" />
								) : (
									<>
										<Icon name="send" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
										<Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "bold" }}>
											Submit Concern
										</Text>
									</>
								)}
							</LinearGradient>
						</TouchableOpacity>
					</View>
				</View>
			</ScrollView>
			<BottomNavBar activeTab="report" onTabPress={onNavigate} />
		</SafeAreaView>
	);
}
