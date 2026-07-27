import { supabase, isSupabaseConfigured } from "./config.js";
import { notifyUsersOfAnnouncement } from "./notifications.js";
import { subscribeToTable } from "./realtime.js";

/** Admin/municipal posts, newest first. */
export async function listAnnouncements({ limit = 50 } = {}) {
	if (!isSupabaseConfigured || !supabase) return [];
	const { data, error } = await supabase
		.from("announcements")
		.select("*")
		.order("created_at", { ascending: false })
		.limit(limit);
	if (error) throw error;
	return data ?? [];
}

/**
 * Create an announcement (admin action).
 * Pagkatapos mag-insert: i-notify ang lahat ng registered users
 * (client-side fan-out + DB trigger bilang backup).
 */
export async function createAnnouncement({ title, body, imageUrl, category = "news", authorName }) {
	if (!isSupabaseConfigured || !supabase) {
		throw new Error("Supabase is not configured.");
	}
	const { data, error } = await supabase
		.from("announcements")
		.insert([
			{
				title,
				body: body ?? null,
				image_url: imageUrl ?? null,
				cover_image_url: imageUrl ?? null,
				category,
				verified: true,
				author_name: authorName || "Pulilan Municipal Office",
				author_handle: "@pulilan.gov",
			},
		])
		.select()
		.single();
	if (error) throw error;

	// Siguraduhing may notification ang users kahit hindi gumana ang DB trigger
	try {
		const { count } = await notifyUsersOfAnnouncement(data);
		data._notifiedCount = count;
	} catch (notifyError) {
		console.warn("notifyUsersOfAnnouncement:", notifyError?.message);
	}

	return data;
}

/** Delete an announcement (admin action). */
export async function deleteAnnouncement(id) {
	if (!isSupabaseConfigured || !supabase) {
		throw new Error("Supabase is not configured.");
	}
	const { error } = await supabase.from("announcements").delete().eq("id", id);
	if (error) throw error;
	return true;
}

/** Live updates for announcements / news feed. */
export function subscribeToAnnouncements(handlers) {
	return subscribeToTable("announcements", handlers);
}
