import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, TouchableOpacity, Text, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Icon from "../components/Icon.jsx";
import AdminSidebar from "./AdminSidebar.jsx";
import AdminHeader from "./AdminHeader.jsx";
import { listConcerns, subscribeToConcerns } from "../supabase/concerns.js";
import { listAnnouncements, subscribeToAnnouncements } from "../supabase/announcements.js";
import { timeAgo } from "../utils/timeAgo.js";

const STATUS_META = {
	pending: { label: "pending", color: "#F57F17", bg: "#FFF9C4", gradient: ["#F57F17", "#FFA726"], trend: "trending_flat" },
	in_review: { label: "in review", color: "#1565C0", bg: "#E3F2FD", gradient: ["#1565C0", "#42A5F5"], trend: "trending_up" },
	resolved: { label: "resolved", color: "#2E7D32", bg: "#E8F5E9", gradient: ["#2E7D32", "#66BB6A"], trend: "trending_flat" },
};

const URGENT_META = { label: "urgent", color: "#E53935", bg: "#FFEBEE", gradient: ["#E53935", "#EF5350"], trend: "trending_up" };

const CATEGORY_COLORS = ["#1565C0", "#E53935", "#2E7D32", "#F57F17", "#6A1B9A"];

const CARD_SHADOW = {
	backgroundColor: "#FFFFFF",
	borderRadius: 16,
	shadowColor: "#1565C012",
	shadowOpacity: 0.1,
	shadowOffset: { width: 0, height: 2 },
	shadowRadius: 8,
	elevation: 8,
};

/**
 * Urgency score: totoong AI/heuristic score lang.
 * Kung wala pang score, huwag mag-imbento ng Danger (dating fallback = ~99).
 */
function urgencyScore(concern) {
	if (concern.ai_score != null) return Number(concern.ai_score);
	return null;
}

function statusMeta(concern, score) {
	if (concern.ai_suspicious) return STATUS_META[concern.status] || STATUS_META.pending;
	if (concern.status !== "resolved" && score != null && score >= 80) return URGENT_META;
	return STATUS_META[concern.status] || STATUS_META.pending;
}

function StatCard({ icon, iconColor, iconBg, value, label, last }) {
	return (
		<View
			style={{
				...CARD_SHADOW,
				flex: 1,
				flexDirection: "row",
				alignItems: "center",
				paddingVertical: 14,
				marginRight: last ? 0 : 12,
			}}>
			<View style={{ backgroundColor: iconBg, borderRadius: 12, padding: 10, marginLeft: 16, marginRight: 14 }}>
				<Icon name={icon} size={22} color={iconColor} />
			</View>
			<View>
				<Text style={{ color: "#1A237E", fontSize: 22, fontWeight: "bold" }}>{value}</Text>
				<Text style={{ color: "#90A4AE", fontSize: 11 }}>{label}</Text>
			</View>
		</View>
	);
}

function WeeklyChart({ days }) {
	const max = Math.max(1, ...days.map((d) => d.count));
	return (
		<View style={{ ...CARD_SHADOW, flex: 1, paddingVertical: 20, paddingHorizontal: 20, marginRight: 12 }}>
			<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
				<View>
					<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>Weekly Concern Reports</Text>
					<Text style={{ color: "#90A4AE", fontSize: 11 }}>Last 7 days activity</Text>
				</View>
				<View
					style={{
						backgroundColor: "#F4F7FC",
						borderColor: "#1565C026",
						borderRadius: 999,
						borderWidth: 1,
						paddingVertical: 4,
						paddingHorizontal: 10,
					}}>
					<Text style={{ color: "#1565C0", fontSize: 11 }}>This Week</Text>
				</View>
			</View>
			<View style={{ flexDirection: "row", alignItems: "flex-end", height: 110 }}>
				{days.map((day) => (
					<View key={day.label} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
						{day.count > 0 && (
							<Text style={{ color: "#1565C0", fontSize: 10, fontWeight: "bold", marginBottom: 3 }}>{day.count}</Text>
						)}
						<View
							style={{
								width: "58%",
								height: day.count ? Math.max(10, (day.count / max) * 84) : 4,
								backgroundColor: day.count ? "#1565C0" : "#E3E9F2",
								borderTopLeftRadius: 6,
								borderTopRightRadius: 6,
								borderBottomLeftRadius: 2,
								borderBottomRightRadius: 2,
							}}
						/>
					</View>
				))}
			</View>
			<View style={{ flexDirection: "row", marginTop: 6 }}>
				{days.map((day) => (
					<Text key={day.label} style={{ flex: 1, textAlign: "center", color: "#90A4AE", fontSize: 10 }}>
						{day.label}
					</Text>
				))}
			</View>
		</View>
	);
}

