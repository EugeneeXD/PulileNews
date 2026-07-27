import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, TouchableOpacity, Text, ActivityIndicator, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Icon from "../components/Icon.jsx";
import AdminSidebar from "./AdminSidebar.jsx";
import AdminHeader from "./AdminHeader.jsx";
import { fetchAnalyticsSnapshot } from "../supabase/analytics.js";

const CARD = {
	backgroundColor: "#FFFFFF",
	borderRadius: 16,
	shadowColor: "#1565C012",
	shadowOpacity: 0.1,
	shadowOffset: { width: 0, height: 2 },
	shadowRadius: 8,
	elevation: 8,
};

const RANGES = [
	{ id: "7d", label: "7 days", days: 7 },
	{ id: "30d", label: "30 days", days: 30 },
	{ id: "all", label: "All time", days: null },
];

const CATEGORY_COLORS = ["#1565C0", "#E53935", "#2E7D32", "#F57F17", "#6A1B9A", "#00838F", "#C62828"];

const STATUS_META = {
	pending: { label: "Pending", color: "#F57F17", bg: "#FFF9C4" },
	in_review: { label: "In Review", color: "#1565C0", bg: "#E3F2FD" },
	resolved: { label: "Resolved", color: "#2E7D32", bg: "#E8F5E9" },
};

const URGENCY_BUCKETS = [
	{ id: "danger", label: "Danger", min: 80, max: 101, color: "#E53935", bg: "#FFEBEE" },
	{ id: "health", label: "Health", min: 55, max: 80, color: "#F57F17", bg: "#FFF3E0" },
	{ id: "moderate", label: "Moderate", min: 35, max: 55, color: "#1565C0", bg: "#E3F2FD" },
	{ id: "low", label: "Low / Simple", min: 0, max: 35, color: "#546E7A", bg: "#ECEFF1" },
];

function urgencyScore(concern) {
	if (concern.ai_score != null) return Number(concern.ai_score);
	const base = concern.status === "resolved" ? 15 : concern.status === "in_review" ? 40 : 55;
	const hours = Math.max(0, (Date.now() - new Date(concern.created_at).getTime()) / 3600000);
	return Math.min(99, Math.round(base + Math.max(0, 44 - hours)));
}

