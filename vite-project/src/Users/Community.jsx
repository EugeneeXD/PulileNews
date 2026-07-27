import React, { useCallback, useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import AppHeader, { FLOATING_HEADER_OFFSET } from "../components/AppHeader.jsx";
import BottomNavBar, { FLOATING_NAV_OFFSET } from "../components/BottomNavBar.jsx";
import LocationPickerMap from "../components/LocationPickerMap.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { colors, shadows } from "../constants/theme.js";
import {
	listCommunityEvents,
	registerForCommunityEvent,
	unregisterFromCommunityEvent,
	listUserRegisteredEventIds,
	subscribeToCommunityEvents,
} from "../supabase/communityEvents.js";
import { isSupabaseConfigured } from "../supabase/config.js";
import useLiveReload from "../hooks/useLiveReload.js";
import {
	View,
	ScrollView,
	TouchableOpacity,
	Text,
	ImageBackground,
	ActivityIndicator,
	Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";

const HERO_IMAGE = "https://images.unsplash.com/photo-1559027615-cd4628903328?w=900&q=80";
const FALLBACK_EVENT_IMAGE = "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=900&q=80";

const CATEGORY_STYLES = {
	Leadership: { color: colors.primary, bg: colors.primaryBg },
	Workshop: { color: "#6A1B9A", bg: "#EDE7F6" },
	Training: { color: "#2E7D32", bg: "#E8F5E9" },
	Celebration: { color: "#1565C0", bg: "#E3F2FD" },
};

const cardShadow = {
	shadowColor: shadows.primary,
	shadowOpacity: 0.1,
	shadowOffset: { width: 0, height: 4 },
	shadowRadius: 16,
	elevation: 12,
};

function mapEvent(row) {
	const style = CATEGORY_STYLES[row.category] || CATEGORY_STYLES.Leadership;
	return {
		id: row.id,
		title: row.title,
		category: row.category || "Leadership",
		categoryColor: style.color,
		categoryBg: style.bg,
		date: row.event_date || "",
		time: row.event_time || "TBA",
		location: row.location || "Pulilan, Bulacan",
		latitude: row.latitude,
		longitude: row.longitude,
		image: row.image_url || FALLBACK_EVENT_IMAGE,
		description: row.description || "",
		cta: row.cta_label || "Register Now",
		primary: row.is_primary !== false,
	};
}

function EventDetailModal({ event, registered, registering, onClose, onRegister, onUnregister }) {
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
				padding: 16,
			}}>
			<TouchableOpacity
				activeOpacity={1}
				onPress={onClose}
				style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
			/>
			<View
				style={{
					width: "100%",
					maxWidth: 440,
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
					<Text numberOfLines={1} style={{ flex: 1, color: "#1A237E", fontSize: 15, fontWeight: "bold" }}>
						Event Details
					</Text>
					<TouchableOpacity onPress={onClose} activeOpacity={0.85} style={{ padding: 4 }}>
						<Icon name="close" size={20} color="#546E7A" />
					</TouchableOpacity>
				</View>

				<ScrollView style={{ maxHeight: "80vh" }}>
					{event.image ? (
						<Image source={{ uri: event.image }} resizeMode="cover" style={{ width: "100%", height: 180 }} />
					) : null}
					<View style={{ padding: 16 }}>
						<View
							style={{
								alignSelf: "flex-start",
								backgroundColor: event.categoryBg,
								borderRadius: 6,
								paddingVertical: 4,
								paddingHorizontal: 8,
								marginBottom: 8,
							}}>
							<Text style={{ color: event.categoryColor, fontSize: 12, fontWeight: "bold" }}>{event.category}</Text>
						</View>
						<Text style={{ color: "#1A237E", fontSize: 17, fontWeight: "bold", marginBottom: 8 }}>{event.title}</Text>
						{event.description ? (
							<Text style={{ color: "#546E7A", fontSize: 13, lineHeight: 20, marginBottom: 12 }}>
								{event.description}
							</Text>
						) : null}

						<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
							<Icon name="calendar_today" size={16} color="#90A4AE" style={{ marginRight: 8 }} />
							<Text style={{ color: "#546E7A", fontSize: 13 }}>{event.date}</Text>
						</View>
						<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
							<Icon name="schedule" size={16} color="#90A4AE" style={{ marginRight: 8 }} />
							<Text style={{ color: "#546E7A", fontSize: 13 }}>{event.time}</Text>
						</View>
						<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
							<Icon name="place" size={16} color="#E53935" style={{ marginRight: 8 }} />
							<Text style={{ color: "#546E7A", fontSize: 13, flex: 1 }}>{event.location}</Text>
						</View>

						{hasMap ? (
							<View style={{ marginBottom: 14 }}>
								<Text style={{ color: "#1A237E", fontSize: 13, fontWeight: "600", marginBottom: 8 }}>
									Saan ito sa mapa
								</Text>
								<LocationPickerMap
									latitude={event.latitude}
									longitude={event.longitude}
									selectable={false}
									height={200}
								/>
							</View>
						) : null}

						{registered ? (
							<>
								<View
									style={{
										flexDirection: "row",
										alignItems: "center",
										backgroundColor: "#E8F5E9",
										borderRadius: 12,
										padding: 12,
										marginBottom: 10,
									}}>
									<Icon name="check_circle" size={18} color="#2E7D32" style={{ marginRight: 8 }} />
									<Text style={{ color: "#2E7D32", fontSize: 13, fontWeight: "600", flex: 1 }}>
										Naka-register ka na sa event na ito.
									</Text>
								</View>
								<TouchableOpacity
									onPress={onUnregister}
									disabled={registering}
									activeOpacity={0.85}
									style={{
										alignItems: "center",
										borderColor: "#E53935",
										borderRadius: 12,
										borderWidth: 1,
										paddingVertical: 12,
										opacity: registering ? 0.6 : 1,
									}}>
									{registering ? (
										<ActivityIndicator color="#E53935" />
									) : (
										<Text style={{ color: "#E53935", fontSize: 14, fontWeight: "600" }}>Cancel Registration</Text>
									)}
								</TouchableOpacity>
							</>
						) : (
							<TouchableOpacity
								onPress={onRegister}
								disabled={registering}
								activeOpacity={0.85}
								style={{ opacity: registering ? 0.7 : 1 }}>
								<LinearGradient
									start={{ x: 0, y: 0 }}
									end={{ x: 1, y: 0 }}
									colors={["#004D99", "#1565C0"]}
									style={{
										flexDirection: "row",
										justifyContent: "center",
										alignItems: "center",
										borderRadius: 12,
										paddingVertical: 13,
									}}>
									{registering ? (
										<ActivityIndicator color="#FFFFFF" style={{ marginRight: 8 }} />
									) : (
										<Icon name="how_to_reg" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
									)}
									<Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "bold" }}>
										{registering ? "Nire-register..." : "Register for this Event"}
									</Text>
								</LinearGradient>
							</TouchableOpacity>
						)}
					</View>
				</ScrollView>
			</View>
		</View>
	);
}

