import React, { useCallback, useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import AppHeader, { FLOATING_HEADER_OFFSET } from "../components/AppHeader.jsx";
import BottomNavBar, { FLOATING_NAV_OFFSET } from "../components/BottomNavBar.jsx";
import ConcernCard, { isConcernOwner } from "../components/ConcernCard.jsx";
import ConcernDetailModal from "../components/ConcernDetailModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { isSupabaseConfigured } from "../supabase/config.js";
import { listConcerns, listUserConcerns, subscribeToConcerns } from "../supabase/concerns.js";
import useLiveReload from "../hooks/useLiveReload.js";
import { View, ScrollView, TouchableOpacity, Text, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Concerns({ onNavigate, initialFilter = "all" }) {
	const { user } = useAuth();
	const [filter, setFilter] = useState(initialFilter);
	const [concerns, setConcerns] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [selected, setSelected] = useState(null);

	useEffect(() => {
		setFilter(initialFilter);
	}, [initialFilter]);

	const load = useCallback(async ({ quiet = false } = {}) => {
		if (!isSupabaseConfigured) {
			setLoading(false);
			return;
		}
		if (!quiet) {
			setLoading(true);
			setError("");
		}
		try {
			const data =
				filter === "mine" && user?.uid
					? await listUserConcerns(user.uid)
					: await listConcerns();
			setConcerns(data);
			if (quiet) setError("");
		} catch (err) {
			if (!quiet) setError(err.message || "Hindi ma-load ang concerns.");
		} finally {
			if (!quiet) setLoading(false);
		}
	}, [filter, user?.uid]);

	useEffect(() => {
		load();
	}, [load]);

	// Live: bagong concern / status update mula sa admin → agad sa user (walang refresh)
	useLiveReload(
		() => load({ quiet: true }),
		() =>
			subscribeToConcerns({
				onInsert: (row) => {
					if (!row?.id) return;
					if (filter === "mine" && user?.uid && row.user_id !== user.uid) return;
					setConcerns((prev) => {
						if (prev.some((c) => c.id === row.id)) return prev;
						return [row, ...prev];
					});
				},
				onUpdate: (row) => {
					if (!row?.id) return;
					if (filter === "mine" && user?.uid && row.user_id !== user.uid) return;
					setConcerns((prev) => {
						const exists = prev.some((c) => c.id === row.id);
						if (!exists) return [row, ...prev];
						return prev.map((c) => (c.id === row.id ? { ...c, ...row } : c));
					});
					setSelected((prev) => (prev?.id === row.id ? { ...prev, ...row } : prev));
				},
				onDelete: (row) => {
					if (!row?.id) return;
					setConcerns((prev) => prev.filter((c) => c.id !== row.id));
					setSelected((prev) => (prev?.id === row.id ? null : prev));
				},
			}),
		{ deps: [filter, user?.uid, load], pollMs: 20000 },
	);

	const handleEdited = (updated) =>
		setConcerns((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
	const handleDeleted = (id) => {
		setConcerns((prev) => prev.filter((c) => c.id !== id));
		setSelected((prev) => (prev?.id === id ? null : prev));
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
				<LinearGradient
					start={{ x: 0, y: 0 }}
					end={{ x: 1, y: 1 }}
					colors={["#004D99", "#1565C0"]}
					style={{
						borderRadius: 20,
						paddingVertical: 18,
						paddingHorizontal: 16,
						marginTop: 12,
						marginBottom: 20,
						marginHorizontal: 15,
					}}>
					<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
						<View style={{ backgroundColor: "#FFFFFF33", borderRadius: 14, padding: 12, marginRight: 12 }}>
							<Icon name="forum" size={24} color="#FFFFFF" />
						</View>
						<View style={{ flex: 1 }}>
							<Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "bold" }}>Community Concerns</Text>
							<Text style={{ color: "#FFFFFF", fontSize: 12, opacity: 0.9 }}>
								Pindutin ang concern para sa buong info at live status
							</Text>
						</View>
						<TouchableOpacity
							onPress={() => onNavigate?.("report")}
							activeOpacity={0.85}
							style={{ backgroundColor: "#FFFFFF", borderRadius: 999, padding: 10 }}>
							<Icon name="add" size={20} color="#004D99" />
						</TouchableOpacity>
					</View>
				</LinearGradient>

				<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16, marginHorizontal: 15 }}>
					{[
						{ id: "all", label: "All Concerns" },
						{ id: "mine", label: "My Concerns" },
					].map((tab) => {
						const active = filter === tab.id;
						return (
							<TouchableOpacity
								key={tab.id}
								onPress={() => setFilter(tab.id)}
								activeOpacity={0.85}
								style={{ marginRight: 10 }}>
								{active ? (
									<LinearGradient
										start={{ x: 0, y: 0 }}
										end={{ x: 1, y: 0 }}
										colors={["#004D99", "#1565C0"]}
										style={{ borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18 }}>
										<Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600" }}>{tab.label}</Text>
									</LinearGradient>
								) : (
									<View
										style={{
											borderRadius: 999,
											borderWidth: 1,
											borderColor: "#E0E0E0",
											paddingVertical: 8,
											paddingHorizontal: 18,
										}}>
										<Text style={{ color: "#546E7A", fontSize: 13 }}>{tab.label}</Text>
									</View>
								)}
							</TouchableOpacity>
						);
					})}
					<View style={{ flex: 1 }} />
					<TouchableOpacity onPress={load} style={{ padding: 6 }}>
						<Icon name="refresh" size={20} color="#004D99" />
					</TouchableOpacity>
				</View>

				{!isSupabaseConfigured ? (
					<View style={{ alignItems: "center", paddingVertical: 40, marginHorizontal: 30 }}>
						<Icon name="warning" size={40} color="#F57F17" style={{ marginBottom: 12 }} />
						<Text style={{ color: "#004D99", fontSize: 15, fontWeight: "bold", marginBottom: 6, textAlign: "center" }}>
							Supabase not configured
						</Text>
						<Text style={{ color: "#546E7A", fontSize: 13, textAlign: "center", lineHeight: 20 }}>
							Idagdag ang VITE_SUPABASE_URL at VITE_SUPABASE_ANON_KEY sa .env, tapos i-run ang supabase/schema.sql para gumana ang feed.
						</Text>
					</View>
				) : loading ? (
					<View style={{ paddingVertical: 50 }}>
						<ActivityIndicator color="#004D99" size="large" />
					</View>
				) : error ? (
					<View style={{ alignItems: "center", paddingVertical: 40, marginHorizontal: 30 }}>
						<Text style={{ color: "#E53935", fontSize: 13, textAlign: "center" }}>{error}</Text>
					</View>
				) : concerns.length === 0 ? (
					<View style={{ alignItems: "center", paddingVertical: 40, marginHorizontal: 30 }}>
						<Icon name="forum" size={44} color="#B0BEC5" style={{ marginBottom: 12 }} />
						<Text style={{ color: "#546E7A", fontSize: 14, textAlign: "center", marginBottom: 14 }}>
							{filter === "mine"
								? "Wala ka pang na-post na concern."
								: "Wala pang concerns. Maging una!"}
						</Text>
						<TouchableOpacity onPress={() => onNavigate?.("report")} activeOpacity={0.85}>
							<LinearGradient
								start={{ x: 0, y: 0 }}
								end={{ x: 1, y: 0 }}
								colors={["#004D99", "#1565C0"]}
								style={{ flexDirection: "row", alignItems: "center", borderRadius: 12, paddingVertical: 12, paddingHorizontal: 22 }}>
								<Icon name="add" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
								<Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "600" }}>Post a Concern</Text>
							</LinearGradient>
						</TouchableOpacity>
					</View>
				) : (
					concerns.map((concern) => (
						<ConcernCard
							key={concern.id}
							concern={concern}
							isOwner={isConcernOwner(concern, user?.uid)}
							onEdited={handleEdited}
							onDeleted={handleDeleted}
							onOpen={setSelected}
						/>
					))
				)}
			</ScrollView>
			<BottomNavBar activeTab="concerns" onTabPress={onNavigate} />

			<ConcernDetailModal
				visible={Boolean(selected)}
				concern={selected}
				isOwner={isConcernOwner(selected, user?.uid)}
				onClose={() => setSelected(null)}
			/>
		</SafeAreaView>
	);
}
