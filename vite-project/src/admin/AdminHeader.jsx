import React, { useEffect, useState } from "react";
import { View, TouchableOpacity, Text, ScrollView, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "../components/Icon.jsx";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { logout } from "../firebase/auth.js";
import { listConcerns, subscribeToConcerns } from "../supabase/concerns.js";
import {
	listNotifications,
	markNotificationRead,
	markAllNotificationsRead,
	registerAppUser,
	subscribeToNotifications,
	getNotificationDestination,
} from "../supabase/notifications.js";
import { subscribeToTable } from "../supabase/realtime.js";
import { timeAgo } from "../utils/timeAgo.js";

/** Kailan huling binuksan ng admin ang notifications bell. */
const NOTIF_SEEN_KEY = "admin_notif_seen_at";

const ADMIN_DB_NOTIF_TYPES = new Set([
	"event_registration",
	"community_event",
	"post_like",
	"post_comment",
]);

function countUnread(concerns, dbNotifs, seenAt) {
	const seenTime = seenAt ? new Date(seenAt).getTime() : 0;
	const concernUnread = (concerns || []).filter((c) => {
		const t = new Date(c.created_at).getTime();
		return Number.isFinite(t) && t > seenTime;
	}).length;
	const dbUnread = (dbNotifs || []).filter((n) => !n.read && ADMIN_DB_NOTIF_TYPES.has(n.type)).length;
	return concernUnread + dbUnread;
}

function metaForAdminNotif(type) {
	if (type === "post_like") {
		return { icon: "thumb_up", iconBg: "#E3F2FD", iconColor: "#1565C0" };
	}
	if (type === "post_comment") {
		return { icon: "chat_bubble", iconBg: "#FFF3E0", iconColor: "#E65100" };
	}
	return { icon: "event", iconBg: "#E8F5E9", iconColor: "#2E7D32" };
}

function sortByCreatedAtDesc(a, b) {
	return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
}

/** I-merge ang concern posts + DB notifications para sa admin bell. */
function buildAdminFeed(concerns, dbNotifs) {
	const fromConcerns = (concerns || []).map((c) => ({
		id: `concern-${c.id}`,
		kind: "concern",
		type: "concern",
		title: `New concern: ${c.title}`,
		body: [c.author_name || "Anonymous", c.category_label].filter(Boolean).join(" · "),
		created_at: c.created_at,
		read: false,
		icon: "campaign",
		iconBg: "#E3F2FD",
		iconColor: "#1565C0",
	}));

	const fromDb = (dbNotifs || [])
		.filter((n) => ADMIN_DB_NOTIF_TYPES.has(n.type))
		.map((n) => {
			const meta = metaForAdminNotif(n.type);
			return {
				id: n.id,
				kind: "db",
				type: n.type,
				title: n.title,
				body: n.body || "",
				created_at: n.created_at,
				read: !!n.read,
				event_id: n.event_id,
				announcement_id: n.announcement_id,
				icon: meta.icon,
				iconBg: meta.iconBg,
				iconColor: meta.iconColor,
			};
		});

	return [...fromConcerns, ...fromDb].sort(sortByCreatedAtDesc).slice(0, 30);
}

/** Same pattern as the user AppHeader: avatar → menu → Logout. */
function ProfileMenu({ displayName, onLogout, onClose }) {
	return (
		<>
			<TouchableOpacity
				activeOpacity={1}
				onPress={onClose}
				style={{
					position: "fixed",
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					zIndex: 109,
				}}
			/>
			<View
				style={{
					position: "absolute",
					top: 46,
					right: 0,
					minWidth: 168,
					backgroundColor: "#FFFFFF",
					borderRadius: 14,
					borderWidth: 1,
					borderColor: "#E8ECF2",
					paddingVertical: 8,
					paddingHorizontal: 10,
					zIndex: 110,
					shadowColor: "#000000",
					shadowOpacity: 0.12,
					shadowOffset: { width: 0, height: 8 },
					shadowRadius: 16,
					elevation: 20,
				}}>
				<Text
					numberOfLines={1}
					style={{
						color: "#1A237E",
						fontSize: 13,
						fontWeight: "600",
						marginBottom: 8,
						paddingHorizontal: 6,
					}}>
					{displayName}
				</Text>
				<TouchableOpacity
					onPress={onLogout}
					activeOpacity={0.85}
					style={{
						flexDirection: "row",
						alignItems: "center",
						borderRadius: 10,
						paddingVertical: 10,
						paddingHorizontal: 8,
						backgroundColor: "#FFF5F5",
					}}>
					<Icon name="logout" size={18} color="#E53935" style={{ marginRight: 8 }} />
					<Text style={{ color: "#E53935", fontSize: 13, fontWeight: "600" }}>Logout</Text>
				</TouchableOpacity>
			</View>
		</>
	);
}

function NotificationsPanel({ notifications, loading, seenAt, onClose, onSelect }) {
	const seenTime = seenAt ? new Date(seenAt).getTime() : 0;
	return (
		<>
			<TouchableOpacity
				activeOpacity={1}
				onPress={onClose}
				style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 109 }}
			/>
			<View
				style={{
					position: "absolute",
					top: 44,
					right: 0,
					width: 320,
					maxHeight: 400,
					backgroundColor: "#FFFFFF",
					borderRadius: 14,
					borderWidth: 1,
					borderColor: "#E8ECF2",
					paddingVertical: 8,
					zIndex: 110,
					shadowColor: "#000000",
					shadowOpacity: 0.12,
					shadowOffset: { width: 0, height: 8 },
					shadowRadius: 16,
					elevation: 20,
				}}>
				<Text style={{ color: "#1A237E", fontSize: 14, fontWeight: "bold", paddingHorizontal: 14, paddingVertical: 6 }}>
					Notifications
				</Text>
				<View style={{ height: 1, backgroundColor: "#F0F3F7", marginBottom: 4 }} />
				{loading ? (
					<View style={{ paddingVertical: 24 }}>
						<ActivityIndicator color="#1565C0" />
					</View>
				) : notifications.length === 0 ? (
					<Text style={{ color: "#90A4AE", fontSize: 13, paddingHorizontal: 14, paddingVertical: 20, textAlign: "center" }}>
						Wala pang notification.
					</Text>
				) : (
					<ScrollView style={{ maxHeight: 340 }}>
						{notifications.map((item) => {
							const isNew =
								item.kind === "db"
									? !item.read
									: new Date(item.created_at).getTime() > seenTime;
							return (
								<TouchableOpacity
									key={item.id}
									activeOpacity={0.85}
									onPress={() => onSelect?.(item)}
									style={{
										flexDirection: "row",
										paddingHorizontal: 14,
										paddingVertical: 10,
										backgroundColor: isNew ? "#F0F7FF" : "transparent",
									}}>
									<View
										style={{
											backgroundColor: item.iconBg,
											borderRadius: 999,
											width: 34,
											height: 34,
											alignItems: "center",
											justifyContent: "center",
											marginRight: 10,
										}}>
										<Icon name={item.icon} size={18} color={item.iconColor} />
									</View>
									<View style={{ flex: 1 }}>
										<Text numberOfLines={2} style={{ color: "#263238", fontSize: 13, fontWeight: "600" }}>
											{item.title}
										</Text>
										{item.body ? (
											<Text numberOfLines={1} style={{ color: "#546E7A", fontSize: 12, marginTop: 1 }}>
												{item.body}
											</Text>
										) : null}
										<Text style={{ color: "#B0BEC5", fontSize: 10, marginTop: 2 }}>{timeAgo(item.created_at)}</Text>
									</View>
								</TouchableOpacity>
							);
						})}
					</ScrollView>
				)}
			</View>
		</>
	);
}

