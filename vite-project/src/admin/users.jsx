import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, TouchableOpacity, Text, TextInput, ActivityIndicator, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Icon from "../components/Icon.jsx";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import AdminSidebar from "./AdminSidebar.jsx";
import AdminHeader from "./AdminHeader.jsx";
import { listManagedUsers, setUserBlocked } from "../supabase/appUsers.js";
import { useAuth } from "../context/AuthContext.jsx";
import { timeAgo } from "../utils/timeAgo.js";

const CARD_SHADOW = {
	backgroundColor: "#FFFFFF",
	borderRadius: 16,
	shadowColor: "#1565C012",
	shadowOpacity: 0.1,
	shadowOffset: { width: 0, height: 4 },
	shadowRadius: 12,
	elevation: 3,
};

const FILTERS = [
	{ id: "all", label: "All Users" },
	{ id: "active", label: "Active" },
	{ id: "blocked", label: "Blocked" },
	{ id: "trolls", label: "Has Troll Posts" },
];

function StatPill({ icon, iconColor, iconBg, value, label }) {
	return (
		<View
			style={{
				...CARD_SHADOW,
				flex: 1,
				minWidth: 140,
				flexDirection: "row",
				alignItems: "center",
				paddingVertical: 12,
				paddingHorizontal: 14,
				marginRight: 12,
				marginBottom: 12,
			}}>
			<View style={{ backgroundColor: iconBg, borderRadius: 12, padding: 8, marginRight: 12 }}>
				<Icon name={icon} size={18} color={iconColor} />
			</View>
			<View>
				<Text style={{ color: "#1A237E", fontSize: 18, fontWeight: "bold" }}>{value}</Text>
				<Text style={{ color: "#90A4AE", fontSize: 11 }}>{label}</Text>
			</View>
		</View>
	);
}

function UserRow({ user, busy, onBlock, onUnblock }) {
	const blocked = Boolean(user.is_blocked);
	return (
		<View
			style={{
				...CARD_SHADOW,
				flexDirection: "row",
				alignItems: "center",
				paddingVertical: 14,
				paddingHorizontal: 16,
				marginBottom: 10,
				borderWidth: 1,
				borderColor: blocked ? "#FFCDD2" : "#E8EEF7",
			}}>
			<ProfileAvatar uri={user.photo_url} name={user.display_name || "User"} size={44} />
			<View style={{ flex: 1, marginLeft: 12, marginRight: 10 }}>
				<View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
					<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "600" }}>
						{user.display_name || "Unknown user"}
					</Text>
					{user.is_admin ? (
						<View style={{ backgroundColor: "#E3F2FD", borderRadius: 999, paddingVertical: 2, paddingHorizontal: 8 }}>
							<Text style={{ color: "#1565C0", fontSize: 10, fontWeight: "bold" }}>Admin</Text>
						</View>
					) : null}
					{blocked ? (
						<View style={{ backgroundColor: "#FFEBEE", borderRadius: 999, paddingVertical: 2, paddingHorizontal: 8 }}>
							<Text style={{ color: "#C62828", fontSize: 10, fontWeight: "bold" }}>Blocked</Text>
						</View>
					) : null}
					{user.troll_count > 0 ? (
						<View style={{ backgroundColor: "#FFF3E0", borderRadius: 999, paddingVertical: 2, paddingHorizontal: 8 }}>
							<Text style={{ color: "#E65100", fontSize: 10, fontWeight: "bold" }}>
								{user.troll_count} troll
							</Text>
						</View>
					) : null}
				</View>
				{user.email ? (
					<Text numberOfLines={1} style={{ color: "#546E7A", fontSize: 12, marginTop: 2 }}>
						{user.email}
					</Text>
				) : null}
				<Text numberOfLines={1} style={{ color: "#90A4AE", fontSize: 11, marginTop: 2 }}>
					{user.concern_count} reports
					{user.last_seen ? ` · last seen ${timeAgo(user.last_seen)}` : ""}
					{user.last_concern_at ? ` · last post ${timeAgo(user.last_concern_at)}` : ""}
				</Text>
				{blocked && user.blocked_reason ? (
					<Text numberOfLines={2} style={{ color: "#C62828", fontSize: 11, marginTop: 4 }}>
						{user.blocked_reason}
					</Text>
				) : null}
				<Text numberOfLines={1} style={{ color: "#B0BEC5", fontSize: 10, marginTop: 3 }}>
					UID: {user.user_id}
				</Text>
			</View>

			{user.is_admin ? (
				<Text style={{ color: "#90A4AE", fontSize: 11 }}>Protected</Text>
			) : blocked ? (
				<TouchableOpacity
					disabled={busy}
					onPress={() => onUnblock(user)}
					activeOpacity={0.85}
					style={{
						flexDirection: "row",
						alignItems: "center",
						backgroundColor: "#E8F5E9",
						borderRadius: 10,
						paddingVertical: 8,
						paddingHorizontal: 12,
						opacity: busy ? 0.6 : 1,
					}}>
					{busy ? (
						<ActivityIndicator size="small" color="#2E7D32" />
					) : (
						<>
							<Icon name="lock_open" size={16} color="#2E7D32" style={{ marginRight: 6 }} />
							<Text style={{ color: "#2E7D32", fontSize: 12, fontWeight: "600" }}>Unblock</Text>
						</>
					)}
				</TouchableOpacity>
			) : (
				<TouchableOpacity
					disabled={busy}
					onPress={() => onBlock(user)}
					activeOpacity={0.85}
					style={{
						flexDirection: "row",
						alignItems: "center",
						backgroundColor: "#FFEBEE",
						borderRadius: 10,
						paddingVertical: 8,
						paddingHorizontal: 12,
						opacity: busy ? 0.6 : 1,
					}}>
					{busy ? (
						<ActivityIndicator size="small" color="#C62828" />
					) : (
						<>
							<Icon name="block" size={16} color="#C62828" style={{ marginRight: 6 }} />
							<Text style={{ color: "#C62828", fontSize: 12, fontWeight: "600" }}>Block</Text>
						</>
					)}
				</TouchableOpacity>
			)}
		</View>
	);
}

