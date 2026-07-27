import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, TouchableOpacity, Text, TextInput, Image, ActivityIndicator, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Icon from "../components/Icon.jsx";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import AdminSidebar from "./AdminSidebar.jsx";
import AdminHeader from "./AdminHeader.jsx";
import LocationPickerMap from "../components/LocationPickerMap.jsx";
import { listConcerns, updateConcern, deleteConcern, subscribeToConcerns } from "../supabase/concerns.js";
import { getCurrentPosition, getGeolocationErrorMessage } from "../services/geolocation.js";
import { getDrivingRoute } from "../services/directions.js";
import {
	analyzeConcernsBatch,
	summarizeConcerns,
	isAiConfigured,
	detectObviousSpamOrTroll,
} from "../services/ai.js";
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

const STATUS_META = {
	pending: { label: "Pending", color: "#F57F17", bg: "#FFF9C4" },
	in_review: { label: "In Review", color: "#1565C0", bg: "#E3F2FD" },
	resolved: { label: "Resolved", color: "#2E7D32", bg: "#E8F5E9" },
};

const STATUS_FILTERS = [
	{ id: "all", label: "All Status" },
	{ id: "pending", label: "Pending" },
	{ id: "in_review", label: "In Review" },
	{ id: "resolved", label: "Resolved" },
	{ id: "flagged", label: "⚠ Troll / Unrelated" },
	{ id: "duplicates", label: "Duplicates" },
];

/**
 * Urgency score: unahin ang totoong Groq AI score kung na-analyze na;
 * kung hindi pa, fallback sa simpleng formula (bago + hindi pa resolved = mas mataas).
 */
/** Totoong Groq/heuristic score lang — huwag mag-imbento ng 99 Danger kung wala pang AI. */
function urgencyScore(concern) {
	if (concern.ai_score == null) return null;
	return Number(concern.ai_score);
}

function scoreGradient(score, status, suspicious) {
	if (suspicious) return ["#EF5350", "#C62828"]; // troll / unrelated
	if (status === "resolved") return ["#66BB6A", "#388E3C"];
	if (score == null) return ["#B0BEC5", "#78909C"]; // hindi pa na-score
	if (score >= 80) return ["#EF5350", "#E53935"]; // mapanganib
	if (score >= 55) return ["#FFA726", "#F57F17"]; // kalusugan
	if (score >= 35) return ["#42A5F5", "#1565C0"]; // moderate
	return ["#90A4AE", "#607D8B"]; // simple / mababa
}

function urgencyChip(score, status, suspicious) {
	if (suspicious) return { label: "Troll/Unrelated", color: "#C62828", bg: "#FFEBEE" };
	if (status === "resolved") return { label: "Cleared", color: "#2E7D32", bg: "#E8F5E9" };
	if (score == null) return { label: "Unscored", color: "#546E7A", bg: "#ECEFF1" };
	if (score >= 80) return { label: "Danger", color: "#E53935", bg: "#FFEBEE" };
	if (score >= 55) return { label: "Health", color: "#F57F17", bg: "#FFF3E0" };
	if (score >= 35) return { label: "Moderate", color: "#1565C0", bg: "#E3F2FD" };
	return { label: "Low", color: "#546E7A", bg: "#ECEFF1" };
}

function isFlaggedTroll(concern) {
	return concern?.ai_suspicious === true || concern?.ai_suspicious === "true" || concern?.ai_suspicious === 1;
}

/**
 * I-save agad sa DB ang obvious for-sale / troll posts para lumabas sa
 * "Troll / Unrelated" filter — hindi kailangan maghintay ng Score All / Groq.
 */
async function syncHeuristicSpamFlags(rows) {
	const out = [];
	for (const c of rows) {
		const h = detectObviousSpamOrTroll(c);
		if (!h.suspicious) {
			out.push(c);
			continue;
		}
		if (isFlaggedTroll(c) && c.ai_score != null && Number(c.ai_score) <= 15) {
			out.push({ ...c, ai_suspicious: true });
			continue;
		}
		const patch = {
			ai_score: 5,
			ai_reason: h.reason,
			ai_suspicious: true,
			ai_suspicious_reason: h.reason,
			ai_analyzed_at: new Date().toISOString(),
		};
		try {
			const updated = await updateConcern(c.id, patch);
			out.push(updated);
		} catch {
			out.push({ ...c, ...patch });
		}
	}
	return out;
}

function StatCard({ icon, iconColor, iconBg, value, label, last }) {
	return (
		<View
			style={{
				...CARD_SHADOW,
				flex: 1,
				flexDirection: "row",
				alignItems: "center",
				paddingVertical: 12,
				marginRight: last ? 0 : 12,
			}}>
			<View style={{ backgroundColor: iconBg, borderRadius: 12, padding: 8, marginLeft: 16, marginRight: 12 }}>
				<Icon name={icon} size={20} color={iconColor} />
			</View>
			<View>
				<Text style={{ color: "#1A237E", fontSize: 20, fontWeight: "bold" }}>{value}</Text>
				<Text style={{ color: "#90A4AE", fontSize: 11 }}>{label}</Text>
			</View>
		</View>
	);
}

