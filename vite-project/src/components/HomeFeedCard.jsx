import React, { useCallback, useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import ProfileAvatar from "./ProfileAvatar.jsx";
import { timeAgo } from "../utils/timeAgo.js";
import {
	togglePostLike,
	togglePostSave,
	listPostComments,
	addPostComment,
} from "../supabase/feed.js";
import { analyzeCommentToxicity, detectHarshOrTrollComment } from "../services/ai.js";
import {
	View,
	TouchableOpacity,
	Text,
	TextInput,
	ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

function ActionButton({ icon, label, active, activeColor, onPress, disabled }) {
	return (
		<TouchableOpacity
			onPress={onPress}
			disabled={disabled}
			activeOpacity={0.85}
			style={{ flexDirection: "row", alignItems: "center", marginRight: 28 }}>
			<Icon name={icon} size={20} color={active ? activeColor : "#90A4AE"} style={{ marginRight: 6 }} />
			<Text
				style={{
					color: active ? activeColor : "#90A4AE",
					fontSize: 12,
					fontWeight: "bold",
					minWidth: 18,
				}}>
				{label}
			</Text>
		</TouchableOpacity>
	);
}

export default function HomeFeedCard({ post, userId, displayName, photoURL }) {
	const [liked, setLiked] = useState(post.liked_by_me);
	const [saved, setSaved] = useState(post.saved_by_me);
	const [likeCount, setLikeCount] = useState(post.like_count);
	const [commentCount, setCommentCount] = useState(post.comment_count);
	const [saveCount, setSaveCount] = useState(post.save_count);
	const [commentsOpen, setCommentsOpen] = useState(false);
	const [comments, setComments] = useState([]);
	const [commentText, setCommentText] = useState("");
	const [commentWarning, setCommentWarning] = useState(null);
	const [loadingComments, setLoadingComments] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		setLiked(post.liked_by_me);
		setSaved(post.saved_by_me);
		setLikeCount(post.like_count);
		setCommentCount(post.comment_count);
		setSaveCount(post.save_count);
	}, [post]);

	const requireAuth = () => {
		if (userId) return true;
		alert("Mag-login muna para gamitin ito.");
		return false;
	};

	const handleLike = async () => {
		if (!requireAuth()) return;
		setBusy(true);
		try {
			const { liked: next } = await togglePostLike(post.id, userId, {
				userName: displayName || "User",
			});
			setLiked(next);
			setLikeCount((c) => Math.max(0, c + (next ? 1 : -1)));
		} catch (err) {
			alert(err.message || "Hindi na-like.");
		} finally {
			setBusy(false);
		}
	};

	const handleSave = async () => {
		if (!requireAuth()) return;
		setBusy(true);
		try {
			const { saved: next } = await togglePostSave(post.id, userId);
			setSaved(next);
			setSaveCount((c) => Math.max(0, c + (next ? 1 : -1)));
		} catch (err) {
			alert(err.message || "Hindi na-save.");
		} finally {
			setBusy(false);
		}
	};

	const loadComments = useCallback(async () => {
		setLoadingComments(true);
		try {
			const data = await listPostComments(post.id);
			setComments(data);
		} catch (err) {
			alert(err.message || "Hindi ma-load ang comments.");
		} finally {
			setLoadingComments(false);
		}
	}, [post.id]);

	const toggleComments = async () => {
		const next = !commentsOpen;
		setCommentsOpen(next);
		if (next && comments.length === 0) await loadComments();
	};

	const handleCommentChange = (value) => {
		setCommentText(value);
		const check = detectHarshOrTrollComment(value);
		setCommentWarning(check.flagged ? check : null);
	};

	const submitComment = async () => {
		if (!requireAuth()) return;
		const text = commentText.trim();
		if (!text) return;

		setSubmitting(true);
		try {
			// AI + local rules: harsh / troll comment → warning (o block kung threat)
			const check = await analyzeCommentToxicity(text);
			if (check.flagged) {
				setCommentWarning(check);
				if (!check.allowPost || check.severity === "block") {
					alert(check.reason || "Hindi pwedeng i-post ang comment na ito.");
					return;
				}
				const ok =
					typeof window !== "undefined"
						? window.confirm(
								`${check.reason}\n\nGusto mo pa ring i-post? Maaaring ma-block ang account mo kung paulit-ulit.`,
							)
						: false;
				if (!ok) return;
			}

			const row = await addPostComment(post.id, {
				userId,
				authorName: displayName,
				authorPhoto: photoURL,
				body: text,
			});
			setComments((prev) => [...prev, row]);
			setCommentCount((c) => c + 1);
			setCommentText("");
			setCommentWarning(null);
		} catch (err) {
			alert(err.message || "Hindi na-post ang comment.");
		} finally {
			setSubmitting(false);
		}
	};

	const cover = post.cover_image_url || post.image_url;

	return (
		<View
			style={{
				backgroundColor: "#FFFFFF",
				borderRadius: 18,
				paddingVertical: 16,
				marginBottom: 16,
				marginHorizontal: 15,
				shadowColor: "#004D991A",
				shadowOpacity: 0.1,
				shadowOffset: { width: 0, height: 4 },
				shadowRadius: 24,
				elevation: 24,
			}}>
			<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12, marginHorizontal: 16 }}>
				<ProfileAvatar uri={post.author_photo} name={post.author_name} size={44} style={{ marginRight: 12 }} />
				<View style={{ flex: 1 }}>
					<View style={{ flexDirection: "row", alignItems: "center" }}>
						<Text style={{ color: "#004D99", fontSize: 14, fontWeight: "600" }}>{post.author_name}</Text>
						{post.verified ? (
							<Icon name="verified" size={14} color="#004D99" style={{ marginLeft: 4 }} />
						) : null}
					</View>
					<View style={{ flexDirection: "row", alignItems: "center", marginTop: 2 }}>
						{post.author_handle ? (
							<Text style={{ color: "#90A4AE", fontSize: 11, marginRight: 4 }}>{post.author_handle}</Text>
						) : null}
						{post.author_handle ? <Text style={{ color: "#90A4AE", fontSize: 11, marginRight: 4 }}>·</Text> : null}
						<Text style={{ color: "#90A4AE", fontSize: 11 }}>{timeAgo(post.created_at)}</Text>
					</View>
				</View>
			</View>

			{cover ? (
				<View style={{ marginBottom: 13, overflow: "hidden", position: "relative", height: 200 }}>
					<img
						src={cover}
						alt=""
						style={{ width: "100%", height: 200, objectFit: "cover", display: "block" }}
					/>
					<LinearGradient
						colors={["transparent", "rgba(0,0,0,0.75)"]}
						style={{
							position: "absolute",
							left: 0,
							right: 0,
							bottom: 0,
							paddingHorizontal: 16,
							paddingVertical: 14,
						}}>
						<Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "bold" }}>{post.title}</Text>
					</LinearGradient>
				</View>
			) : (
				<Text style={{ color: "#191C1E", fontSize: 15, fontWeight: "bold", marginHorizontal: 16, marginBottom: 8 }}>
					{post.title}
				</Text>
			)}

			{post.body ? (
				<Text style={{ color: "#546E7A", fontSize: 13, lineHeight: 20, marginBottom: 16, marginHorizontal: 16 }}>
					{post.body}
				</Text>
			) : null}

			<View
				style={{
					flexDirection: "row",
					alignItems: "center",
					marginHorizontal: 16,
					marginBottom: commentsOpen ? 12 : 0,
				}}>
				<ActionButton
					icon="thumb_up"
					label={String(likeCount)}
					active={liked}
					activeColor="#004D99"
					onPress={handleLike}
					disabled={busy}
				/>
				<ActionButton
					icon="chat_bubble"
					label={String(commentCount)}
					active={commentsOpen}
					activeColor="#004D99"
					onPress={toggleComments}
					disabled={false}
				/>
				<ActionButton
					icon="bookmark"
					label={String(saveCount)}
					active={saved}
					activeColor="#1565C0"
					onPress={handleSave}
					disabled={busy}
				/>
			</View>

			{commentsOpen ? (
				<View
					style={{
						borderTopWidth: 1,
						borderTopColor: "#E8ECF2",
						marginHorizontal: 16,
						paddingTop: 12,
					}}>
					{loadingComments ? (
						<ActivityIndicator color="#004D99" style={{ marginVertical: 8 }} />
					) : comments.length === 0 ? (
						<Text style={{ color: "#90A4AE", fontSize: 12, marginBottom: 10 }}>Wala pang comment. Maging una!</Text>
					) : (
						comments.map((c) => (
							<View key={c.id} style={{ flexDirection: "row", marginBottom: 10 }}>
								<ProfileAvatar uri={c.author_photo} name={c.author_name} size={28} style={{ marginRight: 8 }} />
								<View style={{ flex: 1, backgroundColor: "#F4F7FC", borderRadius: 10, padding: 10 }}>
									<Text style={{ color: "#004D99", fontSize: 12, fontWeight: "600", marginBottom: 2 }}>
										{c.author_name || "User"}
									</Text>
									<Text style={{ color: "#37474F", fontSize: 13 }}>{c.body}</Text>
								</View>
							</View>
						))
					)}
					{commentWarning?.flagged ? (
						<View
							style={{
								flexDirection: "row",
								alignItems: "flex-start",
								backgroundColor: commentWarning.severity === "block" ? "#FFEBEE" : "#FFF8E1",
								borderColor: commentWarning.severity === "block" ? "#E5393555" : "#F9A82555",
								borderWidth: 1,
								borderRadius: 10,
								paddingVertical: 8,
								paddingHorizontal: 10,
								marginBottom: 8,
							}}>
							<Icon
								name="warning"
								size={16}
								color={commentWarning.severity === "block" ? "#C62828" : "#F57F17"}
								style={{ marginRight: 8, marginTop: 1 }}
							/>
							<Text
								style={{
									flex: 1,
									color: commentWarning.severity === "block" ? "#C62828" : "#E65100",
									fontSize: 11,
									lineHeight: 16,
								}}>
								{commentWarning.reason}
							</Text>
						</View>
					) : null}

					<View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 4 }}>
						<TextInput
							value={commentText}
							onChangeText={handleCommentChange}
							placeholder="Mag-comment nang magalang..."
							placeholderTextColor="#90A4AE"
							multiline
							style={{
								flex: 1,
								backgroundColor: "#F4F7FC",
								borderColor: commentWarning?.flagged
									? commentWarning.severity === "block"
										? "#E53935"
										: "#F9A825"
									: "transparent",
								borderWidth: commentWarning?.flagged ? 1 : 0,
								borderRadius: 10,
								paddingVertical: 8,
								paddingHorizontal: 12,
								fontSize: 13,
								color: "#263238",
								maxHeight: 80,
							}}
						/>
						<TouchableOpacity
							onPress={submitComment}
							disabled={submitting || !commentText.trim()}
							style={{ marginLeft: 8, padding: 8 }}>
							{submitting ? (
								<ActivityIndicator size="small" color="#004D99" />
							) : (
								<Icon name="send" size={22} color={commentText.trim() ? "#004D99" : "#B0BEC5"} />
							)}
						</TouchableOpacity>
					</View>
				</View>
			) : null}
		</View>
	);
}