export default function AdminUsers({ onNavigate }) {
	const { user: adminUser } = useAuth();
	const [users, setUsers] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [search, setSearch] = useState("");
	const [filter, setFilter] = useState("all");
	const [busyId, setBusyId] = useState(null);

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const rows = await listManagedUsers();
			setUsers(rows);
		} catch (err) {
			setError(err?.message || "Hindi makuha ang users.");
			setUsers([]);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	const stats = useMemo(() => {
		return {
			total: users.length,
			blocked: users.filter((u) => u.is_blocked).length,
			trolls: users.filter((u) => u.troll_count > 0).length,
			admins: users.filter((u) => u.is_admin).length,
		};
	}, [users]);

	const filtered = useMemo(() => {
		const q = search.trim().toLowerCase();
		return users.filter((u) => {
			if (filter === "blocked" && !u.is_blocked) return false;
			if (filter === "active" && u.is_blocked) return false;
			if (filter === "trolls" && !(u.troll_count > 0)) return false;
			if (!q) return true;
			return [u.display_name, u.email, u.user_id, u.blocked_reason]
				.filter(Boolean)
				.some((f) => String(f).toLowerCase().includes(q));
		});
	}, [users, search, filter]);

	const handleBlock = async (row) => {
		if (!row?.user_id || row.is_admin) return;
		if (row.user_id === adminUser?.uid) {
			setError("Hindi mo pwedeng i-block ang sarili mo.");
			return;
		}
		const reason =
			typeof window !== "undefined"
				? window.prompt(
						`I-block si ${row.display_name || "user"}? Maglagay ng reason (hal. troll posts):`,
						row.troll_count > 0
							? `Repeated troll / unrelated posts (${row.troll_count})`
							: "Troll / abuse / spam posting",
					)
				: "Blocked by admin";
		if (reason == null) return;

		setBusyId(row.user_id);
		setError(null);
		try {
			const updated = await setUserBlocked(row.user_id, true, { reason });
			setUsers((prev) =>
				prev.map((u) =>
					u.user_id === row.user_id
						? {
								...u,
								is_blocked: true,
								blocked_at: updated.blocked_at,
								blocked_reason: updated.blocked_reason,
							}
						: u,
				),
			);
		} catch (err) {
			setError(err?.message || "Hindi ma-block ang user.");
		} finally {
			setBusyId(null);
		}
	};

	const handleUnblock = async (row) => {
		if (!row?.user_id) return;
		if (typeof window !== "undefined" && !window.confirm(`I-unblock si ${row.display_name || "user"}?`)) {
			return;
		}
		setBusyId(row.user_id);
		setError(null);
		try {
			await setUserBlocked(row.user_id, false);
			setUsers((prev) =>
				prev.map((u) =>
					u.user_id === row.user_id
						? { ...u, is_blocked: false, blocked_at: null, blocked_reason: null }
						: u,
				),
			);
		} catch (err) {
			setError(err?.message || "Hindi ma-unblock ang user.");
		} finally {
			setBusyId(null);
		}
	};

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
				<View style={{ flexDirection: "row", alignItems: "stretch", backgroundColor: "#F4F7FC", minHeight: "100vh" }}>
					<AdminSidebar activeItem="users" onNavigate={onNavigate} />
					<View style={{ flex: 1 }}>
						<AdminHeader
							title="Users"
							subtitle="Tingnan ang mga users at i-block ang mga nagte-troll"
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

						<ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 40 }}>
							<View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: 24 }}>
								<StatPill icon="group" iconColor="#1565C0" iconBg="#E3F2FD" value={stats.total} label="Total users" />
								<StatPill icon="check_circle" iconColor="#2E7D32" iconBg="#E8F5E9" value={stats.total - stats.blocked} label="Active" />
								<StatPill icon="block" iconColor="#C62828" iconBg="#FFEBEE" value={stats.blocked} label="Blocked" />
								<StatPill icon="warning" iconColor="#E65100" iconBg="#FFF3E0" value={stats.trolls} label="With troll posts" />
							</View>

							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									marginHorizontal: 24,
									marginBottom: 14,
									flexWrap: "wrap",
									gap: 10,
								}}>
								<View
									style={{
										flex: 1,
										minWidth: 220,
										flexDirection: "row",
										alignItems: "center",
										backgroundColor: "#FFFFFF",
										borderColor: "#E0E0E0",
										borderWidth: 1,
										borderRadius: 12,
										paddingHorizontal: 12,
										paddingVertical: 8,
									}}>
									<Icon name="search" size={18} color="#90A4AE" style={{ marginRight: 8 }} />
									<TextInput
										value={search}
										onChangeText={setSearch}
										placeholder="Search name, email, UID..."
										placeholderTextColor="#90A4AE"
										style={{ flex: 1, fontSize: 13, color: "#263238", outlineStyle: "none" }}
									/>
								</View>
								<TouchableOpacity
									onPress={load}
									activeOpacity={0.85}
									style={{
										flexDirection: "row",
										alignItems: "center",
										backgroundColor: "#E3F2FD",
										borderRadius: 10,
										paddingVertical: 10,
										paddingHorizontal: 14,
									}}>
									<Icon name="refresh" size={16} color="#1565C0" style={{ marginRight: 6 }} />
									<Text style={{ color: "#1565C0", fontSize: 12, fontWeight: "600" }}>Refresh</Text>
								</TouchableOpacity>
							</View>

							<View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: 24, marginBottom: 16 }}>
								{FILTERS.map((f) => {
									const active = filter === f.id;
									return (
										<TouchableOpacity
											key={f.id}
											onPress={() => setFilter(f.id)}
											activeOpacity={0.85}
											style={{
												backgroundColor: active ? "#1565C0" : "#FFFFFF",
												borderColor: active ? "#1565C0" : "#E0E0E0",
												borderWidth: 1,
												borderRadius: 999,
												paddingVertical: 7,
												paddingHorizontal: 14,
												marginRight: 8,
												marginBottom: 8,
											}}>
											<Text style={{ color: active ? "#FFFFFF" : "#546E7A", fontSize: 12 }}>{f.label}</Text>
										</TouchableOpacity>
									);
								})}
							</View>

							<View style={{ marginHorizontal: 24 }}>
								{loading ? (
									<View style={{ alignItems: "center", paddingVertical: 48 }}>
										<ActivityIndicator size="large" color="#1565C0" />
										<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 10 }}>Kinukuha ang users…</Text>
									</View>
								) : filtered.length ? (
									filtered.map((u) => (
										<UserRow
											key={u.user_id}
											user={u}
											busy={busyId === u.user_id}
											onBlock={handleBlock}
											onUnblock={handleUnblock}
										/>
									))
								) : (
									<View style={{ alignItems: "center", paddingVertical: 48 }}>
										<Icon name="group_off" size={40} color="#B0BEC5" />
										<Text style={{ color: "#546E7A", fontSize: 13, marginTop: 12, textAlign: "center" }}>
											Walang nahanap na user. Subukan baguhin ang search o filter.
										</Text>
									</View>
								)}
							</View>
						</ScrollView>
					</View>
				</View>
			</View>
		</SafeAreaView>
	);
}
