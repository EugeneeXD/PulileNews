import { supabase, isSupabaseConfigured } from "./config.js";
export { registerAppUser } from "./appUsers.js";

/** Kunin ang lahat ng registered app user IDs. */
export async function listAppUserIds() {
	if (!isSupabaseConfigured || !supabase) return [];
	const { data, error } = await supabase.from("app_users").select("user_id");
	if (error) {
		console.warn("listAppUserIds:", error.message);
		return [];
	}
	return (data || []).map((row) => row.user_id).filter(Boolean);
}

/** Firebase UIDs ng mga admin (is_admin = true sa app_users). */
export async function listAdminUserIds() {
	if (!isSupabaseConfigured || !supabase) return [];
	const { data, error } = await supabase.from("app_users").select("user_id").eq("is_admin", true);
	if (error) {
		console.warn("listAdminUserIds:", error.message);
		return [];
	}
	return (data || []).map((row) => row.user_id).filter(Boolean);
}

/**
 * Map notification type → user tab / admin page.
 * announcement → home | community_event / event_registration → community | concern → concerns
 */
export function getNotificationDestination(notification) {
	const type = notification?.type || "";
	if (type === "community_event" || type === "event_registration") return "community";
	if (type === "concern") return "concerns";
	if (type === "post_like" || type === "post_comment") return "news";
	if (type === "announcement") return "home";
	return "home";
}

/** Shared helper: notify all admins (optional exclude actor). */
async function notifyAdmins(rowsFactory, { excludeUserId } = {}) {
	if (!isSupabaseConfigured || !supabase) return { count: 0 };
	let adminIds = await listAdminUserIds();
	if (excludeUserId) adminIds = adminIds.filter((id) => id !== excludeUserId);
	if (!adminIds.length) {
		console.warn(
			"notifyAdmins: walang admin sa app_users. Mag-login muna bilang admin para mareceive ang like/comment notifs.",
		);
		return { count: 0 };
	}
	const rows = adminIds.map((adminId) => rowsFactory(adminId));
	const { error } = await supabase.from("notifications").insert(rows);
	if (error) throw error;
	return { count: adminIds.length };
}

async function getAnnouncementTitle(postId) {
	if (!postId) return "News post";
	const { data } = await supabase.from("announcements").select("title").eq("id", postId).maybeSingle();
	return data?.title || "News post";
}

/** I-notify ang admins kapag may nag-like ng news/announcement post. */
export async function notifyAdminsOfPostLike({ postId, userId, userName } = {}) {
	if (!postId) return { count: 0 };
	const postTitle = await getAnnouncementTitle(postId);
	const name = userName || "Isang user";
	return notifyAdmins(
		(adminId) => ({
			user_id: adminId,
			title: `New like: ${postTitle}`,
			body: `${name} nag-like ng post mo.`,
			type: "post_like",
			announcement_id: postId,
			read: false,
		}),
		{ excludeUserId: userId },
	);
}

/** I-notify ang admins kapag may bagong comment sa news/announcement post. */
export async function notifyAdminsOfPostComment({
	postId,
	userId,
	userName,
	commentBody,
} = {}) {
	if (!postId) return { count: 0 };
	const postTitle = await getAnnouncementTitle(postId);
	const name = userName || "Isang user";
	const preview = String(commentBody || "").trim().slice(0, 120);
	return notifyAdmins(
		(adminId) => ({
			user_id: adminId,
			title: `New comment: ${postTitle}`,
			body: preview ? `${name}: ${preview}` : `${name} nag-comment sa post.`,
			type: "post_comment",
			announcement_id: postId,
			read: false,
		}),
		{ excludeUserId: userId },
	);
}

/**
 * Manual fan-out (backup kung hindi gumana ang DB trigger).
 * Gumagawa ng notification row para sa bawat registered user.
 */
export async function notifyUsersOfAnnouncement(announcement) {
	if (!isSupabaseConfigured || !supabase || !announcement?.id) return { count: 0 };

	let userIds = await listAppUserIds();

	// Fallback: kunin mula sa concerns kung walang app_users pa
	if (!userIds.length) {
		const { data } = await supabase.from("concerns").select("user_id");
		userIds = [...new Set((data || []).map((r) => r.user_id).filter(Boolean))];
	}

	if (!userIds.length) return { count: 0 };

	// Iwasan ang duplicates kung may DB trigger na nauna
	const { data: existing } = await supabase
		.from("notifications")
		.select("user_id")
		.eq("announcement_id", announcement.id);
	const already = new Set((existing || []).map((row) => row.user_id));
	const missing = userIds.filter((id) => !already.has(id));
	if (!missing.length) return { count: userIds.length };

	const rows = missing.map((userId) => ({
		user_id: userId,
		title: announcement.title,
		body: announcement.body || "",
		type: "announcement",
		announcement_id: announcement.id,
		read: false,
	}));

	const { error } = await supabase.from("notifications").insert(rows);
	if (error) throw error;
	return { count: userIds.length };
}

