import { supabase, isSupabaseConfigured } from "./config.js";
import { notifyAdminsOfPostLike, notifyAdminsOfPostComment } from "./notifications.js";

function ensureReady() {
	if (!isSupabaseConfigured || !supabase) {
		throw new Error("Supabase is not configured.");
	}
}

function countByPost(rows, postIdKey = "post_id") {
	const map = new Map();
	for (const row of rows || []) {
		const id = row[postIdKey];
		map.set(id, (map.get(id) || 0) + 1);
	}
	return map;
}

function wrapFeedError(error) {
	const msg = error?.message || "";
	if (/announcements/i.test(msg) && /does not exist|schema cache/i.test(msg)) {
		return new Error("Walang table na announcements. I-run ang supabase/feed-engagement.sql sa SQL Editor.");
	}
	if (/post_likes|post_comments|post_saves/i.test(msg) && /does not exist/i.test(msg)) {
		return new Error("Kulang ang feed tables. I-run ang buong supabase/feed-engagement.sql.");
	}
	return error;
}

/** Home feed with engagement counts and current user flags. */
export async function listFeedPosts({ category = "all", userId, limit = 50 } = {}) {
	ensureReady();

	let query = supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(limit);

	if (category && category !== "all") {
		query = query.eq("category", category);
	}

	const { data: posts, error } = await query;
	if (error) throw wrapFeedError(error);
	if (!posts?.length) return [];

	const ids = posts.map((p) => p.id);

	const [likesRes, commentsRes, savesRes] = await Promise.all([
		supabase.from("post_likes").select("post_id, user_id").in("post_id", ids),
		supabase.from("post_comments").select("post_id").in("post_id", ids),
		supabase.from("post_saves").select("post_id, user_id").in("post_id", ids),
	]);

	if (likesRes.error) throw likesRes.error;
	if (commentsRes.error) throw commentsRes.error;
	if (savesRes.error) throw savesRes.error;

	const likeCounts = countByPost(likesRes.data);
	const commentCounts = countByPost(commentsRes.data);
	const saveCounts = countByPost(savesRes.data);

	const liked = new Set();
	const saved = new Set();
	if (userId) {
		for (const row of likesRes.data || []) {
			if (row.user_id === userId) liked.add(row.post_id);
		}
		for (const row of savesRes.data || []) {
			if (row.user_id === userId) saved.add(row.post_id);
		}
	}

	return posts.map((post) => ({
		...post,
		like_count: likeCounts.get(post.id) || 0,
		comment_count: commentCounts.get(post.id) || 0,
		save_count: saveCounts.get(post.id) || 0,
		liked_by_me: liked.has(post.id),
		saved_by_me: saved.has(post.id),
	}));
}

export async function togglePostLike(postId, userId, { userName } = {}) {
	ensureReady();
	if (!userId) throw new Error("Mag-login muna para mag-like.");

	const { data: existing } = await supabase
		.from("post_likes")
		.select("post_id")
		.eq("post_id", postId)
		.eq("user_id", userId)
		.maybeSingle();

	if (existing) {
		const { error } = await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId);
		if (error) throw error;
		return { liked: false };
	}

	const { error } = await supabase.from("post_likes").insert([{ post_id: postId, user_id: userId }]);
	if (error) throw error;

	// Realtime admin bell: bagong like → notification sa admins
	try {
		await notifyAdminsOfPostLike({ postId, userId, userName });
	} catch (err) {
		console.warn("notifyAdminsOfPostLike:", err?.message || err);
	}

	return { liked: true };
}

export async function togglePostSave(postId, userId) {
	ensureReady();
	if (!userId) throw new Error("Mag-login muna para mag-save.");

	const { data: existing } = await supabase
		.from("post_saves")
		.select("post_id")
		.eq("post_id", postId)
		.eq("user_id", userId)
		.maybeSingle();

	if (existing) {
		const { error } = await supabase.from("post_saves").delete().eq("post_id", postId).eq("user_id", userId);
		if (error) throw error;
		return { saved: false };
	}

	const { error } = await supabase.from("post_saves").insert([{ post_id: postId, user_id: userId }]);
	if (error) throw error;
	return { saved: true };
}

export async function listPostComments(postId, { limit = 100 } = {}) {
	ensureReady();
	const { data, error } = await supabase
		.from("post_comments")
		.select("*")
		.eq("post_id", postId)
		.order("created_at", { ascending: true })
		.limit(limit);
	if (error) throw error;
	return data ?? [];
}

/** Like/comment counts para sa listahan ng posts (admin News). */
export async function getEngagementCounts(postIds = []) {
	ensureReady();
	const ids = (postIds || []).filter(Boolean);
	if (!ids.length) return new Map();

	const [likesRes, commentsRes] = await Promise.all([
		supabase.from("post_likes").select("post_id").in("post_id", ids),
		supabase.from("post_comments").select("post_id").in("post_id", ids),
	]);
	if (likesRes.error) throw likesRes.error;
	if (commentsRes.error) throw commentsRes.error;

	const likeCounts = countByPost(likesRes.data);
	const commentCounts = countByPost(commentsRes.data);
	const map = new Map();
	for (const id of ids) {
		map.set(id, {
			like_count: likeCounts.get(id) || 0,
			comment_count: commentCounts.get(id) || 0,
		});
	}
	return map;
}

/** Detalye ng engagement ng isang post: like count + full comments. */
export async function getPostEngagementDetail(postId) {
	ensureReady();
	if (!postId) {
		return { like_count: 0, comment_count: 0, comments: [] };
	}

	const [likesRes, comments] = await Promise.all([
		supabase
			.from("post_likes")
			.select("user_id, created_at", { count: "exact" })
			.eq("post_id", postId),
		listPostComments(postId),
	]);
	if (likesRes.error) throw likesRes.error;

	return {
		like_count: likesRes.count ?? (likesRes.data || []).length,
		comment_count: comments.length,
		comments,
	};
}

export async function addPostComment(postId, { userId, authorName, authorPhoto, body }) {
	ensureReady();
	if (!userId) throw new Error("Mag-login muna para mag-comment.");
	const text = body?.trim();
	if (!text) throw new Error("Ilagay ang comment.");

	const { data, error } = await supabase
		.from("post_comments")
		.insert([
			{
				post_id: postId,
				user_id: userId,
				author_name: authorName || "User",
				author_photo: authorPhoto || null,
				body: text,
			},
		])
		.select()
		.single();
	if (error) throw error;

	// Realtime admin bell: bagong comment → notification sa admins
	try {
		await notifyAdminsOfPostComment({
			postId,
			userId,
			userName: authorName || "User",
			commentBody: text,
		});
	} catch (err) {
		console.warn("notifyAdminsOfPostComment:", err?.message || err);
	}

	return data;
}