function startOfDay(d) {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function inRange(iso, sinceMs) {
	if (sinceMs == null) return true;
	return new Date(iso).getTime() >= sinceMs;
}

function pct(part, total) {
	if (!total) return 0;
	return Math.round((part / total) * 100);
}

function KpiCard({ icon, iconColor, iconBg, value, label, sub, last }) {
	return (
		<View
			style={{
				...CARD,
				flex: 1,
				minWidth: 140,
				paddingVertical: 14,
				paddingHorizontal: 16,
				marginRight: last ? 0 : 12,
				marginBottom: 12,
			}}>
			<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
				<View style={{ backgroundColor: iconBg, borderRadius: 10, padding: 8, marginRight: 10 }}>
					<Icon name={icon} size={18} color={iconColor} />
				</View>
				<Text style={{ color: "#90A4AE", fontSize: 11, flex: 1 }}>{label}</Text>
			</View>
			<Text style={{ color: "#1A237E", fontSize: 24, fontWeight: "bold" }}>{value}</Text>
			{sub ? <Text style={{ color: "#90A4AE", fontSize: 11, marginTop: 2 }}>{sub}</Text> : null}
		</View>
	);
}

function RangePills({ value, onChange }) {
	return (
		<View style={{ flexDirection: "row", alignItems: "center" }}>
			{RANGES.map((r) => {
				const active = value === r.id;
				return (
					<TouchableOpacity
						key={r.id}
						onPress={() => onChange(r.id)}
						activeOpacity={0.85}
						style={{
							backgroundColor: active ? "#1565C0" : "#FFFFFF",
							borderColor: active ? "#1565C0" : "#E3E9F2",
							borderWidth: 1,
							borderRadius: 999,
							paddingVertical: 6,
							paddingHorizontal: 14,
							marginRight: 8,
						}}>
						<Text style={{ color: active ? "#FFFFFF" : "#546E7A", fontSize: 12, fontWeight: active ? "600" : "400" }}>
							{r.label}
						</Text>
					</TouchableOpacity>
				);
			})}
		</View>
	);
}

function BarChart({ title, subtitle, days }) {
	const max = Math.max(1, ...days.map((d) => d.count));
	return (
		<View style={{ ...CARD, flex: 1.4, paddingVertical: 18, paddingHorizontal: 20, marginRight: 12, marginBottom: 12 }}>
			<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
				<View>
					<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>{title}</Text>
					<Text style={{ color: "#90A4AE", fontSize: 11 }}>{subtitle}</Text>
				</View>
				<Text style={{ color: "#1565C0", fontSize: 12, fontWeight: "600" }}>
					{days.reduce((s, d) => s + d.count, 0)} total
				</Text>
			</View>
			<View style={{ flexDirection: "row", alignItems: "flex-end", height: 130 }}>
				{days.map((day) => (
					<View key={day.key} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
						{day.count > 0 && days.length <= 14 ? (
							<Text style={{ color: "#1565C0", fontSize: 9, fontWeight: "bold", marginBottom: 2 }}>{day.count}</Text>
						) : null}
						<View
							style={{
								width: days.length > 14 ? "42%" : "58%",
								height: day.count ? Math.max(8, (day.count / max) * 100) : 3,
								backgroundColor: day.count ? "#1565C0" : "#E3E9F2",
								borderTopLeftRadius: 5,
								borderTopRightRadius: 5,
								borderBottomLeftRadius: 2,
								borderBottomRightRadius: 2,
							}}
						/>
					</View>
				))}
			</View>
			<View style={{ flexDirection: "row", marginTop: 6 }}>
				{days.map((day) => (
					<Text
						key={day.key}
						numberOfLines={1}
						style={{ flex: 1, textAlign: "center", color: "#90A4AE", fontSize: days.length > 14 ? 8 : 10 }}>
						{day.label}
					</Text>
				))}
			</View>
		</View>
	);
}

function BreakdownCard({ title, subtitle, rows, emptyText = "Walang data." }) {
	const max = Math.max(1, ...rows.map((r) => r.count));
	return (
		<View style={{ ...CARD, flex: 1, paddingVertical: 18, paddingHorizontal: 20, marginBottom: 12 }}>
			<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>{title}</Text>
			<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 14 }}>{subtitle}</Text>
			{rows.length ? (
				rows.map((row) => (
					<View key={row.id} style={{ marginBottom: 12 }}>
						<View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 5 }}>
							<View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 8 }}>
								<View
									style={{
										width: 8,
										height: 8,
										borderRadius: 999,
										backgroundColor: row.color,
										marginRight: 8,
									}}
								/>
								<Text numberOfLines={1} style={{ color: "#546E7A", fontSize: 12, flex: 1 }}>
									{row.label}
								</Text>
							</View>
							<Text style={{ color: "#1A237E", fontSize: 12, fontWeight: "bold" }}>
								{row.count} · {row.pct}%
							</Text>
						</View>
						<View style={{ height: 6, backgroundColor: "#F4F7FC", borderRadius: 999 }}>
							<View
								style={{
									width: `${Math.max(4, (row.count / max) * 100)}%`,
									height: 6,
									backgroundColor: row.color,
									borderRadius: 999,
								}}
							/>
						</View>
					</View>
				))
			) : (
				<Text style={{ color: "#90A4AE", fontSize: 12 }}>{emptyText}</Text>
			)}
		</View>
	);
}

function InsightRow({ icon, iconColor, iconBg, title, body }) {
	return (
		<View style={{ flexDirection: "row", marginBottom: 14 }}>
			<View style={{ backgroundColor: iconBg, borderRadius: 10, padding: 8, marginRight: 12, alignSelf: "flex-start" }}>
				<Icon name={icon} size={18} color={iconColor} />
			</View>
			<View style={{ flex: 1 }}>
				<Text style={{ color: "#1A237E", fontSize: 13, fontWeight: "600", marginBottom: 2 }}>{title}</Text>
				<Text style={{ color: "#546E7A", fontSize: 12 }}>{body}</Text>
			</View>
		</View>
	);
}