function EventCard({ event, registered, onPress }) {
	const hasMap = event.latitude != null && event.longitude != null;

	return (
		<View
			style={{
				backgroundColor: "#FFFFFF",
				borderRadius: 18,
				marginBottom: 16,
				overflow: "hidden",
				...cardShadow,
			}}>
			<ImageBackground source={{ uri: event.image }} resizeMode="cover" style={{ height: 160 }}>
				<LinearGradient
					start={{ x: 0, y: 0 }}
					end={{ x: 0, y: 1 }}
					colors={["#00000033", "#00000088"]}
					style={{
						flex: 1,
						paddingTop: 16,
						paddingHorizontal: 16,
						paddingBottom: 14,
						justifyContent: "space-between",
					}}>
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
						{registered ? (
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#2E7D32E6",
									borderRadius: 999,
									paddingVertical: 4,
									paddingHorizontal: 10,
								}}>
								<Icon name="check" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
								<Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "bold" }}>Registered</Text>
							</View>
						) : (
							<View />
						)}
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#004D99E6",
								borderRadius: 999,
								paddingVertical: 4,
								paddingHorizontal: 12,
							}}>
							<Icon name="calendar_today" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
							<Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "bold" }}>{event.date}</Text>
						</View>
					</View>
					<Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "600" }} numberOfLines={2}>
						{event.title}
					</Text>
				</LinearGradient>
			</ImageBackground>

			<View style={{ padding: 16 }}>
				<View
					style={{
						alignSelf: "flex-start",
						backgroundColor: event.categoryBg,
						borderRadius: 6,
						paddingVertical: 4,
						paddingHorizontal: 8,
						marginBottom: 10,
					}}>
					<Text style={{ color: event.categoryColor, fontSize: 12, fontWeight: "bold" }}>{event.category}</Text>
				</View>

				{event.description ? (
					<Text numberOfLines={2} style={{ color: "#546E7A", fontSize: 13, marginBottom: 10 }}>
						{event.description}
					</Text>
				) : null}

				<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
					<Icon name="schedule" size={15} color="#90A4AE" style={{ marginRight: 8 }} />
					<Text style={{ color: "#546E7A", fontSize: 14 }}>{event.time}</Text>
				</View>
				<View style={{ flexDirection: "row", alignItems: "center", marginBottom: hasMap ? 8 : 16 }}>
					<Icon name="place" size={15} color="#E53935" style={{ marginRight: 8 }} />
					<Text style={{ color: "#546E7A", fontSize: 14, flex: 1 }}>{event.location}</Text>
				</View>
				{hasMap ? (
					<View
						style={{
							alignSelf: "flex-start",
							flexDirection: "row",
							alignItems: "center",
							backgroundColor: "#E8F5E9",
							borderRadius: 999,
							paddingVertical: 4,
							paddingHorizontal: 10,
							marginBottom: 14,
						}}>
						<Icon name="map" size={13} color="#2E7D32" style={{ marginRight: 5 }} />
						<Text style={{ color: "#2E7D32", fontSize: 11, fontWeight: "600" }}>May mapa · Open to register</Text>
					</View>
				) : null}

				<TouchableOpacity activeOpacity={0.85} onPress={onPress}>
					{registered ? (
						<View
							style={{
								flexDirection: "row",
								justifyContent: "center",
								alignItems: "center",
								backgroundColor: "#E8F5E9",
								borderRadius: 12,
								paddingVertical: 12,
							}}>
							<Icon name="check_circle" size={16} color="#2E7D32" style={{ marginRight: 8 }} />
							<Text style={{ color: "#2E7D32", fontSize: 14, fontWeight: "600" }}>View Registration</Text>
						</View>
					) : event.primary ? (
						<LinearGradient
							start={{ x: 0, y: 0 }}
							end={{ x: 1, y: 0 }}
							colors={["#004D99", "#1565C0"]}
							style={{
								flexDirection: "row",
								justifyContent: "center",
								alignItems: "center",
								borderRadius: 12,
								paddingVertical: 12,
							}}>
							<Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "600", marginRight: 8 }}>Register Now</Text>
							<Icon name="arrow_forward" size={14} color="#FFFFFF" />
						</LinearGradient>
					) : (
						<View
							style={{
								alignItems: "center",
								borderColor: colors.primary,
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 12,
							}}>
							<Text style={{ color: colors.primary, fontSize: 14, fontWeight: "600" }}>Register Now</Text>
						</View>
					)}
				</TouchableOpacity>
			</View>
		</View>
	);
}