function CategoryRow({ category, maxPct }) {
	return (
		<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
			<View style={{ width: 8, height: 8, backgroundColor: category.color, borderRadius: 999, marginRight: 10 }} />
			<Text numberOfLines={1} style={{ color: "#546E7A", fontSize: 12, width: 92 }}>
				{category.label}
			</Text>
			<View style={{ flex: 1, height: 6, backgroundColor: "#F4F7FC", borderRadius: 999, marginRight: 12 }}>
				<View
					style={{
						width: `${Math.max(4, (category.pct / Math.max(1, maxPct)) * 100)}%`,
						height: 6,
						backgroundColor: category.color,
						borderRadius: 999,
					}}
				/>
			</View>
			<Text style={{ color: "#1A237E", fontSize: 12, fontWeight: "bold", width: 34, textAlign: "right" }}>
				{category.pct}%
			</Text>
		</View>
	);
}

function PriorityRow({ concern }) {
	const score = urgencyScore(concern);
	const meta = statusMeta(concern, score);
	return (
		<View
			style={{
				flexDirection: "row",
				alignItems: "center",
				backgroundColor: "#FAFBFE",
				borderColor: `${meta.color}33`,
				borderRadius: 12,
				borderWidth: 1,
				paddingVertical: 11,
				paddingHorizontal: 15,
				marginBottom: 8,
			}}>
			<LinearGradient
				start={{ x: 0, y: 0 }}
				end={{ x: 0, y: 1 }}
				colors={meta.gradient}
				style={{ borderRadius: 10, paddingVertical: 10, paddingHorizontal: 11, marginRight: 12, minWidth: 42, alignItems: "center" }}>
				<Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "bold" }}>
					{score == null ? "—" : score}
				</Text>
			</LinearGradient>
			<View style={{ flex: 1 }}>
				<Text numberOfLines={1} style={{ color: "#1A237E", fontSize: 13 }}>
					{concern.title}
				</Text>
				<Text numberOfLines={1} style={{ color: "#90A4AE", fontSize: 11 }}>
					{concern.category_label || "Others"} · {timeAgo(concern.created_at)}
					{concern.author_name ? ` · ${concern.author_name}` : ""}
				</Text>
				{concern.ai_reason ? (
					<View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: 3 }}>
						<Icon name="psychology" size={12} color="#6A1B9A" style={{ marginRight: 5, marginTop: 1 }} />
						<Text numberOfLines={1} style={{ flex: 1, color: "#6A1B9A", fontSize: 11 }}>
							{concern.ai_reason}
						</Text>
					</View>
				) : null}
			</View>
			<View style={{ backgroundColor: meta.bg, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8, marginRight: 6 }}>
				<Text style={{ color: meta.color, fontSize: 10, fontWeight: "bold" }}>{meta.label}</Text>
			</View>
			<Icon name={meta.trend} size={18} color={meta.color} />
		</View>
	);
}

function ActivityRow({ item }) {
	return (
		<View style={{ flexDirection: "row", marginBottom: 14 }}>
			<View style={{ backgroundColor: item.iconBg, borderRadius: 8, padding: 7, marginRight: 10, alignSelf: "flex-start" }}>
				<Icon name={item.icon} size={16} color={item.iconColor} />
			</View>
			<View style={{ flex: 1 }}>
				<Text numberOfLines={2} style={{ color: "#546E7A", fontSize: 12, marginBottom: 1 }}>
					{item.text}
				</Text>
				<Text style={{ color: "#90A4AE", fontSize: 10 }}>{timeAgo(item.time)}</Text>
			</View>
		</View>
	);
}