/** Full details modal: litrato, kumpletong description, at built-in na mapa na may directions. */
function ConcernDetailModal({ concern, onClose, onStatusChange, busy }) {
	const [directions, setDirections] = useState(null);
	const [directionsLoading, setDirectionsLoading] = useState(false);
	const [directionsError, setDirectionsError] = useState("");

	if (!concern) return null;
	const status = STATUS_META[concern.status] || STATUS_META.pending;
	const hasLocation = concern.latitude != null && concern.longitude != null;

	/** Built-in directions: kunin ang lokasyon ng admin at iguhit ang ruta sa mapa mismo. */
	const handleGetDirections = async () => {
		setDirectionsLoading(true);
		setDirectionsError("");
		try {
			const from = await getCurrentPosition();
			const routeData = await getDrivingRoute(from, {
				latitude: concern.latitude,
				longitude: concern.longitude,
			});
			setDirections({ ...routeData, from });
		} catch (err) {
			setDirectionsError(
				err?.code ? getGeolocationErrorMessage(err) : err?.message || "Hindi makuha ang ruta.",
			);
		} finally {
			setDirectionsLoading(false);
		}
	};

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
			{/* Backdrop: pindot para isara */}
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
					shadowColor: "#000000",
					shadowOpacity: 0.25,
					shadowOffset: { width: 0, height: 12 },
					shadowRadius: 32,
					elevation: 30,
				}}>
				{/* Header */}
				<View
					style={{
						flexDirection: "row",
						alignItems: "center",
						paddingVertical: 12,
						paddingHorizontal: 16,
						borderBottomWidth: 1,
						borderBottomColor: "#F0F3F7",
					}}>
					<Text numberOfLines={1} style={{ flex: 1, color: "#1A237E", fontSize: 15, fontWeight: "bold" }}>
						Concern Details
					</Text>
					<View style={{ backgroundColor: status.bg, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 10, marginRight: 10 }}>
						<Text style={{ color: status.color, fontSize: 11, fontWeight: "600" }}>{status.label}</Text>
					</View>
					<TouchableOpacity onPress={onClose} activeOpacity={0.85} style={{ padding: 4 }}>
						<Icon name="close" size={20} color="#546E7A" />
					</TouchableOpacity>
				</View>

				<ScrollView style={{ maxHeight: "80vh" }}>
					{concern.image_url ? (
						<Image source={{ uri: concern.image_url }} resizeMode="cover" style={{ width: "100%", height: 220 }} />
					) : null}

					<View style={{ padding: 16 }}>
						<Text style={{ color: "#1A237E", fontSize: 17, fontWeight: "bold", marginBottom: 4 }}>
							{concern.title}
						</Text>
						<Text style={{ color: "#90A4AE", fontSize: 12, marginBottom: 12 }}>
							{concern.category_label || "Others"} · {timeAgo(concern.created_at)}
						</Text>

						{concern.description ? (
							<Text style={{ color: "#37474F", fontSize: 13, lineHeight: 20, marginBottom: 14 }}>
								{concern.description}
							</Text>
						) : null}

						{/* AI fake/troll warning */}
						{isFlaggedTroll(concern) ? (
							<View
								style={{
									flexDirection: "row",
									alignItems: "flex-start",
									backgroundColor: "#FFEBEE",
									borderColor: "#E5393555",
									borderWidth: 1,
									borderRadius: 12,
									padding: 12,
									marginBottom: 14,
								}}>
								<Icon name="warning" size={18} color="#E53935" style={{ marginRight: 10, marginTop: 1 }} />
								<View style={{ flex: 1 }}>
									<Text style={{ color: "#C62828", fontSize: 12, fontWeight: "bold", marginBottom: 2 }}>
										Na-flag ng AI: Troll / fake / unrelated photo
									</Text>
									<Text style={{ color: "#C62828", fontSize: 12, lineHeight: 18 }}>
										{concern.ai_suspicious_reason}
									</Text>
									<Text style={{ color: "#90A4AE", fontSize: 11, marginTop: 4 }}>
										I-verify muna. Pwedeng troll post o picture na hindi tumutugma sa concern.
									</Text>
								</View>
							</View>
						) : null}

						{/* AI duplicate / similar report */}
						{concern.ai_duplicate ? (
							<View
								style={{
									flexDirection: "row",
									alignItems: "flex-start",
									backgroundColor: "#FFF3E0",
									borderColor: "#F57F1755",
									borderWidth: 1,
									borderRadius: 12,
									padding: 12,
									marginBottom: 14,
								}}>
								<Icon name="forum" size={18} color="#E65100" style={{ marginRight: 10, marginTop: 1 }} />
								<View style={{ flex: 1 }}>
									<Text style={{ color: "#E65100", fontSize: 12, fontWeight: "bold", marginBottom: 2 }}>
										Na-flag ng AI: Possible duplicate / similar report
									</Text>
									<Text style={{ color: "#E65100", fontSize: 12, lineHeight: 18 }}>
										{concern.ai_duplicate_reason || "May ibang report tungkol sa parehong concern/issue."}
									</Text>
									<Text style={{ color: "#90A4AE", fontSize: 11, marginTop: 4 }}>
										I-check kung parehong problema — pwedeng i-merge o i-resolve nang sabay.
									</Text>
								</View>
							</View>
						) : null}

						{/* Groq AI analysis */}
						{concern.ai_reason ? (
							<View
								style={{
									flexDirection: "row",
									alignItems: "flex-start",
									backgroundColor: "#EDE7F6",
									borderRadius: 12,
									padding: 12,
									marginBottom: 14,
								}}>
								<Icon name="psychology" size={18} color="#6A1B9A" style={{ marginRight: 10, marginTop: 1 }} />
								<View style={{ flex: 1 }}>
									<Text style={{ color: "#6A1B9A", fontSize: 12, fontWeight: "bold", marginBottom: 2 }}>
										AI Urgency Analysis · Score: {concern.ai_score}
									</Text>
									<Text style={{ color: "#4A148C", fontSize: 12, lineHeight: 18 }}>{concern.ai_reason}</Text>
								</View>
							</View>
						) : null}

						{/* Nag-report */}
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#F8FAFD",
								borderRadius: 12,
								padding: 10,
								marginBottom: 14,
							}}>
							<ProfileAvatar uri={concern.author_photo} name={concern.author_name || "User"} size={34} />
							<View style={{ marginLeft: 10, flex: 1 }}>
								<Text style={{ color: "#263238", fontSize: 13, fontWeight: "600" }}>
									{concern.author_name || "Anonymous"}
								</Text>
								<Text style={{ color: "#90A4AE", fontSize: 11 }}>Nag-report</Text>
							</View>
						</View>

						{/* Lokasyon + mapa */}
						{hasLocation ? (
							<>
								<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
									<Icon name="place" size={16} color="#E53935" style={{ marginRight: 6 }} />
									<Text numberOfLines={1} style={{ flex: 1, color: "#37474F", fontSize: 13, fontWeight: "600" }}>
										{concern.location_name || "Napiling lokasyon"}
									</Text>
									<Text style={{ color: "#90A4AE", fontSize: 11 }}>
										{`${concern.latitude.toFixed(5)}, ${concern.longitude.toFixed(5)}`}
									</Text>
								</View>
								<View style={{ marginBottom: 12 }}>
									<LocationPickerMap
										latitude={concern.latitude}
										longitude={concern.longitude}
										selectable={false}
										height={directions ? 280 : 220}
										route={directions?.coordinates || null}
										routeStart={directions?.from || null}
									/>
								</View>

								{/* Built-in directions (walang 3rd party app) */}
								{directions ? (
									<View
										style={{
											flexDirection: "row",
											alignItems: "center",
											backgroundColor: "#E3F2FD",
											borderRadius: 12,
											paddingVertical: 10,
											paddingHorizontal: 14,
											marginBottom: 14,
										}}>
										<Icon name="directions" size={20} color="#1565C0" style={{ marginRight: 10 }} />
										<View style={{ flex: 1 }}>
											<Text style={{ color: "#1565C0", fontSize: 13, fontWeight: "bold" }}>
												{`${directions.distanceKm.toFixed(1)} km · ~${directions.durationMin} min drive`}
											</Text>
											<Text style={{ color: "#546E7A", fontSize: 11 }}>
												Mula sa kasalukuyan mong lokasyon (asul na tuldok) papunta sa concern (pulang pin).
											</Text>
										</View>
										<TouchableOpacity
											onPress={() => setDirections(null)}
											activeOpacity={0.85}
											style={{ padding: 4 }}>
											<Icon name="close" size={18} color="#546E7A" />
										</TouchableOpacity>
									</View>
								) : (
									<TouchableOpacity
										onPress={handleGetDirections}
										disabled={directionsLoading}
										activeOpacity={0.85}
										style={{ marginBottom: 14, opacity: directionsLoading ? 0.7 : 1 }}>
										<LinearGradient
											start={{ x: 0, y: 0 }}
											end={{ x: 0, y: 1 }}
											colors={["#1565C0", "#42A5F5"]}
											style={{
												flexDirection: "row",
												alignItems: "center",
												justifyContent: "center",
												borderRadius: 12,
												paddingVertical: 12,
											}}>
											{directionsLoading ? (
												<ActivityIndicator color="#FFFFFF" style={{ marginRight: 8 }} />
											) : (
												<Icon name="directions" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
											)}
											<Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "bold" }}>
												{directionsLoading ? "Hinahanap ang ruta..." : "Paano pumunta dito"}
											</Text>
										</LinearGradient>
									</TouchableOpacity>
								)}
								{directionsError ? (
									<Text style={{ color: "#E53935", fontSize: 12, marginTop: -8, marginBottom: 14 }}>
										{directionsError}
									</Text>
								) : null}
							</>
						) : (
							<View style={{ backgroundColor: "#FFF9C4", borderRadius: 12, padding: 12, marginBottom: 14 }}>
								<Text style={{ color: "#F57F17", fontSize: 12 }}>
									Walang naka-attach na lokasyon ang concern na ito.
								</Text>
							</View>
						)}

						{/* Status actions */}
						<View style={{ flexDirection: "row" }}>
							{concern.status !== "resolved" ? (
								<TouchableOpacity
									disabled={busy}
									onPress={() => onStatusChange(concern, "resolved")}
									activeOpacity={0.85}
									style={{
										flex: 1,
										flexDirection: "row",
										alignItems: "center",
										justifyContent: "center",
										backgroundColor: "#E8F5E9",
										borderRadius: 12,
										paddingVertical: 11,
										opacity: busy ? 0.6 : 1,
									}}>
									<Icon name="check_circle" size={16} color="#2E7D32" style={{ marginRight: 6 }} />
									<Text style={{ color: "#2E7D32", fontSize: 13, fontWeight: "600" }}>Mark as Resolved</Text>
								</TouchableOpacity>
							) : (
								<TouchableOpacity
									disabled={busy}
									onPress={() => onStatusChange(concern, "pending")}
									activeOpacity={0.85}
									style={{
										flex: 1,
										flexDirection: "row",
										alignItems: "center",
										justifyContent: "center",
										backgroundColor: "#FFF9C4",
										borderRadius: 12,
										paddingVertical: 11,
										opacity: busy ? 0.6 : 1,
									}}>
									<Icon name="refresh" size={16} color="#F57F17" style={{ marginRight: 6 }} />
									<Text style={{ color: "#F57F17", fontSize: 13, fontWeight: "600" }}>Reopen</Text>
								</TouchableOpacity>
							)}
						</View>
					</View>
				</ScrollView>
			</View>
		</View>
	);
}