export default function Community({ onNavigate }) {
	const { user, firstName, displayName, photoURL } = useAuth();
	const [events, setEvents] = useState([]);
	const [registeredIds, setRegisteredIds] = useState(new Set());
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [selected, setSelected] = useState(null);
	const [registering, setRegistering] = useState(false);

	const load = useCallback(async ({ quiet = false } = {}) => {
		if (!quiet) {
			setLoading(true);
			setError("");
		}
		try {
			const rows = await listCommunityEvents({ limit: 50 });
			const mapped = rows.map(mapEvent);
			setEvents(mapped);
			if (user?.uid && mapped.length) {
				const ids = await listUserRegisteredEventIds(
					user.uid,
					mapped.map((e) => e.id),
				);
				setRegisteredIds(ids);
			} else {
				setRegisteredIds(new Set());
			}
			if (quiet) setError("");
		} catch (err) {
			if (!quiet) {
				setError(err?.message || "Hindi makuha ang mga events.");
				setEvents([]);
			}
		} finally {
			if (!quiet) setLoading(false);
		}
	}, [user?.uid]);

	useEffect(() => {
		load();
	}, [load]);

	// Live: bagong / updated community event mula sa admin → agad sa user (walang refresh)
	useLiveReload(
		() => load({ quiet: true }),
		() =>
			subscribeToCommunityEvents({
				onInsert: (row) => {
					if (!row?.id) return;
					const mapped = mapEvent(row);
					setEvents((prev) => {
						if (prev.some((e) => e.id === row.id)) return prev;
						return [mapped, ...prev];
					});
				},
				onUpdate: (row) => {
					if (!row?.id) return;
					const mapped = mapEvent(row);
					setEvents((prev) => prev.map((e) => (e.id === row.id ? mapped : e)));
					setSelected((prev) => (prev?.id === row.id ? mapped : prev));
				},
				onDelete: (row) => {
					if (!row?.id) return;
					setEvents((prev) => prev.filter((e) => e.id !== row.id));
					setSelected((prev) => (prev?.id === row.id ? null : prev));
				},
			}),
		{ deps: [load], pollMs: 20000 },
	);

	const handleRegister = async () => {
		if (!selected) return;
		if (!user?.uid) {
			alert("Mag-login muna para mag-register.");
			return;
		}
		setRegistering(true);
		try {
			await registerForCommunityEvent(selected.id, {
				userId: user.uid,
				userName: displayName || firstName || "User",
				userPhoto: photoURL || null,
				userEmail: user.email || null,
				eventTitle: selected.title,
			});
			setRegisteredIds((prev) => new Set([...prev, selected.id]));
			alert("Successful ang registration mo! Kita ka na sa listahan ng admin.");
		} catch (err) {
			alert(err?.message || "Hindi makapag-register.");
		} finally {
			setRegistering(false);
		}
	};

	const handleUnregister = async () => {
		if (!selected || !user?.uid) return;
		if (typeof window !== "undefined" && !window.confirm("I-cancel ang registration mo?")) return;
		setRegistering(true);
		try {
			await unregisterFromCommunityEvent(selected.id, user.uid);
			setRegisteredIds((prev) => {
				const next = new Set(prev);
				next.delete(selected.id);
				return next;
			});
		} catch (err) {
			alert(err?.message || "Hindi ma-cancel ang registration.");
		} finally {
			setRegistering(false);
		}
	};

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<AppHeader variant="main" onNavigate={onNavigate} />
			<ScrollView
				style={{ flex: 1, backgroundColor: "#FFFFFF" }}
				contentContainerStyle={{
					paddingTop: FLOATING_HEADER_OFFSET,
					paddingBottom: FLOATING_NAV_OFFSET,
				}}>
				<View
					style={{
						borderRadius: 20,
						marginTop: 12,
						marginBottom: 24,
						marginHorizontal: 16,
						overflow: "hidden",
					}}>
					<ImageBackground source={{ uri: HERO_IMAGE }} resizeMode="cover" style={{ width: "100%" }}>
						<LinearGradient
							start={{ x: 0, y: 0 }}
							end={{ x: 1, y: 1 }}
							colors={["#004D99DD", "#1565C0CC"]}
							style={{ paddingVertical: 18, paddingHorizontal: 16 }}>
							<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
								<View
									style={{
										backgroundColor: "#FFFFFF33",
										borderRadius: 14,
										padding: 12,
										marginRight: 12,
									}}>
									<Icon name="groups" size={24} color="#FFFFFF" />
								</View>
								<View style={{ flex: 1 }}>
									<Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "bold", marginBottom: 4 }}>
										Community Hub
									</Text>
									<Text style={{ color: "#FFFFFF", fontSize: 12, opacity: 0.92 }}>
										{`Welcome, ${firstName}!`}
									</Text>
								</View>
							</View>
							<Text style={{ color: "#FFFFFF", fontSize: 14, lineHeight: 21, opacity: 0.95 }}>
								Join local leadership events, workshops, and community activities hosted by the Municipality of
								Pulilan.
							</Text>
						</LinearGradient>
					</ImageBackground>
				</View>

				<View
					style={{
						flexDirection: "row",
						justifyContent: "space-between",
						alignItems: "center",
						marginBottom: 16,
						marginHorizontal: 16,
					}}>
					<View style={{ flexDirection: "row", alignItems: "center" }}>
						<Icon name="event" size={20} color={colors.textDark} style={{ marginRight: 8 }} />
						<Text style={{ color: colors.textDark, fontSize: 16, fontWeight: "bold" }}>Upcoming Events</Text>
					</View>
					<TouchableOpacity
						style={{
							flexDirection: "row",
							alignItems: "center",
							backgroundColor: colors.primaryBg,
							borderRadius: 999,
							paddingVertical: 4,
							paddingHorizontal: 12,
						}}
						onPress={load}>
						<Text style={{ color: colors.primary, fontSize: 12, fontWeight: "600" }}>Refresh</Text>
					</TouchableOpacity>
				</View>

				{error ? (
					<View
						style={{
							backgroundColor: "#FFEBEE",
							borderRadius: 12,
							padding: 14,
							marginHorizontal: 16,
							marginBottom: 16,
						}}>
						<Text style={{ color: "#C62828", fontSize: 12 }}>{error}</Text>
					</View>
				) : null}

				<View style={{ marginHorizontal: 16, marginBottom: 28 }}>
					{loading ? (
						<View style={{ alignItems: "center", paddingVertical: 40 }}>
							<ActivityIndicator size="large" color={colors.primary} />
							<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 10 }}>Kinukuha ang mga events…</Text>
						</View>
					) : events.length ? (
						events.map((event) => (
							<EventCard
								key={event.id}
								event={event}
								registered={registeredIds.has(event.id)}
								onPress={() => setSelected(event)}
							/>
						))
					) : (
						<View
							style={{
								backgroundColor: "#FFFFFF",
								borderRadius: 18,
								padding: 24,
								alignItems: "center",
								...cardShadow,
							}}>
							<Icon name="event" size={36} color="#B0BEC5" style={{ marginBottom: 10 }} />
							<Text style={{ color: "#546E7A", fontSize: 14, fontWeight: "600" }}>Wala pang upcoming event</Text>
							<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 4, textAlign: "center" }}>
								Maghintay sa mga leadership events na ipo-post ng munisipyo.
							</Text>
						</View>
					)}
				</View>
			</ScrollView>
			<BottomNavBar activeTab="community" onTabPress={onNavigate} />

			{selected ? (
				<EventDetailModal
					event={selected}
					registered={registeredIds.has(selected.id)}
					registering={registering}
					onClose={() => setSelected(null)}
					onRegister={handleRegister}
					onUnregister={handleUnregister}
				/>
			) : null}
		</SafeAreaView>
	);
}