/**
 * Notify all registered users tungkol sa bagong community / leadership event.
 * Hindi gumagamit ng announcement_id (hiwalay ang table).
 */
export async function notifyUsersOfCommunityEvent(event) {
	if (!isSupabaseConfigured || !supabase || !event?.id) return { count: 0 };

	let userIds = await listAppUserIds();
	if (!userIds.length) {
		const { data } = await supabase.from("concerns").select("user_id");
		userIds = [...new Set((data || []).map((r) => r.user_id).filter(Boolean))];
	}
	if (!userIds.length) return { count: 0 };

	const bodyParts = [
		event.category,
		event.event_date || event.eventDate,
		event.event_time || event.eventTime,
		event.location,
	].filter(Boolean);

	const rows = userIds.map((userId) => ({
		user_id: userId,
		title: `New Community Event: ${event.title}`,
		body: bodyParts.join(" · ") || event.description || "May bagong event sa Community Hub.",
		type: "community_event",
		event_id: event.id,
		read: false,
	}));

	const { error } = await supabase.from("notifications").insert(rows);
	if (error) throw error;
	return { count: userIds.length };
}

/**
 * I-notify ang lahat ng admin kapag may nag-register sa community event.
 */
export async function notifyAdminsOfEventRegistration({
	eventId,
	eventTitle,
	userName,
} = {}) {
	if (!isSupabaseConfigured || !supabase || !eventId) return { count: 0 };

	const adminIds = await listAdminUserIds();
	if (!adminIds.length) {
		console.warn(
			"notifyAdminsOfEventRegistration: walang admin sa app_users. Mag-login muna bilang admin, o i-run ang supabase/admin-registration-notifications.sql.",
		);
		return { count: 0 };
	}

	const name = userName || "Isang user";
	const title = eventTitle || "Community Event";
	const rows = adminIds.map((adminId) => ({
		user_id: adminId,
		title: `New registration: ${title}`,
		body: `${name} nag-register sa event.`,
		type: "event_registration",
		event_id: eventId,
		read: false,
	}));

	const { error } = await supabase.from("notifications").insert(rows);
	if (error) throw error;
	return { count: adminIds.length };
}

/** All notifications for a user, newest first. */
export async function listNotifications(userId, { limit = 50 } = {}) {
	if (!isSupabaseConfigured || !supabase || !userId) return [];
	const { data, error } = await supabase
		.from("notifications")
		.select("*")
		.eq("user_id", userId)
		.order("created_at", { ascending: false })
		.limit(limit);
	if (error) throw error;
	return data ?? [];
}

/** Count of unread notifications for the badge. */
export async function getUnreadCount(userId) {
	if (!isSupabaseConfigured || !supabase || !userId) return 0;
	const { count, error } = await supabase
		.from("notifications")
		.select("id", { count: "exact", head: true })
		.eq("user_id", userId)
		.eq("read", false);
	if (error) throw error;
	return count ?? 0;
}

/** Mark a single notification as read. */
export async function markNotificationRead(id) {
	if (!isSupabaseConfigured || !supabase) return;
	const { error } = await supabase
		.from("notifications")
		.update({ read: true })
		.eq("id", id);
	if (error) throw error;
}

/** Mark every notification for a user as read. */
export async function markAllNotificationsRead(userId) {
	if (!isSupabaseConfigured || !supabase || !userId) return;
	const { error } = await supabase
		.from("notifications")
		.update({ read: true })
		.eq("user_id", userId)
		.eq("read", false);
	if (error) throw error;
}

/**
 * Subscribe to realtime notification inserts for a user.
 * Returns an unsubscribe function.
 */
export function subscribeToNotifications(userId, onInsert) {
	if (!isSupabaseConfigured || !supabase || !userId) return () => {};
	try {
		const channelName = `notifications:${userId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
		const channel = supabase.channel(channelName);
		channel.on(
			"postgres_changes",
			{
				event: "*",
				schema: "public",
				table: "notifications",
				filter: `user_id=eq.${userId}`,
			},
			(payload) => {
				try {
					if (payload.eventType === "INSERT") onInsert?.(payload.new);
				} catch (err) {
					console.warn("subscribeToNotifications handler:", err?.message || err);
				}
			},
		);
		channel.subscribe((status) => {
			if (status === "CHANNEL_ERROR") {
				console.warn("subscribeToNotifications: channel error (check supabase/realtime-all.sql)");
			}
		});
		return () => {
			try {
				supabase.removeChannel(channel);
			} catch {
				// ignore
			}
		};
	} catch (err) {
		console.warn("subscribeToNotifications:", err?.message || err);
		return () => {};
	}
}
