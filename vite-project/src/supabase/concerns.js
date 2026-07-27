import { supabase, isSupabaseConfigured, CONCERN_BUCKET } from "./config.js";
import { subscribeToTable } from "./realtime.js";

function ensureReady() {
	if (!isSupabaseConfigured || !supabase) {
		throw new Error(
			"Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.",
		);
	}
}

function wrapSupabaseError(error) {
	const msg = error?.message || String(error);
	if (/bucket not found/i.test(msg)) {
		return new Error(
			'Walang storage bucket na "concern-images". I-run ang supabase/storage-bucket.sql sa SQL Editor.',
		);
	}
	if (/could not find the table.*concerns/i.test(msg) || /relation.*concerns.*does not exist/i.test(msg)) {
		return new Error(
			'Walang table na public.concerns. I-run ang supabase/concerns-table.sql (o buong schema.sql) sa Supabase SQL Editor, tapos subukan ulit.',
		);
	}
	return error;
}

/** Upload a File/Blob to the concern-images bucket and return its public URL. */
export async function uploadConcernImage(file, userId) {
	ensureReady();
	if (!file) throw new Error("Walang photo na i-upload.");

	const mime = file.type || "image/jpeg";
	let ext = "jpg";
	if (mime.includes("png")) ext = "png";
	else if (mime.includes("webp")) ext = "webp";
	else if (file.name?.includes(".")) {
		ext = file.name.split(".").pop().toLowerCase();
	}

	const uploadBody =
		file instanceof File
			? file
			: new File([file], `concern-${Date.now()}.${ext}`, { type: mime });

	const path = `${userId || "anon"}/${Date.now()}-${Math.random()
		.toString(36)
		.slice(2, 8)}.${ext}`;

	const { error } = await supabase.storage
		.from(CONCERN_BUCKET)
		.upload(path, uploadBody, {
			cacheControl: "3600",
			upsert: false,
			contentType: mime,
		});
	if (error) throw wrapSupabaseError(error);

	const { data } = supabase.storage.from(CONCERN_BUCKET).getPublicUrl(path);
	return data.publicUrl;
}

/** Create a new concern (user post). */
export async function createConcern(payload) {
	ensureReady();

	// Pigilan ang blocked users sa pag-post
	if (payload?.user_id) {
		const { data: appUser } = await supabase
			.from("app_users")
			.select("is_blocked, blocked_reason")
			.eq("user_id", payload.user_id)
			.maybeSingle();
		if (appUser?.is_blocked) {
			throw new Error(
				appUser.blocked_reason
					? `Account blocked: ${appUser.blocked_reason}`
					: "Na-block ang account mo. Hindi ka pwedeng mag-post.",
			);
		}
	}

	const { data, error } = await supabase
		.from("concerns")
		.insert([payload])
		.select()
		.single();
	if (error) throw wrapSupabaseError(error);
	return data;
}

/** Public feed: all concerns, newest first. */
export async function listConcerns({ limit = 50 } = {}) {
	ensureReady();
	const { data, error } = await supabase
		.from("concerns")
		.select("*")
		.order("created_at", { ascending: false })
		.limit(limit);
	if (error) throw wrapSupabaseError(error);
	return data ?? [];
}

/** Count concerns, optionally only those created after a given ISO timestamp. */
export async function countConcernsSince(sinceIso) {
	ensureReady();
	let query = supabase.from("concerns").select("id", { count: "exact", head: true });
	if (sinceIso) query = query.gt("created_at", sinceIso);
	const { count, error } = await query;
	if (error) throw wrapSupabaseError(error);
	return count ?? 0;
}

/** A single user's concerns. */
export async function listUserConcerns(userId, { limit = 50 } = {}) {
	ensureReady();
	const { data, error } = await supabase
		.from("concerns")
		.select("*")
		.eq("user_id", userId)
		.order("created_at", { ascending: false })
		.limit(limit);
	if (error) throw wrapSupabaseError(error);
	return data ?? [];
}

/** Update an existing concern. */
export async function updateConcern(id, patch) {
	ensureReady();
	const { data, error } = await supabase
		.from("concerns")
		.update({ ...patch, updated_at: new Date().toISOString() })
		.eq("id", id)
		.select()
		.single();
	if (error) throw wrapSupabaseError(error);
	return data;
}

/** Delete a concern. */
export async function deleteConcern(id) {
	ensureReady();
	const { error } = await supabase.from("concerns").delete().eq("id", id);
	if (error) throw wrapSupabaseError(error);
	return true;
}

/**
 * Realtime: INSERT / UPDATE / DELETE sa concerns table.
 * Returns unsubscribe function.
 * Kung hindi pa naka-enable ang realtime, i-run ang supabase/realtime-all.sql.
 */
export function subscribeToConcerns(handlers = {}) {
	return subscribeToTable("concerns", handlers);
}