export default function AdminHeader({
	title = "Dashboard",
	subtitle = "Welcome back, Admin · Real-time overview",
	onRunAnalysis,
	onNavigate,
	onNotificationPress,
}) {
	const { user, displayName, photoURL } = useAuth();
	const userId = user?.uid;
	const [menuOpen, setMenuOpen] = useState(false);
	const [notifOpen, setNotifOpen] = useState(false);
	const [concerns, setConcerns] = useState([]);
	const [dbNotifs, setDbNotifs] = useState([]);
	const [notifLoading, setNotifLoading] = useState(false);
	const [seenAt, setSeenAt] = useState(() => localStorage.getItem(NOTIF_SEEN_KEY));
	const [panelSeenAt, setPanelSeenAt] = useState(null);
	const [unreadCount, setUnreadCount] = useState(0);

	const notifications = buildAdminFeed(concerns, dbNotifs);

	// Sync badge mula sa concerns + user-driven notifs (registration, etc.)
	useEffect(() => {
		setUnreadCount(countUnread(concerns, dbNotifs, seenAt));
	}, [concerns, dbNotifs, seenAt]);

	// Concerns + registration notifications para sa admin bell.
	useEffect(() => {
		let mounted = true;
		(async () => {
			setNotifLoading(true);
			try {
				if (userId) await registerAppUser(userId, { isAdmin: true });
				const [concernRows, notifRows] = await Promise.all([
					listConcerns({ limit: 15 }),
					userId ? listNotifications(userId, { limit: 30 }) : Promise.resolve([]),
				]);
				if (!mounted) return;
				setConcerns(concernRows);
				setDbNotifs(notifRows);
			} catch {
				// Hindi kritikal ang bell; huwag i-crash ang header.
			} finally {
				if (mounted) setNotifLoading(false);
			}
		})();
		return () => {
			mounted = false;
		};
	}, [userId]);

	// Realtime: bagong concern mula sa user → bump badge
	useEffect(() => {
		return subscribeToConcerns({
			onInsert: (row) => {
				if (!row?.id) return;
				setConcerns((prev) => [row, ...prev.filter((c) => c.id !== row.id)].slice(0, 15));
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
	}, []);

	// Realtime: registration / like / comment → agad tumaas ang bell number
	useEffect(() => {
		if (!userId) return undefined;

		const pushNotif = (row) => {
			if (!row?.id || !ADMIN_DB_NOTIF_TYPES.has(row.type)) return;
			setDbNotifs((prev) => {
				if (prev.some((n) => n.id === row.id)) return prev;
				return [{ ...row, read: row.read === true }, ...prev].slice(0, 40);
			});
			// Agad +1 sa badge — useEffect magre-reconcile mula sa updated list
			if (row.read !== true) {
				setUnreadCount((n) => n + 1);
			}
		};

		const refreshNotifs = async () => {
			try {
				const rows = await listNotifications(userId, { limit: 40 });
				setDbNotifs(rows);
			} catch {
				// ignore
			}
		};

		// Delayed refresh: hintayin munang matapos ang notifyAdminsOfPostLike/Comment
		const refreshSoon = () => {
			setTimeout(refreshNotifs, 600);
		};

		const unsubNotifs = subscribeToNotifications(userId, pushNotif);

		// Backup: pakinggan ang likes/comments → i-refresh ang notif list (badge via useEffect)
		const unsubLikes = subscribeToTable("post_likes", { onInsert: refreshSoon });
		const unsubComments = subscribeToTable("post_comments", { onInsert: refreshSoon });

		return () => {
			unsubNotifs?.();
			unsubLikes?.();
			unsubComments?.();
		};
	}, [userId]);

	/** Buksan ang bell → mawala ang number; mark lahat bilang seen/read. */
	const markBellSeen = () => {
		const now = new Date().toISOString();
		localStorage.setItem(NOTIF_SEEN_KEY, now);
		setSeenAt(now);
		setUnreadCount(0);
		setDbNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
		if (userId) {
			markAllNotificationsRead(userId).catch(() => {});
		}
	};

	const handleBellPress = () => {
		if (!notifOpen) {
			// I-highlight pa rin ang dating bago sa panel, pero clear na ang badge
			setPanelSeenAt(seenAt);
			markBellSeen();
			setNotifOpen(true);
			return;
		}
		setNotifOpen(false);
	};

	const handleSelectNotification = async (item) => {
		setNotifOpen(false);
		markBellSeen();
		if (item.kind === "db" && !item.read) {
			try {
				await markNotificationRead(item.id);
			} catch {
				// ignore
			}
		}
		const dest = getNotificationDestination(item);
		// Like/comment notif → buksan ang News post na may likes + comments
		if (
			(item.type === "post_like" || item.type === "post_comment") &&
			item.announcement_id
		) {
			onNavigate?.({ page: "news", postId: item.announcement_id });
			return;
		}
		onNavigate?.(dest);
	};

	const handleLogout = async () => {
		setMenuOpen(false);
		try {
			await logout();
		} catch {
			// Auth listener will still redirect if sign-out partially succeeds.
		}
	};

	return (
		<View
			style={{
				position: "sticky",
				top: 0,
				flexDirection: "row",
				alignItems: "center",
				backgroundColor: "#FFFFFF",
				paddingVertical: 13,
				paddingHorizontal: 22,
				marginBottom: 18,
				shadowColor: "#1565C012",
				shadowOpacity: 0.1,
				shadowOffset: { width: 0, height: 2 },
				shadowRadius: 16,
				elevation: 16,
				zIndex: 100,
			}}>
			<View>
				<Text style={{ color: "#1A237E", fontSize: 17, fontWeight: "600" }}>{title}</Text>
				<Text style={{ color: "#90A4AE", fontSize: 11 }}>{subtitle}</Text>
			</View>

			<View style={{ flex: 1 }} />

			{/* AI controls: ipakita lang kung may analysis ang page */}
			{onRunAnalysis ? (
				<>
					<View
						style={{
							flexDirection: "row",
							alignItems: "center",
							backgroundColor: "#E8F5E9",
							borderColor: "#2E7D3233",
							borderRadius: 999,
							borderWidth: 1,
							paddingVertical: 6,
							paddingHorizontal: 13,
							marginRight: 10,
						}}>
						<Icon name="auto_awesome" size={15} color="#2E7D32" style={{ marginRight: 9 }} />
						<Text style={{ color: "#2E7D32", fontSize: 11 }}>AI Analysis Active</Text>
					</View>

					<TouchableOpacity onPress={onRunAnalysis} activeOpacity={0.85} style={{ marginRight: 10 }}>
						<LinearGradient
							start={{ x: 0, y: 0 }}
							end={{ x: 0, y: 1 }}
							colors={["#1565C0", "#42A5F5"]}
							style={{
								flexDirection: "row",
								alignItems: "center",
								borderRadius: 12,
								paddingVertical: 8,
								paddingHorizontal: 14,
							}}>
							<Icon name="psychology" size={17} color="#FFFFFF" style={{ marginRight: 11 }} />
							<Text style={{ color: "#FFFFFF", fontSize: 13 }}>Re-run AI Analysis</Text>
						</LinearGradient>
					</TouchableOpacity>
				</>
			) : null}

			{/* Notifications bell: nagno-notify kapag may bagong post si user */}
			<View style={{ position: "relative", zIndex: 110, marginRight: 10 }}>
				{notifOpen ? (
					<NotificationsPanel
						notifications={notifications}
						loading={notifLoading}
						seenAt={panelSeenAt}
						onClose={() => setNotifOpen(false)}
						onSelect={handleSelectNotification}
					/>
				) : null}
				<TouchableOpacity
					onPress={onNotificationPress || handleBellPress}
					activeOpacity={0.85}
					style={{
						backgroundColor: notifOpen ? "#E3F2FD" : "#F4F7FC",
						borderRadius: 999,
						paddingVertical: 7,
						paddingHorizontal: 9,
					}}>
					<Icon name="notifications" size={22} color={notifOpen ? "#1565C0" : "#546E7A"} />
					{/* Badge: hide while open; only unread notifs from users after last open */}
					{!notifOpen && unreadCount > 0 ? (
						<View
							style={{
								position: "absolute",
								top: 2,
								right: 2,
								minWidth: 16,
								height: 16,
								backgroundColor: "#E53935",
								borderColor: "#FFFFFF",
								borderRadius: 999,
								borderWidth: 2,
								alignItems: "center",
								justifyContent: "center",
								paddingHorizontal: 2,
							}}>
							<Text style={{ color: "#FFFFFF", fontSize: 8, fontWeight: "bold" }}>
								{unreadCount > 9 ? "9+" : unreadCount}
							</Text>
						</View>
					) : null}
				</TouchableOpacity>
			</View>

			{/* Avatar + logout menu (kagaya ng user header) */}
			<View style={{ position: "relative", zIndex: 110 }}>
				{menuOpen ? (
					<ProfileMenu
						displayName={displayName}
						onLogout={handleLogout}
						onClose={() => setMenuOpen(false)}
					/>
				) : null}
				<TouchableOpacity
					onPress={() => setMenuOpen((open) => !open)}
					activeOpacity={0.85}
					style={{
						borderColor: menuOpen ? "#1565C0" : "#E3F2FD",
						borderRadius: 999,
						borderWidth: 2,
						padding: 2,
					}}>
					<ProfileAvatar uri={photoURL} name={displayName || "Admin"} size={32} />
				</TouchableOpacity>
			</View>
		</View>
	);
}