function ConcernCard({ concern, onStatusChange, onDelete, onView, busy }) {
	const score = urgencyScore(concern);
	const status = STATUS_META[concern.status] || STATUS_META.pending;
	const flagged = isFlaggedTroll(concern);
	const chip = urgencyChip(score, concern.status, flagged);

	return (
		<TouchableOpacity
			activeOpacity={0.93}
			onPress={() => onView(concern)}
			style={{
				...CARD_SHADOW,
				width: "49%",
				borderColor: "#E8EEF7",
				borderWidth: 1,
				marginBottom: 14,
				overflow: "hidden",
			}}>
			{concern.image_url ? (
				<Image source={{ uri: concern.image_url }} resizeMode="cover" style={{ width: "100%", height: 130 }} />
			) : null}

			<View style={{ padding: 14 }}>
				<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
					<LinearGradient
						start={{ x: 0, y: 0 }}
						end={{ x: 0, y: 1 }}
						colors={scoreGradient(score, concern.status, flagged)}
						style={{ borderRadius: 10, paddingVertical: 8, paddingHorizontal: 11, marginRight: 10, minWidth: 40, alignItems: "center" }}>
						<Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "bold" }}>
							{score == null ? "—" : score}
						</Text>
					</LinearGradient>
					<View style={{ flex: 1 }}>
						<Text numberOfLines={1} style={{ color: "#1A237E", fontSize: 13, fontWeight: "600" }}>
							{concern.title}
						</Text>
						<Text numberOfLines={1} style={{ color: "#90A4AE", fontSize: 11 }}>
							{concern.category_label || "Others"} · {timeAgo(concern.created_at)}
						</Text>
					</View>
					<View
						style={{
							flexDirection: "row",
							alignItems: "center",
							backgroundColor: chip.bg,
							borderRadius: 999,
							paddingVertical: 3,
							paddingHorizontal: 8,
						}}>
						<Icon name="warning" size={12} color={chip.color} style={{ marginRight: 4 }} />
						<Text style={{ color: chip.color, fontSize: 11 }}>{chip.label}</Text>
					</View>
				</View>

				{concern.description ? (
					<Text numberOfLines={2} style={{ color: "#546E7A", fontSize: 12, marginBottom: 10 }}>
						{concern.description}
					</Text>
				) : null}

				{/* AI fake/troll warning */}
				{flagged ? (
					<View
						style={{
							flexDirection: "row",
							alignItems: "flex-start",
							backgroundColor: "#FFEBEE",
							borderColor: "#E5393555",
							borderWidth: 1,
							borderRadius: 10,
							paddingVertical: 8,
							paddingHorizontal: 10,
							marginBottom: 10,
						}}>
						<Icon name="warning" size={14} color="#E53935" style={{ marginRight: 7, marginTop: 1 }} />
						<View style={{ flex: 1 }}>
							<Text style={{ color: "#C62828", fontSize: 11, fontWeight: "bold" }}>
								Troll / fake / unrelated photo
							</Text>
							<Text numberOfLines={2} style={{ color: "#C62828", fontSize: 11, lineHeight: 16 }}>
								{concern.ai_suspicious_reason}
							</Text>
						</View>
					</View>
				) : null}

				{/* AI duplicate badge */}
				{concern.ai_duplicate ? (
					<View
						style={{
							flexDirection: "row",
							alignItems: "flex-start",
							backgroundColor: "#FFF3E0",
							borderColor: "#F57F1755",
							borderWidth: 1,
							borderRadius: 10,
							paddingVertical: 8,
							paddingHorizontal: 10,
							marginBottom: 10,
						}}>
						<Icon name="forum" size={14} color="#E65100" style={{ marginRight: 7, marginTop: 1 }} />
						<View style={{ flex: 1 }}>
							<Text style={{ color: "#E65100", fontSize: 11, fontWeight: "bold" }}>
								Possible duplicate report
							</Text>
							<Text numberOfLines={2} style={{ color: "#E65100", fontSize: 11, lineHeight: 16 }}>
								{concern.ai_duplicate_reason || "May magkakaparehong concern/issue."}
							</Text>
						</View>
					</View>
				) : null}

				{/* Bakit ito ang priority ayon sa AI */}
				{concern.ai_reason && !flagged ? (
					<View
						style={{
							flexDirection: "row",
							alignItems: "flex-start",
							backgroundColor: "#F3E5F5",
							borderRadius: 10,
							paddingVertical: 8,
							paddingHorizontal: 10,
							marginBottom: 10,
						}}>
						<Icon name="psychology" size={14} color="#6A1B9A" style={{ marginRight: 7, marginTop: 1 }} />
						<Text numberOfLines={2} style={{ flex: 1, color: "#6A1B9A", fontSize: 11, lineHeight: 16 }}>
							{concern.ai_reason}
						</Text>
					</View>
				) : null}

				<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
					<ProfileAvatar uri={concern.author_photo} name={concern.author_name || "User"} size={22} />
					<Text numberOfLines={1} style={{ color: "#546E7A", fontSize: 11, marginLeft: 7, flex: 1 }}>
						{concern.author_name || "Anonymous"}
					</Text>
					{concern.location_name ? (
						<>
							<Icon name="place" size={13} color="#90A4AE" style={{ marginRight: 3 }} />
							<Text numberOfLines={1} style={{ color: "#90A4AE", fontSize: 11, maxWidth: 140 }}>
								{concern.location_name}
							</Text>
						</>
					) : null}
				</View>

				<View style={{ flexDirection: "row", alignItems: "center" }}>
					<View style={{ backgroundColor: status.bg, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 10, marginRight: 8 }}>
						<Text style={{ color: status.color, fontSize: 11, fontWeight: "600" }}>{status.label}</Text>
					</View>
					<View style={{ flex: 1 }} />

					{concern.status !== "in_review" && concern.status !== "resolved" && (
						<TouchableOpacity
							disabled={busy}
							onPress={() => {
								onView(concern);
								onStatusChange(concern, "in_review");
							}}
							activeOpacity={0.85}
							style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#E3F2FD", borderRadius: 8, paddingVertical: 5, paddingHorizontal: 9, marginRight: 6 }}>
							<Icon name="visibility" size={13} color="#1565C0" style={{ marginRight: 4 }} />
							<Text style={{ color: "#1565C0", fontSize: 11, fontWeight: "600" }}>Review</Text>
						</TouchableOpacity>
					)}
					{concern.status !== "resolved" && (
						<TouchableOpacity
							disabled={busy}
							onPress={() => onStatusChange(concern, "resolved")}
							activeOpacity={0.85}
							style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#E8F5E9", borderRadius: 8, paddingVertical: 5, paddingHorizontal: 9, marginRight: 6 }}>
							<Icon name="check_circle" size={13} color="#2E7D32" style={{ marginRight: 4 }} />
							<Text style={{ color: "#2E7D32", fontSize: 11, fontWeight: "600" }}>Resolve</Text>
						</TouchableOpacity>
					)}
					{concern.status === "resolved" && (
						<TouchableOpacity
							disabled={busy}
							onPress={() => onStatusChange(concern, "pending")}
							activeOpacity={0.85}
							style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#FFF9C4", borderRadius: 8, paddingVertical: 5, paddingHorizontal: 9, marginRight: 6 }}>
							<Icon name="refresh" size={13} color="#F57F17" style={{ marginRight: 4 }} />
							<Text style={{ color: "#F57F17", fontSize: 11, fontWeight: "600" }}>Reopen</Text>
						</TouchableOpacity>
					)}
					<TouchableOpacity
						disabled={busy}
						onPress={() => onDelete(concern)}
						activeOpacity={0.85}
						style={{ backgroundColor: "#FFEBEE", borderRadius: 8, padding: 5 }}>
						<Icon name="delete_outline" size={15} color="#E53935" />
					</TouchableOpacity>
				</View>
			</View>
		</TouchableOpacity>
	);
}

