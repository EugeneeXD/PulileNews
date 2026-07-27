import { supabase, isSupabaseConfigured } from "./config.js";

function ensureReady() {
	if (!isSupabaseConfigured || !supabase) {
		throw new Error("Supabase is not configured.");
	}
}

/**
 * Register / refresh an app user row (login).
 * Does not clear is_blocked.
 */
export async function registerAppUser(
	userId,
	{ isAdmin, displayName, email, photoURL } = {},
) {
	if (!isSupabaseConfigured || !supabase || !userId) return null;
	const row = { user_id: userId, last_seen: new Date().toISOString() };
	if (typeof isAdmin === "boolean") row.is_admin = isAdmin;
	if (displayName) row.display_name = displayName;
	if (email) row.email = email;
	if (photoURL) row.photo_url = photoURL;

	const { data, error } = await supabase
		.from("app_users")
		.upsert(row, { onConflict: "user_id" })
		.select("*")
		.maybeSingle();

	if (error) {
		console.warn("registerAppUser:", error.message);
		return null;
	}
	return data;
}

/** Check if a Firebase UID is blocked. */
export async function getUserBlockStatus(userId) {
	if (!isSupabaseConfigured || !supabase || !userId) {
		return { blocked: false, reason: null };
	}
	const { data, error } = await supabase
		.from("app_users")
		.select("is_blocked, blocked_reason")
		.eq("user_id", userId)
		.maybeSingle();
	if (error) {
		console.warn("getUserBlockStatus:", error.message);
		return { blocked: false, reason: null };
	}
	return {
		blocked: Boolean(data?.is_blocked),
		reason: data?.blocked_reason || null,
	};
}

/** Block or unblock a user (admin). */
export async function setUserBlocked(userId, blocked, { reason } = {}) {
	ensureReady();
	if (!userId) throw new Error("Walang user id.");

	const patch = blocked
		? {
				is_blocked: true,
				blocked_at: new Date().toISOString(),
				blocked_reason: reason?.trim() || "Blocked by admin (troll / abuse).",
			}
		: {
				is_blocked: false,
				blocked_at: null,
				blocked_reason: null,
			};

	const { data, error } = await supabase
		.from("app_users")
		.upsert(
			{
				user_id: userId,
				last_seen: new Date().toISOString(),
				...patch,
			},
			{ onConflict: "user_id" },
		)
		.select("*")
		.single();

	if (error) {
		if (/is_blocked|blocked_reason|column|42703/i.test(error.message || "")) {
			throw new Error(
				"Kulang ang block columns. I-run ang supabase/app-users-block.sql sa Supabase → SQL Editor.",
			);
		}
		throw error;
	}
	return data;
}

/**
 * List users for admin management.
 * Merges app_users + concern reporters (counts, troll flags, profile).
 */
export async function listManagedUsers() {
	ensureReady();

	const [usersRes, concernsRes] = await Promise.all([
		supabase
			.from("app_users")
			.select(
				"user_id, display_name, email, photo_url, is_admin, is_blocked, blocked_at, blocked_reason, created_at, last_seen",
			)
			.order("last_seen", { ascending: false }),
		supabase
			.from("concerns")
			.select("user_id, author_name, author_photo, ai_suspicious, created_at")
			.order("created_at", { ascending: false })
			.limit(1000),
	]);

	if (usersRes.error) {
		if (/does not exist|schema cache/i.test(usersRes.error.message || "")) {
			throw new Error(
				"Walang app_users table. I-run ang supabase/news-notifications.sql at app-users-block.sql.",
			);
		}
		if (/is_blocked|display_name|column|42703/i.test(usersRes.error.message || "")) {
			throw new Error(
				"Kulang ang user columns. I-run ang supabase/app-users-block.sql sa Supabase → SQL Editor.",
			);
		}
		throw usersRes.error;
	}
	if (concernsRes.error) throw concernsRes.error;

	const byId = new Map();

	for (const row of usersRes.data || []) {
		byId.set(row.user_id, {
			user_id: row.user_id,
			display_name: row.display_name || null,
			email: row.email || null,
			photo_url: row.photo_url || null,
			is_admin: Boolean(row.is_admin),
			is_blocked: Boolean(row.is_blocked),
			blocked_at: row.blocked_at || null,
			blocked_reason: row.blocked_reason || null,
			created_at: row.created_at || null,
			last_seen: row.last_seen || null,
			concern_count: 0,
			troll_count: 0,
			last_concern_at: null,
		});
	}

	for (const c of concernsRes.data || []) {
		if (!c.user_id) continue;
		let u = byId.get(c.user_id);
		if (!u) {
			u = {
				user_id: c.user_id,
				display_name: c.author_name || null,
				email: null,
				photo_url: c.author_photo || null,
				is_admin: false,
				is_blocked: false,
				blocked_at: null,
				blocked_reason: null,
				created_at: c.created_at || null,
				last_seen: c.created_at || null,
				concern_count: 0,
				troll_count: 0,
				last_concern_at: null,
			};
			byId.set(c.user_id, u);
		}
		u.concern_count += 1;
		if (c.ai_suspicious) u.troll_count += 1;
		if (!u.display_name && c.author_name) u.display_name = c.author_name;
		if (!u.photo_url && c.author_photo) u.photo_url = c.author_photo;
		if (!u.last_concern_at || new Date(c.created_at) > new Date(u.last_concern_at)) {
			u.last_concern_at = c.created_at;
		}
	}

	return [...byId.values()].sort((a, b) => {
		if (a.is_blocked !== b.is_blocked) return a.is_blocked ? -1 : 1;
		if ((b.troll_count || 0) !== (a.troll_count || 0)) return (b.troll_count || 0) - (a.troll_count || 0);
		const at = new Date(a.last_seen || a.last_concern_at || 0).getTime();
		const bt = new Date(b.last_seen || b.last_concern_at || 0).getTime();
		return bt - at;
	});
}
