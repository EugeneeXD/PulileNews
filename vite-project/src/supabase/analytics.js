import { supabase, isSupabaseConfigured } from "./config.js";
import { listConcerns } from "./concerns.js";
import { listAnnouncements } from "./announcements.js";
import { listCommunityEvents } from "./communityEvents.js";

function ensureReady() {
	if (!isSupabaseConfigured || !supabase) {
		throw new Error("Supabase is not configured.");
	}
}

async function safeCount(table) {
	try {
		const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true });
		if (error) return 0;
		return count ?? 0;
	} catch {
		return 0;
	}
}

/** Lahat ng event registrations (para sa analytics). */
export async function listAllRegistrations({ limit = 500 } = {}) {
	ensureReady();
	const { data, error } = await supabase
		.from("community_event_registrations")
		.select("id, event_id, user_id, user_name, created_at")
		.order("created_at", { ascending: false })
		.limit(limit);
	if (error) {
		if (/does not exist|schema cache/i.test(error.message || "")) return [];
		throw error;
	}
	return data ?? [];
}

/** Bilang ng registered app users. */
export async function countAppUsers() {
	ensureReady();
	return safeCount("app_users");
}

/**
 * Kunin ang buong analytics snapshot mula sa Supabase.
 * Hindi nagsa-save ng bagong tables — gumagamit ng existing data.
 */
export async function fetchAnalyticsSnapshot() {
	ensureReady();

	const [concerns, announcements, events, registrations, appUserCount, likes, comments, saves] =
		await Promise.all([
			listConcerns({ limit: 500 }),
			listAnnouncements({ limit: 200 }),
			listCommunityEvents({ limit: 200 }),
			listAllRegistrations({ limit: 500 }),
			countAppUsers(),
			safeCount("post_likes"),
			safeCount("post_comments"),
			safeCount("post_saves"),
		]);

	return {
		concerns,
		announcements,
		events,
		registrations,
		appUserCount,
		engagement: { likes, comments, saves },
		fetchedAt: new Date().toISOString(),
	};
}