export default function AdminConcerns({ onNavigate }) {
	const [concerns, setConcerns] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [search, setSearch] = useState("");
	const [statusFilter, setStatusFilter] = useState("all");
	const [busyId, setBusyId] = useState(null);
	const [selected, setSelected] = useState(null);
	const [analyzing, setAnalyzing] = useState(false);
	const [analyzeProgress, setAnalyzeProgress] = useState({ done: 0, total: 0 });
	const [summarizing, setSummarizing] = useState(false);
	const [summary, setSummary] = useState(null);

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const rows = await listConcerns({ limit: 200 });
			// Agad i-flag ang for-sale/troll (hal. "Nouvo for sale") para sa Troll filter
			const synced = await syncHeuristicSpamFlags(rows);
			setConcerns(synced);
		} catch (err) {
			setError(err?.message || "Hindi makuha ang concerns mula sa Supabase.");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	// Live: bagong concern mula sa user
	useEffect(() => {
		return subscribeToConcerns({
			onInsert: (row) => {
				if (!row?.id) return;
				(async () => {
					const [synced] = await syncHeuristicSpamFlags([row]);
					setConcerns((prev) => {
						if (prev.some((c) => c.id === synced.id)) {
							return prev.map((c) => (c.id === synced.id ? { ...c, ...synced } : c));
						}
						return [synced, ...prev];
					});
				})();
			},
			onUpdate: (row) => {
				if (!row?.id) return;
				setConcerns((prev) => prev.map((c) => (c.id === row.id ? { ...c, ...row } : c)));
				setSelected((prev) => (prev?.id === row.id ? { ...prev, ...row } : prev));
			},
			onDelete: (row) => {
				if (!row?.id) return;
				setConcerns((prev) => prev.filter((c) => c.id !== row.id));
				setSelected((prev) => (prev?.id === row.id ? null : prev));
			},
		});
	}, []);

	/** Groq AI: bigyan ng urgency score ang mga concerns at i-save sa Supabase. */
	const runAiAnalysis = useCallback(async () => {
		if (analyzing) return;

		setAnalyzing(true);
		setError(null);

		// 1) Local heuristic flags muna (walang Groq) — para mapunta sa Troll filter
		const heuristicallySynced = await syncHeuristicSpamFlags(concerns);
		setConcerns(heuristicallySynced);

		if (!isAiConfigured) {
			setAnalyzing(false);
			setError("Na-flag ang obvious troll/spam. Para sa full AI scoring, maglagay ng VITE_GROQ_API_KEY sa .env.");
			return;
		}

		// 2) Unahin: unscored + spam na mali pa; kung wala, i-re-analyze lahat
		const needsScore = heuristicallySynced.filter((c) => c.ai_score == null);
		const spamMisclassified = heuristicallySynced.filter((c) => {
			const h = detectObviousSpamOrTroll(c);
			if (!h.suspicious) return false;
			return !isFlaggedTroll(c) || Number(c.ai_score) > 15;
		});
		const byId = new Map();
		[...needsScore, ...spamMisclassified].forEach((c) => byId.set(c.id, c));
		const targets = byId.size ? [...byId.values()] : heuristicallySynced;
		if (!targets.length) {
			setAnalyzing(false);
			return;
		}

		setAnalyzeProgress({ done: 0, total: targets.length });

		const { errors } = await analyzeConcernsBatch(targets, {
			allConcerns: heuristicallySynced,
			onResult: async (concern, { score, reason, suspicious, suspiciousReason, duplicate, duplicateReason }) => {
				const updated = await updateConcern(concern.id, {
					ai_score: score,
					ai_reason: reason,
					ai_suspicious: suspicious,
					ai_suspicious_reason: suspiciousReason,
					ai_duplicate: duplicate,
					ai_duplicate_reason: duplicateReason,
					ai_analyzed_at: new Date().toISOString(),
				});
				setConcerns((prev) => prev.map((c) => (c.id === concern.id ? updated : c)));
				setSelected((prev) => (prev?.id === concern.id ? updated : prev));
			},
			onProgress: (done, total) => setAnalyzeProgress({ done, total }),
		});

		if (errors.length) {
			const msg = errors[0]?.message || "";
			if (/ai_duplicate|ai_suspicious|ai_score|ai_reason|column|42703/i.test(msg)) {
				setError(
					"Kulang ang AI columns sa database. I-run ang supabase/ai-all-columns.sql sa Supabase → SQL Editor, tapos i-click ang Run.",
				);
			} else {
				setError(msg || "May mga concern na hindi na-analyze. Subukan ulit.");
			}
		}
		setAnalyzing(false);
	}, [concerns, analyzing]);

	const stats = useMemo(() => {
		return {
			total: concerns.length,
			pending: concerns.filter((c) => c.status === "pending").length,
			inReview: concerns.filter((c) => c.status === "in_review").length,
			resolved: concerns.filter((c) => c.status === "resolved").length,
		};
	}, [concerns]);

	const filtered = useMemo(() => {
		const q = search.trim().toLowerCase();
		return concerns
			.filter((c) => {
				if (statusFilter === "all") return true;
				if (statusFilter === "flagged") return isFlaggedTroll(c);
				if (statusFilter === "duplicates") return c.ai_duplicate === true || c.ai_duplicate === "true";
				return c.status === statusFilter;
			})
			.filter((c) => {
				if (!q) return true;
				return [c.title, c.description, c.author_name, c.location_name, c.category_label]
					.filter(Boolean)
					.some((field) => field.toLowerCase().includes(q));
			})
			.sort((a, b) => {
				// Flagged troll last; unscored after scored
				const af = isFlaggedTroll(a);
				const bf = isFlaggedTroll(b);
				if (af !== bf) return af ? 1 : -1;
				return (urgencyScore(b) ?? -1) - (urgencyScore(a) ?? -1);
			});
	}, [concerns, search, statusFilter]);

	/** Isang AI call: i-summarize ang lahat ng concerns (o filtered list kung may filter). */
	const runAiSummary = useCallback(async () => {
		if (summarizing || analyzing) return;
		if (!isAiConfigured) {
			setError("Walang VITE_GROQ_API_KEY sa .env. Kunin ang libreng key sa console.groq.com.");
			return;
		}
		const source = filtered.length ? filtered : concerns;
		if (!source.length) {
			setError("Walang concerns na i-summarize.");
			return;
		}
		setSummarizing(true);
		setError(null);
		try {
			const result = await summarizeConcerns(source);
			setSummary(result);
		} catch (err) {
			setError(err?.message || "Hindi magawa ang AI summary.");
		} finally {
			setSummarizing(false);
		}
	}, [summarizing, analyzing, filtered, concerns]);

	const handleStatusChange = async (concern, status) => {
		setBusyId(concern.id);
		try {
			const updated = await updateConcern(concern.id, { status });
			setConcerns((prev) => prev.map((c) => (c.id === concern.id ? updated : c)));
			setSelected((prev) => (prev?.id === concern.id ? updated : prev));
		} catch (err) {
			alert(err?.message || "Hindi ma-update ang status.");
		} finally {
			setBusyId(null);
		}
	};

	const handleDelete = async (concern) => {
		if (typeof window !== "undefined" && !window.confirm(`Delete "${concern.title}"?`)) return;
		setBusyId(concern.id);
		try {
			await deleteConcern(concern.id);
			setConcerns((prev) => prev.filter((c) => c.id !== concern.id));
		} catch (err) {
			alert(err?.message || "Hindi ma-delete ang concern.");
		} finally {
			setBusyId(null);
		}
	};

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
				<View style={{ flexDirection: "row", alignItems: "stretch", backgroundColor: "#F4F7FC", minHeight: "100vh" }}>
					<AdminSidebar activeItem="concerns" onNavigate={onNavigate} />
					<View style={{ flex: 1 }}>
						<AdminHeader
							title="Concern Management"
							subtitle="AI-powered priority ranking & duplicate detection"
							onRunAnalysis={runAiAnalysis}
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

						{/* Stat cards */}
						<View style={{ flexDirection: "row", marginBottom: 14, marginHorizontal: 24 }}>
							<StatCard icon="campaign" iconColor="#1565C0" iconBg="#E3F2FD" value={stats.total} label="Total Reports" />
							<StatCard icon="pending_actions" iconColor="#F57F17" iconBg="#FFF9C4" value={stats.pending} label="Pending" />
							<StatCard icon="visibility" iconColor="#1565C0" iconBg="#E3F2FD" value={stats.inReview} label="In Review" />
							<StatCard icon="check_circle" iconColor="#2E7D32" iconBg="#E8F5E9" value={stats.resolved} label="Resolved" last />
						</View>

						{/* AI banner */}
						<LinearGradient
							start={{ x: 0, y: 0 }}
							end={{ x: 0, y: 1 }}
							colors={["#42A5F5", "#1565C0"]}
							style={{
								flexDirection: "row",
								alignItems: "center",
								borderRadius: 16,
								paddingVertical: 11,
								paddingHorizontal: 20,
								marginBottom: 14,
								marginHorizontal: 24,
								flexWrap: "wrap",
								gap: 8,
							}}>
							<View style={{ backgroundColor: "#FFFFFF2E", borderRadius: 12, padding: 6, marginRight: 6 }}>
								<Icon name="psychology" size={20} color="#FFFFFF" />
							</View>
							<View style={{ flex: 1, minWidth: 180 }}>
								<Text style={{ color: "#FFFFFF", fontSize: 13 }}>
									{analyzing
										? "Nag-a-analyze ang AI…"
										: summarizing
											? "Sinu-summarize ang AI…"
											: "AI Priority Analysis & Summary"}
								</Text>
								<Text style={{ color: "#FFFFFF", fontSize: 11 }}>
									{analyzing
										? `${analyzeProgress.done} sa ${analyzeProgress.total} concerns na ang na-a-analyze`
										: summarizing
											? `Sinu-summarize ang ${filtered.length || concerns.length} concerns…`
											: `${concerns.filter((c) => c.ai_score != null).length} sa ${stats.total} concerns ang may AI urgency score · ${stats.pending} pending`}
								</Text>
							</View>
							<TouchableOpacity
								onPress={runAiSummary}
								disabled={analyzing || summarizing || !concerns.length}
								activeOpacity={0.85}
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#FFFFFF33",
									borderRadius: 999,
									paddingVertical: 6,
									paddingHorizontal: 12,
									opacity: analyzing || summarizing || !concerns.length ? 0.65 : 1,
								}}>
								{summarizing ? (
									<ActivityIndicator color="#FFFFFF" size="small" style={{ marginRight: 8 }} />
								) : (
									<Icon name="article" size={14} color="#FFFFFF" style={{ marginRight: 8 }} />
								)}
								<Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "600" }}>
									{summarizing ? "Summarizing…" : "Summarize All"}
								</Text>
							</TouchableOpacity>
							<TouchableOpacity
								onPress={runAiAnalysis}
								disabled={analyzing || summarizing}
								activeOpacity={0.85}
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#FFFFFF2E",
									borderRadius: 999,
									paddingVertical: 6,
									paddingHorizontal: 12,
									opacity: analyzing || summarizing ? 0.65 : 1,
								}}>
								{analyzing ? (
									<ActivityIndicator color="#FFFFFF" size="small" style={{ marginRight: 8 }} />
								) : (
									<Icon name="auto_awesome" size={14} color="#FFFFFF" style={{ marginRight: 8 }} />
								)}
								<Text style={{ color: "#FFFFFF", fontSize: 11 }}>
									{analyzing ? `${analyzeProgress.done}/${analyzeProgress.total}` : "Score All"}
								</Text>
							</TouchableOpacity>
						</LinearGradient>

						{/* AI summary panel */}
						{summary ? (
							<View
								style={{
									...CARD_SHADOW,
									marginHorizontal: 24,
									marginBottom: 14,
									padding: 18,
									borderColor: "#E3F2FD",
									borderWidth: 1,
								}}>
								<View style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 10 }}>
									<View
										style={{
											backgroundColor: "#EDE7F6",
											borderRadius: 10,
											padding: 8,
											marginRight: 12,
										}}>
										<Icon name="article" size={18} color="#6A1B9A" />
									</View>
									<View style={{ flex: 1 }}>
										<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>
											{summary.headline}
										</Text>
										<Text style={{ color: "#90A4AE", fontSize: 11, marginTop: 2 }}>
											AI summary · {summary.concernCount} concerns ·{" "}
											{new Date(summary.generatedAt).toLocaleString()}
										</Text>
									</View>
									<TouchableOpacity onPress={() => setSummary(null)} activeOpacity={0.85} style={{ padding: 4 }}>
										<Icon name="close" size={18} color="#90A4AE" />
									</TouchableOpacity>
								</View>

								{summary.overview ? (
									<Text style={{ color: "#37474F", fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
										{summary.overview}
									</Text>
								) : null}

								{summary.hotspots?.length ? (
									<View style={{ marginBottom: 12 }}>
										<Text style={{ color: "#1565C0", fontSize: 12, fontWeight: "bold", marginBottom: 6 }}>
											Hotspots
										</Text>
										{summary.hotspots.map((h) => (
											<View key={h} style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 4 }}>
												<Icon name="place" size={14} color="#E53935" style={{ marginRight: 6, marginTop: 2 }} />
												<Text style={{ flex: 1, color: "#546E7A", fontSize: 12 }}>{h}</Text>
											</View>
										))}
									</View>
								) : null}

								{summary.duplicatesNote ? (
									<View
										style={{
											backgroundColor: "#FFF3E0",
											borderRadius: 10,
											padding: 10,
											marginBottom: 12,
										}}>
										<Text style={{ color: "#E65100", fontSize: 12, fontWeight: "600", marginBottom: 2 }}>
											Duplicates / similar reports
										</Text>
										<Text style={{ color: "#E65100", fontSize: 12, lineHeight: 18 }}>
											{summary.duplicatesNote}
										</Text>
									</View>
								) : null}

								{summary.priorities?.length ? (
									<View style={{ marginBottom: 12 }}>
										<Text style={{ color: "#2E7D32", fontSize: 12, fontWeight: "bold", marginBottom: 6 }}>
											Recommended actions
										</Text>
										{summary.priorities.map((p, i) => (
											<Text key={p} style={{ color: "#546E7A", fontSize: 12, marginBottom: 4, lineHeight: 18 }}>
												{i + 1}. {p}
											</Text>
										))}
									</View>
								) : null}

								{summary.fullSummary ? (
									<Text style={{ color: "#455A64", fontSize: 12, lineHeight: 19 }}>{summary.fullSummary}</Text>
								) : null}
							</View>
						) : null}

						{/* Search + status filter */}
						<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14, marginHorizontal: 24 }}>
							<View
								style={{
									flex: 1,
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#FFFFFF",
									borderColor: "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 7,
									paddingHorizontal: 13,
									marginRight: 10,
								}}>
								<Icon name="search" size={18} color="#90A4AE" style={{ marginRight: 10 }} />
								<TextInput
									value={search}
									onChangeText={setSearch}
									placeholder="Search concerns, locations, reporters..."
									placeholderTextColor="#999999"
									style={{ flex: 1, fontSize: 13, color: "#1A237E", outlineStyle: "none" }}
								/>
							</View>
							{STATUS_FILTERS.map((filter) => {
								const active = statusFilter === filter.id;
								return (
									<TouchableOpacity
										key={filter.id}
										onPress={() => setStatusFilter(filter.id)}
										activeOpacity={0.85}
										style={{
											backgroundColor: active ? "#1565C0" : "#FFFFFF",
											borderColor: active ? "#1565C0" : "#E0E0E0",
											borderRadius: 12,
											borderWidth: 1,
											paddingVertical: 8,
											paddingHorizontal: 12,
											marginLeft: 6,
										}}>
										<Text style={{ color: active ? "#FFFFFF" : "#546E7A", fontSize: 12 }}>{filter.label}</Text>
									</TouchableOpacity>
								);
							})}
						</View>

						{/* Concern cards */}
						{loading && !concerns.length ? (
							<View style={{ alignItems: "center", paddingVertical: 60 }}>
								<ActivityIndicator size="large" color="#1565C0" />
								<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 12 }}>Kinukuha ang concerns mula sa Supabase…</Text>
							</View>
						) : filtered.length ? (
							<View
								style={{
									flexDirection: "row",
									flexWrap: "wrap",
									justifyContent: "space-between",
									marginHorizontal: 24,
									paddingBottom: 24,
								}}>
								{filtered.map((concern) => (
									<ConcernCard
										key={concern.id}
										concern={concern}
										busy={busyId === concern.id}
										onStatusChange={handleStatusChange}
										onDelete={handleDelete}
										onView={setSelected}
									/>
								))}
							</View>
						) : (
							<View style={{ ...CARD_SHADOW, alignItems: "center", paddingVertical: 40, marginHorizontal: 24, marginBottom: 24 }}>
								<Icon name="inbox" size={36} color="#B0BEC5" style={{ marginBottom: 10 }} />
								<Text style={{ color: "#546E7A", fontSize: 13, fontWeight: "600" }}>Walang nahanap na concern</Text>
								<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 3 }}>
									{search || statusFilter !== "all" ? "Subukan baguhin ang search o filter." : "Wala pang concerns mula sa users."}
								</Text>
							</View>
						)}
					</View>
				</View>
			</View>

			{/* Full details + mapa + directions */}
			{selected ? (
				<ConcernDetailModal
					concern={selected}
					busy={busyId === selected.id}
					onClose={() => setSelected(null)}
					onStatusChange={handleStatusChange}
				/>
			) : null}
		</SafeAreaView>
	);
}
