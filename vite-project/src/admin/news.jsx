import React, { useCallback, useEffect, useRef, useState } from "react";
import {
	View,
	TouchableOpacity,
	Text,
	TextInput,
	Image,
	ActivityIndicator,
	ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Icon from "../components/Icon.jsx";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import AdminSidebar from "./AdminSidebar.jsx";
import AdminHeader from "./AdminHeader.jsx";
import {
	listAnnouncements,
	createAnnouncement,
	deleteAnnouncement,
	subscribeToAnnouncements,
} from "../supabase/announcements.js";
import { getEngagementCounts, getPostEngagementDetail } from "../supabase/feed.js";
import { subscribeToTable } from "../supabase/realtime.js";
import { uploadConcernImage } from "../supabase/concerns.js";
import { pickPhotoFromFile } from "../utils/cameraCapture.js";
import { timeAgo } from "../utils/timeAgo.js";

const CARD_SHADOW = {
	backgroundColor: "#FFFFFF",
	borderRadius: 16,
	shadowColor: "#1565C012",
	shadowOpacity: 0.1,
	shadowOffset: { width: 0, height: 2 },
	shadowRadius: 8,
	elevation: 8,
};

const CATEGORIES = [
	{ id: "news", label: "News", color: "#1565C0", bg: "#E3F2FD" },
	{ id: "emergency", label: "Emergency", color: "#E53935", bg: "#FFEBEE" },
	{ id: "events", label: "Events", color: "#F57F17", bg: "#FFF9C4" },
];

function categoryMeta(id) {
	return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

function NewsEngagementModal({ post, engagement, loading, onClose }) {
	if (!post) return null;
	const image = post.cover_image_url || post.image_url;
	const likes = engagement?.like_count ?? post.like_count ?? 0;
	const comments = engagement?.comments || [];

	return (
		<View
			style={{
				position: "fixed",
				top: 0,
				left: 0,
				right: 0,
				bottom: 0,
				backgroundColor: "rgba(13, 27, 62, 0.55)",
				zIndex: 400,
				alignItems: "center",
				justifyContent: "center",
				padding: 16,
			}}>
			<TouchableOpacity
				activeOpacity={1}
				onPress={onClose}
				style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
			/>
			<View
				style={{
					width: "100%",
					maxWidth: 560,
					maxHeight: "92vh",
					backgroundColor: "#FFFFFF",
					borderRadius: 18,
					zIndex: 401,
					overflow: "hidden",
				}}>
				<View
					style={{
						flexDirection: "row",
						alignItems: "center",
						paddingHorizontal: 18,
						paddingVertical: 14,
						borderBottomWidth: 1,
						borderBottomColor: "#E8EEF7",
					}}>
					<Text style={{ flex: 1, color: "#1A237E", fontSize: 15, fontWeight: "bold" }}>
						Post engagement
					</Text>
					<TouchableOpacity onPress={onClose} activeOpacity={0.85} style={{ padding: 4 }}>
						<Icon name="close" size={20} color="#546E7A" />
					</TouchableOpacity>
				</View>

				<ScrollView style={{ maxHeight: "80vh" }} contentContainerStyle={{ padding: 18, paddingBottom: 28 }}>
					{image ? (
						<img
							src={image}
							alt=""
							style={{
								width: "100%",
								height: 160,
								objectFit: "cover",
								borderRadius: 12,
								display: "block",
								marginBottom: 12,
							}}
						/>
					) : null}
					<Text style={{ color: "#1A237E", fontSize: 16, fontWeight: "bold", marginBottom: 6 }}>
						{post.title}
					</Text>
					{post.body ? (
						<Text style={{ color: "#546E7A", fontSize: 13, lineHeight: 20, marginBottom: 14 }}>
							{post.body}
						</Text>
					) : null}

					<View style={{ flexDirection: "row", marginBottom: 16 }}>
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#E3F2FD",
								borderRadius: 999,
								paddingVertical: 8,
								paddingHorizontal: 14,
								marginRight: 10,
							}}>
							<Icon name="thumb_up" size={16} color="#1565C0" style={{ marginRight: 8 }} />
							<Text style={{ color: "#1565C0", fontSize: 13, fontWeight: "bold" }}>
								{likes} {likes === 1 ? "like" : "likes"}
							</Text>
						</View>
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#FFF3E0",
								borderRadius: 999,
								paddingVertical: 8,
								paddingHorizontal: 14,
							}}>
							<Icon name="chat_bubble" size={16} color="#E65100" style={{ marginRight: 8 }} />
							<Text style={{ color: "#E65100", fontSize: 13, fontWeight: "bold" }}>
								{comments.length} {comments.length === 1 ? "comment" : "comments"}
							</Text>
						</View>
					</View>

					<Text style={{ color: "#1A237E", fontSize: 13, fontWeight: "bold", marginBottom: 10 }}>
						Comments
					</Text>
					{loading ? (
						<ActivityIndicator color="#1565C0" style={{ marginVertical: 16 }} />
					) : comments.length === 0 ? (
						<Text style={{ color: "#90A4AE", fontSize: 12 }}>Wala pang comment sa post na ito.</Text>
					) : (
						comments.map((c) => (
							<View
								key={c.id}
								style={{
									flexDirection: "row",
									alignItems: "flex-start",
									backgroundColor: "#F8FAFD",
									borderRadius: 12,
									padding: 12,
									marginBottom: 8,
								}}>
								<ProfileAvatar uri={c.author_photo} name={c.author_name || "User"} size={34} />
								<View style={{ flex: 1, marginLeft: 10 }}>
									<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 2 }}>
										<Text style={{ color: "#1A237E", fontSize: 12, fontWeight: "600", marginRight: 8 }}>
											{c.author_name || "User"}
										</Text>
										<Text style={{ color: "#B0BEC5", fontSize: 10 }}>{timeAgo(c.created_at)}</Text>
									</View>
									<Text style={{ color: "#37474F", fontSize: 12, lineHeight: 18 }}>{c.body}</Text>
								</View>
							</View>
						))
					)}
				</ScrollView>
			</View>
		</View>
	);
}