export default function AdminAnalytics({ onNavigate }) {
	const [range, setRange] = useState("30d");
	const [snapshot, setSnapshot] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const data = await fetchAnalyticsSnapshot();
			setSnapshot(data);
		} catch (err) {
			setError(err?.message || "Hindi makuha ang analytics data.");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	const sinceMs = useMemo(() => {
		const conf = RANGES.find((r) => r.id === range);
		if (!conf?.days) return null;
		const d = startOfDay(new Date());
		d.setDate(d.getDate() - (conf.days - 1));
		return d.getTime();
	}, [range]);

	const chartDays = useMemo(() => {
		const dayCount = range === "7d" ? 7 : range === "30d" ? 30 : 14;
		const concerns = snapshot?.concerns || [];
		const now = new Date();
		const days = [];
		for (let i = dayCount - 1; i >= 0; i--) {
			const day = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
			const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
			const count = concerns.filter((c) => {
				const t = new Date(c.created_at).getTime();
				return t >= day.getTime() && t < next.getTime();
			}).length;
			days.push({
				key: day.toISOString(),
				label:
					dayCount > 14
						? String(day.getDate())
						: day.toLocaleDateString("en-US", { weekday: dayCount <= 7 ? "short" : "narrow" }),
				count,
			});
		}
		return days;
	}, [snapshot, range]);

	const filtered = useMemo(() => {
		const concerns = (snapshot?.concerns || []).filter((c) => inRange(c.created_at, sinceMs));
		const announcements = (snapshot?.announcements || []).filter((a) => inRange(a.created_at, sinceMs));
		const events = (snapshot?.events || []).filter((e) => inRange(e.created_at, sinceMs));
		const registrations = (snapshot?.registrations || []).filter((r) => inRange(r.created_at, sinceMs));
		return { concerns, announcements, events, registrations };
	}, [snapshot, sinceMs]);

	const metrics = useMemo(() => {
		const { concerns, announcements, events, registrations } = filtered;
		const total = concerns.length;
		const pending = concerns.filter((c) => c.status === "pending").length;
		const inReview = concerns.filter((c) => c.status === "in_review").length;
		const resolved = concerns.filter((c) => c.status === "resolved").length;
		const flagged = concerns.filter((c) => c.ai_suspicious === true).length;
		const scored = concerns.filter((c) => c.ai_score != null);
		const avgScore = scored.length
			? Math.round(scored.reduce((s, c) => s + Number(c.ai_score), 0) / scored.length)
			: null;

		const uniqueReporters = new Set(concerns.map((c) => c.user_id).filter(Boolean)).size;

		const statusRows = ["pending", "in_review", "resolved"].map((id) => {
			const count = concerns.filter((c) => c.status === id).length;
			return {
				id,
				label: STATUS_META[id].label,
				color: STATUS_META[id].color,
				count,
				pct: pct(count, total),
			};
		});

		const catCounts = new Map();
		for (const c of concerns) {
			const label = c.category_label || "Others";
			catCounts.set(label, (catCounts.get(label) || 0) + 1);
		}
		const categoryRows = [...catCounts.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, 7)
			.map(([label, count], i) => ({
				id: label,
				label,
				count,
				pct: pct(count, total),
				color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
			}));

		const urgencyRows = URGENCY_BUCKETS.map((b) => {
			const count = concerns.filter((c) => {
				const s = urgencyScore(c);
				return s >= b.min && s < b.max;
			}).length;
			return { id: b.id, label: b.label, color: b.color, count, pct: pct(count, total) };
		});

		const reporterCounts = new Map();
		for (const c of concerns) {
			const key = c.user_id || "anon";
			const prev = reporterCounts.get(key) || { name: c.author_name || "Anonymous", count: 0 };
			prev.count += 1;
			if (c.author_name) prev.name = c.author_name;
			reporterCounts.set(key, prev);
		}
		const topReporters = [...reporterCounts.values()].sort((a, b) => b.count - a.count).slice(0, 5);

		const eventRegCounts = new Map();
		for (const r of registrations) {
			eventRegCounts.set(r.event_id, (eventRegCounts.get(r.event_id) || 0) + 1);
		}
		const topEvents = (snapshot?.events || [])
			.map((e) => ({
				id: e.id,
				title: e.title,
				count: eventRegCounts.get(e.id) || 0,
				category: e.category,
			}))
			.filter((e) => e.count > 0 || filtered.events.some((fe) => fe.id === e.id))
			.sort((a, b) => b.count - a.count)
			.slice(0, 5);

		return {
			total,
			pending,
			inReview,
			resolved,
			flagged,
			avgScore,
			uniqueReporters,
			resolutionRate: pct(resolved, total),
			statusRows,
			categoryRows,
			urgencyRows,
			topReporters,
			topEvents,
			newsCount: announcements.length,
			eventsCount: events.length,
			regsCount: registrations.length,
		};
	}, [filtered, snapshot]);

	const insights = useMemo(() => {
		const items = [];
		if (metrics.total === 0) {
			items.push({
				icon: "inbox",
				iconColor: "#546E7A",
				iconBg: "#ECEFF1",
				title: "Walang concern sa selected range",
				body: "Maghintay ng bagong user reports, o palawakin ang date range.",
			});
			return items;
		}

		const topCat = metrics.categoryRows[0];
		if (topCat) {
			items.push({
				icon: "bar_chart",
				iconColor: "#1565C0",
				iconBg: "#E3F2FD",
				title: `${topCat.label} ang pinakamaraming reports`,
				body: `${topCat.count} concerns (${topCat.pct}%) sa selected period.`,
			});
		}

		items.push({
			icon: "task_alt",
			iconColor: "#2E7D32",
			iconBg: "#E8F5E9",
			title: `${metrics.resolutionRate}% resolution rate`,
			body: `${metrics.resolved} resolved · ${metrics.pending} pending · ${metrics.inReview} in review.`,
		});

		if (metrics.flagged > 0) {
			items.push({
				icon: "warning",
				iconColor: "#E53935",
				iconBg: "#FFEBEE",
				title: `${metrics.flagged} flagged bilang possible fake/troll`,
				body: "I-review ang flagged posts sa Concerns page.",
			});
		}

		if (metrics.avgScore != null) {
			items.push({
				icon: "psychology",
				iconColor: "#6A1B9A",
				iconBg: "#EDE7F6",
				title: `Average AI urgency: ${metrics.avgScore}`,
				body: "Batay sa mga concerns na may Groq AI score.",
			});
		}

		if (metrics.regsCount > 0) {
			items.push({
				icon: "how_to_reg",
				iconColor: "#2E7D32",
				iconBg: "#E8F5E9",
				title: `${metrics.regsCount} community event registrations`,
				body: `${metrics.eventsCount} events posted sa period na ito.`,
			});
		}

		return items.slice(0, 5);
	}, [metrics]);

	const engagement = snapshot?.engagement || { likes: 0, comments: 0, saves: 0 };

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
				<View style={{ flexDirection: "row", alignItems: "stretch", backgroundColor: "#F4F7FC", minHeight: "100vh" }}>
					<AdminSidebar activeItem="analytics" onNavigate={onNavigate} />
					<View style={{ flex: 1 }}>
						<AdminHeader
							title="Analytics"
							subtitle="Concern trends, AI urgency, news & community engagement"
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

						{loading && !snapshot ? (
							<View style={{ alignItems: "center", paddingVertical: 60 }}>
								<ActivityIndicator size="large" color="#1565C0" />
								<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 12 }}>Kinukuha ang analytics…</Text>
							</View>
						) : (
							<ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 32 }}>
								{/* Range + refresh hint */}
								<View
									style={{
										flexDirection: "row",
										alignItems: "center",
										justifyContent: "space-between",
										marginHorizontal: 20,
										marginBottom: 14,
										flexWrap: "wrap",
										gap: 10,
									}}>
									<RangePills value={range} onChange={setRange} />
									<Text style={{ color: "#90A4AE", fontSize: 11 }}>
										{snapshot?.appUserCount ?? 0} registered users · Refresh via Re-run AI Analysis
									</Text>
								</View>

								{/* KPI row */}
								<View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: 20 }}>
									<KpiCard
										icon="campaign"
										iconColor="#1565C0"
										iconBg="#E3F2FD"
										value={metrics.total}
										label="Concerns"
										sub={`${metrics.uniqueReporters} reporters`}
									/>
									<KpiCard
										icon="check_circle"
										iconColor="#2E7D32"
										iconBg="#E8F5E9"
										value={`${metrics.resolutionRate}%`}
										label="Resolution rate"
										sub={`${metrics.resolved} resolved`}
									/>
									<KpiCard
										icon="psychology"
										iconColor="#6A1B9A"
										iconBg="#EDE7F6"
										value={metrics.avgScore ?? "—"}
										label="Avg AI score"
										sub={metrics.flagged ? `${metrics.flagged} flagged` : "No flags"}
									/>
									<KpiCard
										icon="newspaper"
										iconColor="#1565C0"
										iconBg="#E3F2FD"
										value={metrics.newsCount}
										label="News posts"
										sub={`${engagement.likes} likes · ${engagement.comments} comments`}
									/>
									<KpiCard
										icon="how_to_reg"
										iconColor="#2E7D32"
										iconBg="#E8F5E9"
										value={metrics.regsCount}
										label="Event registrations"
										sub={`${metrics.eventsCount} events`}
										last
									/>
								</View>

								{/* Charts */}
								<View style={{ flexDirection: "row", alignItems: "stretch", marginHorizontal: 20, flexWrap: "wrap" }}>
									<BarChart
										title="Concern volume"
										subtitle={
											range === "7d"
												? "Last 7 days"
												: range === "30d"
													? "Last 30 days"
													: "Last 14 days (all-time filter on KPIs)"
										}
										days={chartDays}
									/>
									<BreakdownCard
										title="By status"
										subtitle="Pipeline health"
										rows={metrics.statusRows}
										emptyText="Walang concerns sa range na ito."
									/>
								</View>

								<View style={{ flexDirection: "row", alignItems: "stretch", marginHorizontal: 20, flexWrap: "wrap" }}>
									<View style={{ flex: 1, marginRight: 12, minWidth: 260 }}>
										<BreakdownCard
											title="By category"
											subtitle="Where reports concentrate"
											rows={metrics.categoryRows}
										/>
									</View>
									<View style={{ flex: 1, minWidth: 260 }}>
										<BreakdownCard
											title="AI urgency mix"
											subtitle="Danger ≥ 80 · Health ≥ 55 · Moderate ≥ 35 · Low < 35"
											rows={metrics.urgencyRows}
										/>
									</View>
								</View>

								{/* Bottom insights + lists */}
								<View style={{ flexDirection: "row", alignItems: "flex-start", marginHorizontal: 20, flexWrap: "wrap" }}>
									<View style={{ ...CARD, flex: 1.2, minWidth: 280, padding: 18, marginRight: 12, marginBottom: 12 }}>
										<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold", marginBottom: 4 }}>
											Key insights
										</Text>
										<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 14 }}>
											Auto-generated mula sa live Supabase data
										</Text>
										{insights.map((item) => (
											<InsightRow key={item.title} {...item} />
										))}
									</View>

									<View style={{ ...CARD, flex: 1, minWidth: 240, padding: 18, marginRight: 12, marginBottom: 12 }}>
										<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>Top reporters</Text>
										<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 14 }}>
											Most active users sa range
										</Text>
										{metrics.topReporters.length ? (
											metrics.topReporters.map((r, i) => (
												<View
													key={`${r.name}-${i}`}
													style={{
														flexDirection: "row",
														alignItems: "center",
														marginBottom: 10,
														paddingBottom: 10,
														borderBottomWidth: i < metrics.topReporters.length - 1 ? 1 : 0,
														borderBottomColor: "#F0F3F7",
													}}>
													<View
														style={{
															width: 28,
															height: 28,
															borderRadius: 999,
															backgroundColor: "#E3F2FD",
															alignItems: "center",
															justifyContent: "center",
															marginRight: 10,
														}}>
														<Text style={{ color: "#1565C0", fontSize: 12, fontWeight: "bold" }}>{i + 1}</Text>
													</View>
													<Text numberOfLines={1} style={{ flex: 1, color: "#263238", fontSize: 13 }}>
														{r.name}
													</Text>
													<Text style={{ color: "#1565C0", fontSize: 12, fontWeight: "bold" }}>{r.count}</Text>
												</View>
											))
										) : (
											<Text style={{ color: "#90A4AE", fontSize: 12 }}>Wala pang reporters.</Text>
										)}
									</View>

									<View style={{ ...CARD, flex: 1, minWidth: 240, padding: 18, marginBottom: 12 }}>
										<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>Event registrations</Text>
										<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 14 }}>
											Pinakasikat na community events
										</Text>
										{metrics.topEvents.length ? (
											metrics.topEvents.map((e, i) => (
												<View
													key={e.id}
													style={{
														flexDirection: "row",
														alignItems: "center",
														marginBottom: 10,
														paddingBottom: 10,
														borderBottomWidth: i < metrics.topEvents.length - 1 ? 1 : 0,
														borderBottomColor: "#F0F3F7",
													}}>
													<View
														style={{
															backgroundColor: "#E8F5E9",
															borderRadius: 8,
															padding: 7,
															marginRight: 10,
														}}>
														<Icon name="event" size={16} color="#2E7D32" />
													</View>
													<View style={{ flex: 1 }}>
														<Text numberOfLines={1} style={{ color: "#263238", fontSize: 13, fontWeight: "600" }}>
															{e.title}
														</Text>
														<Text style={{ color: "#90A4AE", fontSize: 11 }}>{e.category || "Event"}</Text>
													</View>
													<Text style={{ color: "#2E7D32", fontSize: 12, fontWeight: "bold" }}>{e.count}</Text>
												</View>
											))
										) : (
											<Text style={{ color: "#90A4AE", fontSize: 12 }}>Wala pang registrations.</Text>
										)}
										<TouchableOpacity
											onPress={() => onNavigate?.("community")}
											activeOpacity={0.85}
											style={{ marginTop: 4, flexDirection: "row", alignItems: "center" }}>
											<Text style={{ color: "#1565C0", fontSize: 12, marginRight: 4 }}>Open Community</Text>
											<Icon name="chevron_right" size={16} color="#1565C0" />
										</TouchableOpacity>
									</View>
								</View>

								{/* Engagement strip */}
								<View
									style={{
										...CARD,
										flexDirection: "row",
										alignItems: "center",
										marginHorizontal: 20,
										paddingVertical: 16,
										paddingHorizontal: 20,
										flexWrap: "wrap",
									}}>
									<View style={{ flex: 1, minWidth: 160, marginRight: 16, marginBottom: 4 }}>
										<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>News engagement</Text>
										<Text style={{ color: "#90A4AE", fontSize: 11 }}>All-time likes, comments, and saves</Text>
									</View>
									{[
										{ label: "Likes", value: engagement.likes, icon: "thumb_up", color: "#1565C0", bg: "#E3F2FD" },
										{ label: "Comments", value: engagement.comments, icon: "chat_bubble", color: "#F57F17", bg: "#FFF9C4" },
										{ label: "Saves", value: engagement.saves, icon: "bookmark", color: "#6A1B9A", bg: "#EDE7F6" },
									].map((item, i, arr) => (
										<View
											key={item.label}
											style={{
												flexDirection: "row",
												alignItems: "center",
												marginRight: i < arr.length - 1 ? 22 : 0,
												marginBottom: 4,
											}}>
											<View style={{ backgroundColor: item.bg, borderRadius: 8, padding: 7, marginRight: 8 }}>
												<Icon name={item.icon} size={16} color={item.color} />
											</View>
											<View>
												<Text style={{ color: "#1A237E", fontSize: 16, fontWeight: "bold" }}>{item.value}</Text>
												<Text style={{ color: "#90A4AE", fontSize: 10 }}>{item.label}</Text>
											</View>
										</View>
									))}
								</View>
							</ScrollView>
						)}
					</View>
				</View>
			</View>
		</SafeAreaView>
	);
}