export default function AdminDashboard({ onNavigate }) {
	const [concerns, setConcerns] = useState([]);
	const [announcements, setAnnouncements] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const [concernRows, announcementRows] = await Promise.all([
				listConcerns({ limit: 200 }),
				listAnnouncements({ limit: 20 }),
			]);
			setConcerns(concernRows);
			setAnnouncements(announcementRows);
		} catch (err) {
			setError(err?.message || "Hindi makuha ang data mula sa Supabase.");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	useEffect(() => {
		const unsubConcerns = subscribeToConcerns({
			onInsert: (row) => {
				if (!row?.id) return;
				setConcerns((prev) => (prev.some((c) => c.id === row.id) ? prev : [row, ...prev]));
			},
			onUpdate: (row) => {
				if (!row?.id) return;
				setConcerns((prev) => prev.map((c) => (c.id === row.id ? { ...c, ...row } : c)));
			},
			onDelete: (row) => {
				if (!row?.id) return;
				setConcerns((prev) => prev.filter((c) => c.id !== row.id));
			},
		});
		const unsubNews = subscribeToAnnouncements({
			onInsert: (row) => {
				if (!row?.id) return;
				setAnnouncements((prev) => (prev.some((a) => a.id === row.id) ? prev : [row, ...prev]));
			},
			onUpdate: (row) => {
				if (!row?.id) return;
				setAnnouncements((prev) => prev.map((a) => (a.id === row.id ? { ...a, ...row } : a)));
			},
			onDelete: (row) => {
				if (!row?.id) return;
				setAnnouncements((prev) => prev.filter((a) => a.id !== row.id));
			},
		});
		return () => {
			unsubConcerns();
			unsubNews();
		};
	}, []);

	const stats = useMemo(() => {
		const total = concerns.length;
		const pending = concerns.filter((c) => c.status === "pending").length;
		const inReview = concerns.filter((c) => c.status === "in_review").length;
		const resolved = concerns.filter((c) => c.status === "resolved").length;
		return { total, pending, inReview, resolved };
	}, [concerns]);

	const weeklyDays = useMemo(() => {
		const days = [];
		const now = new Date();
		for (let i = 6; i >= 0; i--) {
			const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
			const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
			const count = concerns.filter((c) => {
				const t = new Date(c.created_at).getTime();
				return t >= day.getTime() && t < next.getTime();
			}).length;
			days.push({ label: day.toLocaleDateString("en-US", { weekday: "short" }), count });
		}
		return days;
	}, [concerns]);

	const categories = useMemo(() => {
		if (!concerns.length) return [];
		const counts = new Map();
		for (const c of concerns) {
			const label = c.category_label || "Others";
			counts.set(label, (counts.get(label) || 0) + 1);
		}
		return [...counts.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, 5)
			.map(([label, count], i) => ({
				label,
				pct: Math.round((count / concerns.length) * 100),
				color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
			}));
	}, [concerns]);

	const priorityConcerns = useMemo(() => {
		return [...concerns]
			.filter((c) => c.status !== "resolved" && !c.ai_suspicious)
			.sort((a, b) => (urgencyScore(b) ?? -1) - (urgencyScore(a) ?? -1))
			.slice(0, 4);
	}, [concerns]);

	const activity = useMemo(() => {
		const items = [];
		for (const c of concerns.slice(0, 10)) {
			items.push({
				id: `concern-${c.id}`,
				text: `New concern submitted: ${c.title}`,
				time: c.created_at,
				icon: "campaign",
				iconColor: "#1565C0",
				iconBg: "#E3F2FD",
			});
			if (c.status === "resolved") {
				items.push({
					id: `resolved-${c.id}`,
					text: `Concern marked as resolved: ${c.title}`,
					time: c.updated_at || c.created_at,
					icon: "check_circle",
					iconColor: "#2E7D32",
					iconBg: "#E8F5E9",
				});
			}
		}
		for (const a of announcements.slice(0, 5)) {
			items.push({
				id: `announcement-${a.id}`,
				text: `Announcement posted: ${a.title}`,
				time: a.created_at,
				icon: "notifications_active",
				iconColor: "#6A1B9A",
				iconBg: "#EDE7F6",
			});
		}
		return items.sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 6);
	}, [concerns, announcements]);

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
				<View style={{ flexDirection: "row", alignItems: "stretch", backgroundColor: "#F4F7FC", minHeight: "100vh" }}>
					<AdminSidebar activeItem="dashboard" onNavigate={onNavigate} />
					<View style={{ flex: 1 }}>
						<AdminHeader
							title="Dashboard"
							subtitle="Welcome back, Admin · Real-time overview"
							onRunAnalysis={load}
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
									marginHorizontal: 20,
									marginBottom: 14,
								}}>
								<Text style={{ color: "#C62828", fontSize: 12 }}>{error}</Text>
							</View>
						) : null}

						{loading && !concerns.length ? (
							<View style={{ alignItems: "center", paddingVertical: 60 }}>
								<ActivityIndicator size="large" color="#1565C0" />
								<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 12 }}>Kinukuha ang data mula sa Supabase…</Text>
							</View>
						) : (
							<>
								{/* Stat cards */}
								<View style={{ flexDirection: "row", marginBottom: 14, marginHorizontal: 20 }}>
									<StatCard icon="campaign" iconColor="#1565C0" iconBg="#E3F2FD" value={stats.total} label="Total Reports" />
									<StatCard icon="pending_actions" iconColor="#F57F17" iconBg="#FFF9C4" value={stats.pending} label="Pending" />
									<StatCard icon="visibility" iconColor="#1565C0" iconBg="#E3F2FD" value={stats.inReview} label="In Review" />
									<StatCard icon="check_circle" iconColor="#2E7D32" iconBg="#E8F5E9" value={stats.resolved} label="Resolved" last />
								</View>

								{/* AI banner */}
								<LinearGradient
									start={{ x: 0, y: 0 }}
									end={{ x: 0, y: 1 }}
									colors={["#1565C0", "#42A5F5"]}
									style={{
										flexDirection: "row",
										alignItems: "center",
										borderRadius: 16,
										paddingVertical: 14,
										paddingHorizontal: 20,
										marginBottom: 14,
										marginHorizontal: 20,
									}}>
									<View style={{ backgroundColor: "#FFFFFF2E", borderRadius: 12, padding: 8, marginRight: 14 }}>
										<Icon name="psychology" size={22} color="#FFFFFF" />
									</View>
									<View style={{ flex: 1 }}>
										<Text style={{ color: "#FFFFFF", fontSize: 13 }}>AI Priority Analysis Complete</Text>
										<Text style={{ color: "#FFFFFF", fontSize: 11 }}>
											{stats.total} concerns ranked by urgency score · {stats.pending} pending · Last sync: just now
										</Text>
									</View>
									<TouchableOpacity
										onPress={load}
										activeOpacity={0.85}
										style={{
											flexDirection: "row",
											alignItems: "center",
											backgroundColor: "#FFFFFF2E",
											borderRadius: 999,
											paddingVertical: 5,
											paddingHorizontal: 14,
										}}>
										<Icon name="auto_awesome" size={14} color="#FFFFFF" style={{ marginRight: 9 }} />
										<Text style={{ color: "#FFFFFF", fontSize: 11 }}>{loading ? "Syncing…" : "Groq AI"}</Text>
									</TouchableOpacity>
								</LinearGradient>

								{/* Charts row */}
								<View style={{ flexDirection: "row", alignItems: "stretch", marginBottom: 20, marginHorizontal: 20 }}>
									<WeeklyChart days={weeklyDays} />
									<View style={{ ...CARD_SHADOW, width: 300, paddingVertical: 16, paddingHorizontal: 20 }}>
										<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>By Category</Text>
										<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 14 }}>Concern distribution</Text>
										{categories.length ? (
											categories.map((cat) => (
												<CategoryRow key={cat.label} category={cat} maxPct={categories[0]?.pct || 1} />
											))
										) : (
											<Text style={{ color: "#90A4AE", fontSize: 12 }}>Wala pang concerns.</Text>
										)}
									</View>
								</View>

								{/* Priority + Activity */}
								<View style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 24, marginHorizontal: 20 }}>
									<View style={{ flex: 1.6, marginRight: 12 }}>
										<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
											<View style={{ flex: 1 }}>
												<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>Top Priority Concerns</Text>
												<Text style={{ color: "#90A4AE", fontSize: 11 }}>AI-ranked by urgency score</Text>
											</View>
											<Text style={{ color: "#1565C0", fontSize: 12, marginRight: 4 }}>View All</Text>
											<Icon name="chevron_right" size={16} color="#1565C0" />
										</View>
										{priorityConcerns.length ? (
											priorityConcerns.map((concern) => <PriorityRow key={concern.id} concern={concern} />)
										) : (
											<View style={{ ...CARD_SHADOW, padding: 18 }}>
												<Text style={{ color: "#90A4AE", fontSize: 12 }}>
													Walang naka-pending na concern. Lahat ay resolved na. 🎉
												</Text>
											</View>
										)}
									</View>

									<View style={{ flex: 1 }}>
										<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
											<Text style={{ flex: 1, color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>Recent Activity</Text>
											<Text style={{ color: "#1565C0", fontSize: 11 }}>See all</Text>
										</View>
										<View style={{ ...CARD_SHADOW, paddingVertical: 16, paddingHorizontal: 16 }}>
											{activity.length ? (
												activity.map((item) => <ActivityRow key={item.id} item={item} />)
											) : (
												<Text style={{ color: "#90A4AE", fontSize: 12 }}>Wala pang activity.</Text>
											)}
										</View>
									</View>
								</View>
							</>
						)}
					</View>
				</View>
			</View>
		</SafeAreaView>
	);
}