export default function AdminNews({ onNavigate, focusPostId, onFocusHandled }) {
	const [posts, setPosts] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [success, setSuccess] = useState("");

	// Compose form
	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");
	const [category, setCategory] = useState("news");
	const [imageFile, setImageFile] = useState(null);
	const [imagePreview, setImagePreview] = useState(null);
	const [posting, setPosting] = useState(false);
	const [busyId, setBusyId] = useState(null);

	const [selected, setSelected] = useState(null);
	const [engagement, setEngagement] = useState(null);
	const [engagementLoading, setEngagementLoading] = useState(false);

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const rows = await listAnnouncements({ limit: 100 });
			let withCounts = rows.map((p) => ({ ...p, like_count: 0, comment_count: 0 }));
			try {
				const counts = await getEngagementCounts(rows.map((p) => p.id));
				withCounts = rows.map((p) => ({
					...p,
					like_count: counts.get(p.id)?.like_count || 0,
					comment_count: counts.get(p.id)?.comment_count || 0,
				}));
			} catch {
				// engagement tables optional until SQL is run
			}
			setPosts(withCounts);
		} catch (err) {
			setError(err?.message || "Hindi makuha ang mga balita mula sa Supabase.");
		} finally {
			setLoading(false);
		}
	}, []);

	const openPost = useCallback(async (post) => {
		if (!post?.id) return;
		setSelected(post);
		setEngagement({
			like_count: post.like_count || 0,
			comment_count: post.comment_count || 0,
			comments: [],
		});
		setEngagementLoading(true);
		try {
			const detail = await getPostEngagementDetail(post.id);
			setEngagement(detail);
			setPosts((prev) =>
				prev.map((p) =>
					p.id === post.id
						? { ...p, like_count: detail.like_count, comment_count: detail.comment_count }
						: p,
				),
			);
		} catch (err) {
			setError(err?.message || "Hindi makuha ang likes/comments.");
		} finally {
			setEngagementLoading(false);
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	// Buksan ang post mula sa like/comment notification
	useEffect(() => {
		if (!focusPostId || loading) return;
		const post = posts.find((p) => p.id === focusPostId);
		if (post) {
			openPost(post);
			onFocusHandled?.();
		} else if (posts.length) {
			// Post hindi sa current list — still clear focus
			onFocusHandled?.();
		}
	}, [focusPostId, posts, loading, openPost, onFocusHandled]);

	useEffect(() => {
		return subscribeToAnnouncements({
			onInsert: (row) => {
				if (!row?.id) return;
				setPosts((prev) => {
					if (prev.some((p) => p.id === row.id)) return prev;
					return [{ ...row, like_count: 0, comment_count: 0 }, ...prev];
				});
			},
			onUpdate: (row) => {
				if (!row?.id) return;
				setPosts((prev) => prev.map((p) => (p.id === row.id ? { ...p, ...row } : p)));
			},
			onDelete: (row) => {
				if (!row?.id) return;
				setPosts((prev) => prev.filter((p) => p.id !== row.id));
				setSelected((prev) => (prev?.id === row.id ? null : prev));
			},
		});
	}, []);

	const selectedIdRef = useRef(null);
	useEffect(() => {
		selectedIdRef.current = selected?.id || null;
	}, [selected?.id]);

	// Live: bagong like/comment → i-refresh ang counts / open modal
	useEffect(() => {
		const refreshCounts = async () => {
			try {
				const rows = await listAnnouncements({ limit: 100 });
				const counts = await getEngagementCounts(rows.map((p) => p.id));
				setPosts(
					rows.map((p) => ({
						...p,
						like_count: counts.get(p.id)?.like_count || 0,
						comment_count: counts.get(p.id)?.comment_count || 0,
					})),
				);
			} catch {
				// ignore
			}
			const openId = selectedIdRef.current;
			if (!openId) return;
			try {
				const detail = await getPostEngagementDetail(openId);
				setEngagement(detail);
				setSelected((prev) =>
					prev?.id === openId
						? { ...prev, like_count: detail.like_count, comment_count: detail.comment_count }
						: prev,
				);
			} catch {
				// ignore
			}
		};
		const unsubLikes = subscribeToTable("post_likes", {
			onInsert: refreshCounts,
			onDelete: refreshCounts,
		});
		const unsubComments = subscribeToTable("post_comments", {
			onInsert: refreshCounts,
			onDelete: refreshCounts,
		});
		return () => {
			unsubLikes?.();
			unsubComments?.();
		};
	}, []);

	const handlePickImage = async () => {
		try {
			const result = await pickPhotoFromFile();
			if (!result) return;
			setImageFile(result.file);
			setImagePreview(result.previewUrl);
		} catch (err) {
			setError(err?.message || "Hindi ma-upload ang litrato.");
		}
	};

	const resetForm = () => {
		setTitle("");
		setBody("");
		setCategory("news");
		setImageFile(null);
		setImagePreview(null);
	};

	/** I-post ang balita → auto na-nonotify ang lahat ng users (DB trigger). */
	const handlePost = async () => {
		const trimmedTitle = title.trim();
		if (!trimmedTitle) {
			setError("Kailangan ng title ng balita.");
			return;
		}
		setPosting(true);
		setError(null);
		setSuccess("");
		try {
			let imageUrl = null;
			if (imageFile) {
				imageUrl = await uploadConcernImage(imageFile, "admin-news");
			}
			const created = await createAnnouncement({
				title: trimmedTitle,
				body: body.trim() || null,
				imageUrl,
				category,
			});
			setPosts((prev) => [created, ...prev]);
			resetForm();
			const notified = created._notifiedCount ?? 0;
			setSuccess(
				notified > 0
					? `Na-post ang balita! ${notified} user(s) ang nabigyan ng notification.`
					: "Na-post ang balita. Walang registered user pa — mag-login muna ang users, o i-run ang supabase/news-notifications.sql.",
			);
		} catch (err) {
			setError(err?.message || "Hindi ma-post ang balita.");
		} finally {
			setPosting(false);
		}
	};

	const handleDelete = async (post) => {
		if (typeof window !== "undefined" && !window.confirm(`Delete "${post.title}"?`)) return;
		setBusyId(post.id);
		try {
			await deleteAnnouncement(post.id);
			setPosts((prev) => prev.filter((p) => p.id !== post.id));
		} catch (err) {
			setError(err?.message || "Hindi ma-delete ang balita.");
		} finally {
			setBusyId(null);
		}
	};

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
				<View style={{ flexDirection: "row", alignItems: "stretch", backgroundColor: "#F4F7FC", minHeight: "100vh" }}>
					<AdminSidebar activeItem="news" onNavigate={onNavigate} />
					<View style={{ flex: 1 }}>
						<AdminHeader
							title="News & Announcements"
							subtitle="Mag-post ng balita — makikita at mano-notify ang lahat ng users"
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
						{success ? (
							<View
								style={{
									backgroundColor: "#E8F5E9",
									borderColor: "#2E7D3233",
									borderWidth: 1,
									borderRadius: 12,
									padding: 14,
									marginHorizontal: 24,
									marginBottom: 14,
								}}>
								<Text style={{ color: "#2E7D32", fontSize: 12 }}>{success}</Text>
							</View>
						) : null}

						{/* Compose */}
						<View style={{ ...CARD_SHADOW, marginHorizontal: 24, marginBottom: 20, padding: 18 }}>
							<Text style={{ color: "#1A237E", fontSize: 15, fontWeight: "bold", marginBottom: 12 }}>
								Gumawa ng Bagong Balita
							</Text>

							<TextInput
								value={title}
								onChangeText={setTitle}
								placeholder="Title ng balita (hal. Road Improvement Project Update)"
								placeholderTextColor="#90A4AE"
								style={{
									backgroundColor: "#F4F7FC",
									borderColor: "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 12,
									paddingHorizontal: 14,
									fontSize: 14,
									color: "#263238",
									marginBottom: 10,
								}}
							/>
							<TextInput
								value={body}
								onChangeText={setBody}
								placeholder="Buong detalye ng balita..."
								placeholderTextColor="#90A4AE"
								multiline
								style={{
									backgroundColor: "#F4F7FC",
									borderColor: "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 12,
									paddingHorizontal: 14,
									fontSize: 14,
									color: "#263238",
									minHeight: 90,
									textAlignVertical: "top",
									marginBottom: 12,
								}}
							/>

							{/* Category */}
							<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
								<Text style={{ color: "#546E7A", fontSize: 12, marginRight: 10 }}>Category:</Text>
								{CATEGORIES.map((cat) => {
									const active = category === cat.id;
									return (
										<TouchableOpacity
											key={cat.id}
											onPress={() => setCategory(cat.id)}
											activeOpacity={0.85}
											style={{
												backgroundColor: active ? cat.bg : "#FFFFFF",
												borderColor: active ? cat.color : "#E0E0E0",
												borderRadius: 999,
												borderWidth: 1,
												paddingVertical: 6,
												paddingHorizontal: 14,
												marginRight: 8,
											}}>
											<Text style={{ color: active ? cat.color : "#546E7A", fontSize: 12, fontWeight: active ? "600" : "400" }}>
												{cat.label}
											</Text>
										</TouchableOpacity>
									);
								})}
							</View>

							{/* Photo */}
							{imagePreview ? (
								<View style={{ marginBottom: 12 }}>
									<img
										src={imagePreview}
										alt="News"
										style={{ width: "100%", height: 180, objectFit: "cover", borderRadius: 12, display: "block" }}
									/>
									<TouchableOpacity
										onPress={() => {
											setImageFile(null);
											setImagePreview(null);
										}}
										activeOpacity={0.85}
										style={{
											position: "absolute",
											top: 8,
											right: 8,
											backgroundColor: "#000000AA",
											borderRadius: 999,
											padding: 6,
										}}>
										<Icon name="close" size={16} color="#FFFFFF" />
									</TouchableOpacity>
								</View>
							) : (
								<TouchableOpacity
									onPress={handlePickImage}
									activeOpacity={0.85}
									style={{
										flexDirection: "row",
										alignItems: "center",
										justifyContent: "center",
										backgroundColor: "#F4F7FC",
										borderColor: "#1565C0",
										borderRadius: 12,
										borderWidth: 1,
										borderStyle: "dashed",
										paddingVertical: 14,
										marginBottom: 12,
									}}>
									<Icon name="image" size={20} color="#1565C0" style={{ marginRight: 8 }} />
									<Text style={{ color: "#1565C0", fontSize: 13, fontWeight: "600" }}>
										Maglagay ng litrato (optional)
									</Text>
								</TouchableOpacity>
							)}

							{/* Post button */}
							<TouchableOpacity
								onPress={handlePost}
								disabled={posting || !title.trim()}
								activeOpacity={0.85}
								style={{ opacity: posting || !title.trim() ? 0.6 : 1 }}>
								<LinearGradient
									start={{ x: 0, y: 0 }}
									end={{ x: 0, y: 1 }}
									colors={["#1565C0", "#42A5F5"]}
									style={{
										flexDirection: "row",
										alignItems: "center",
										justifyContent: "center",
										borderRadius: 12,
										paddingVertical: 13,
									}}>
									{posting ? (
										<ActivityIndicator color="#FFFFFF" style={{ marginRight: 8 }} />
									) : (
										<Icon name="campaign" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
									)}
									<Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "bold" }}>
										{posting ? "Pino-post..." : "I-post at I-notify ang Users"}
									</Text>
								</LinearGradient>
							</TouchableOpacity>
						</View>

						{/* Posted news list */}
						<View style={{ flexDirection: "row", alignItems: "center", marginHorizontal: 24, marginBottom: 10 }}>
							<Text style={{ flex: 1, color: "#1A237E", fontSize: 14, fontWeight: "bold" }}>
								Mga Na-post na Balita ({posts.length})
							</Text>
							<TouchableOpacity onPress={load} activeOpacity={0.85} style={{ padding: 4 }}>
								<Icon name="refresh" size={18} color="#1565C0" />
							</TouchableOpacity>
						</View>

						{loading && !posts.length ? (
							<View style={{ alignItems: "center", paddingVertical: 40 }}>
								<ActivityIndicator size="large" color="#1565C0" />
							</View>
						) : posts.length ? (
							<View style={{ marginHorizontal: 24, paddingBottom: 24 }}>
								{posts.map((post) => {
									const cat = categoryMeta(post.category);
									const image = post.cover_image_url || post.image_url;
									return (
										<TouchableOpacity
											key={post.id}
											activeOpacity={0.92}
											onPress={() => openPost(post)}
											style={{
												...CARD_SHADOW,
												flexDirection: "row",
												padding: 12,
												marginBottom: 10,
												borderColor: selected?.id === post.id ? "#1565C0" : "#E8EEF7",
												borderWidth: 1,
											}}>
											{image ? (
												<Image
													source={{ uri: image }}
													resizeMode="cover"
													style={{ width: 90, height: 74, borderRadius: 10, marginRight: 12 }}
												/>
											) : (
												<View
													style={{
														width: 90,
														height: 74,
														borderRadius: 10,
														marginRight: 12,
														backgroundColor: "#E3F2FD",
														alignItems: "center",
														justifyContent: "center",
													}}>
													<Icon name="newspaper" size={26} color="#1565C0" />
												</View>
											)}
											<View style={{ flex: 1 }}>
												<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 3 }}>
													<View
														style={{
															backgroundColor: cat.bg,
															borderRadius: 999,
															paddingVertical: 2,
															paddingHorizontal: 8,
															marginRight: 8,
														}}>
														<Text style={{ color: cat.color, fontSize: 10, fontWeight: "bold" }}>{cat.label}</Text>
													</View>
													<Text style={{ color: "#90A4AE", fontSize: 11 }}>{timeAgo(post.created_at)}</Text>
												</View>
												<Text numberOfLines={1} style={{ color: "#1A237E", fontSize: 13, fontWeight: "600" }}>
													{post.title}
												</Text>
												{post.body ? (
													<Text numberOfLines={2} style={{ color: "#546E7A", fontSize: 12, marginTop: 2 }}>
														{post.body}
													</Text>
												) : null}
												<View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
													<View style={{ flexDirection: "row", alignItems: "center", marginRight: 14 }}>
														<Icon name="thumb_up" size={14} color="#1565C0" style={{ marginRight: 4 }} />
														<Text style={{ color: "#1565C0", fontSize: 11, fontWeight: "600" }}>
															{post.like_count || 0} likes
														</Text>
													</View>
													<View style={{ flexDirection: "row", alignItems: "center" }}>
														<Icon name="chat_bubble" size={14} color="#E65100" style={{ marginRight: 4 }} />
														<Text style={{ color: "#E65100", fontSize: 11, fontWeight: "600" }}>
															{post.comment_count || 0} comments
														</Text>
													</View>
													<Text style={{ color: "#90A4AE", fontSize: 10, marginLeft: 12 }}>Tap to view</Text>
												</View>
											</View>
											<TouchableOpacity
												disabled={busyId === post.id}
												onPress={(e) => {
													e?.stopPropagation?.();
													handleDelete(post);
												}}
												activeOpacity={0.85}
												style={{
													alignSelf: "flex-start",
													backgroundColor: "#FFEBEE",
													borderRadius: 8,
													padding: 6,
													marginLeft: 10,
												}}>
												{busyId === post.id ? (
													<ActivityIndicator size="small" color="#E53935" />
												) : (
													<Icon name="delete_outline" size={16} color="#E53935" />
												)}
											</TouchableOpacity>
										</TouchableOpacity>
									);
								})}
							</View>
						) : (
							<View style={{ ...CARD_SHADOW, alignItems: "center", paddingVertical: 40, marginHorizontal: 24, marginBottom: 24 }}>
								<Icon name="newspaper" size={36} color="#B0BEC5" style={{ marginBottom: 10 }} />
								<Text style={{ color: "#546E7A", fontSize: 13, fontWeight: "600" }}>Wala pang na-post na balita</Text>
								<Text style={{ color: "#90A4AE", fontSize: 12, marginTop: 3 }}>
									Gamitin ang form sa taas para mag-post ng una.
								</Text>
							</View>
						)}
					</View>
				</View>
			</View>

			{selected ? (
				<NewsEngagementModal
					post={selected}
					engagement={engagement}
					loading={engagementLoading}
					onClose={() => {
						setSelected(null);
						setEngagement(null);
					}}
				/>
			) : null}
		</SafeAreaView>
	);
}
