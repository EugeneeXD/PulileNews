import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon.jsx";
import ProfileAvatar from "./ProfileAvatar.jsx";
import { timeAgo } from "../utils/timeAgo.js";
import { updateConcern, deleteConcern } from "../supabase/concerns.js";
import {
	View,
	TouchableOpacity,
	Text,
	TextInput,
	ActivityIndicator,
	Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const STATUS_STYLES = {
	pending: { label: "Pending", color: "#F57F17", bg: "#FFF9C4" },
	in_review: { label: "In Review", color: "#1565C0", bg: "#E3F2FD" },
	resolved: { label: "Resolved", color: "#2E7D32", bg: "#E8F5E9" },
};

function StatusBadge({ status }) {
	const s = STATUS_STYLES[status] || STATUS_STYLES.pending;
	return (
		<View style={{ backgroundColor: s.bg, borderRadius: 8, paddingVertical: 3, paddingHorizontal: 10 }}>
			<Text style={{ color: s.color, fontSize: 11, fontWeight: "bold" }}>{s.label}</Text>
		</View>
	);
}

function confirmAction(title, message, onConfirm) {
	if (typeof window !== "undefined" && typeof window.confirm === "function") {
		if (window.confirm(message)) onConfirm();
		return;
	}
	Alert.alert(title, message, [
		{ text: "Cancel", style: "cancel" },
		{ text: "Delete", style: "destructive", onPress: onConfirm },
	]);
}

/** Fixed menu sa document.body — hindi matatabunan ng card text / category chip. */
function CardActionMenu({ anchorRect, onClose, onEdit, onDelete }) {
	if (!anchorRect || typeof document === "undefined") return null;

	const top = anchorRect.bottom + 6;
	const right = Math.max(8, window.innerWidth - anchorRect.right);

	return createPortal(
		<>
			<div
				onClick={onClose}
				style={{
					position: "fixed",
					inset: 0,
					zIndex: 10050,
					background: "transparent",
				}}
			/>
			<div
				role="menu"
				style={{
					position: "fixed",
					top,
					right,
					zIndex: 10051,
					minWidth: 148,
					background: "#FFFFFF",
					borderRadius: 12,
					border: "1px solid #E8ECF2",
					padding: "6px 0",
					boxShadow: "0 8px 24px rgba(0,0,0,0.14)",
				}}>
				<button
					type="button"
					onClick={(e) => {
						e.stopPropagation();
						onEdit();
					}}
					style={{
						display: "flex",
						alignItems: "center",
						width: "100%",
						gap: 8,
						padding: "10px 14px",
						border: "none",
						background: "transparent",
						cursor: "pointer",
						textAlign: "left",
					}}>
					<Icon name="edit" size={16} color="#004D99" />
					<span style={{ color: "#004D99", fontSize: 13 }}>Edit</span>
				</button>
				<button
					type="button"
					onClick={(e) => {
						e.stopPropagation();
						onDelete();
					}}
					style={{
						display: "flex",
						alignItems: "center",
						width: "100%",
						gap: 8,
						padding: "10px 14px",
						border: "none",
						background: "transparent",
						cursor: "pointer",
						textAlign: "left",
					}}>
					<Icon name="delete_outline" size={16} color="#E53935" />
					<span style={{ color: "#E53935", fontSize: 13 }}>Delete</span>
				</button>
			</div>
		</>,
		document.body,
	);
}

export default function ConcernCard({
	concern,
	isOwner,
	onEdited,
	onDeleted,
	onOpen,
	embedded = false,
}) {
	const [menuOpen, setMenuOpen] = useState(false);
	const [menuRect, setMenuRect] = useState(null);
	const [editing, setEditing] = useState(false);
	const [title, setTitle] = useState(concern.title);
	const [description, setDescription] = useState(concern.description || "");
	const [busy, setBusy] = useState(false);
	const menuBtnRef = useRef(null);

	useEffect(() => {
		if (!editing) {
			setTitle(concern.title);
			setDescription(concern.description || "");
		}
	}, [concern.id, concern.title, concern.description, editing]);

	useEffect(() => {
		if (!menuOpen) return undefined;
		const close = () => {
			setMenuOpen(false);
			setMenuRect(null);
		};
		const onScroll = () => close();
		const onResize = () => close();
		window.addEventListener("scroll", onScroll, true);
		window.addEventListener("resize", onResize);
		return () => {
			window.removeEventListener("scroll", onScroll, true);
			window.removeEventListener("resize", onResize);
		};
	}, [menuOpen]);

	const saveEdit = async () => {
		const trimmedTitle = title.trim();
		if (!trimmedTitle) {
			alert("Kailangan ng title.");
			return;
		}
		setBusy(true);
		try {
			const updated = await updateConcern(concern.id, {
				title: trimmedTitle,
				description: description.trim() || null,
			});
			onEdited?.(updated);
			setEditing(false);
		} catch (err) {
			alert(err.message || "Hindi na-update.");
		} finally {
			setBusy(false);
		}
	};

	const runDelete = async () => {
		setBusy(true);
		try {
			await deleteConcern(concern.id);
			onDeleted?.(concern.id);
		} catch (err) {
			alert(err.message || "Hindi na-delete.");
			setBusy(false);
		}
	};

	const askDelete = () => {
		setMenuOpen(false);
		setMenuRect(null);
		confirmAction(
			"Burahin ang concern?",
			"Burahin ang concern na ito? Hindi na ito maibabalik.",
			runDelete,
		);
	};

	const cancelEdit = () => {
		setEditing(false);
		setTitle(concern.title);
		setDescription(concern.description || "");
	};

	const openDetail = () => {
		if (editing || menuOpen) return;
		if (typeof onOpen === "function") onOpen(concern);
	};

	const openMenu = (e) => {
		e?.stopPropagation?.();
		e?.preventDefault?.();
		const el = menuBtnRef.current;
		if (el?.getBoundingClientRect) {
			setMenuRect(el.getBoundingClientRect());
		}
		setMenuOpen(true);
	};

	return (
		<View
			style={{
				backgroundColor: "#FFFFFF",
				borderRadius: 18,
				marginBottom: 16,
				marginHorizontal: embedded ? 0 : 15,
				shadowColor: "#004D991A",
				shadowOpacity: 0.1,
				shadowOffset: { width: 0, height: 4 },
				shadowRadius: 20,
				elevation: 12,
				zIndex: 1,
				position: "relative",
				overflow: "visible",
				cursor: editing ? "default" : "pointer",
			}}>
			{menuOpen ? (
				<CardActionMenu
					anchorRect={menuRect}
					onClose={() => {
						setMenuOpen(false);
						setMenuRect(null);
					}}
					onEdit={() => {
						setMenuOpen(false);
						setMenuRect(null);
						setEditing(true);
					}}
					onDelete={askDelete}
				/>
			) : null}

			{!editing ? (
				<div
					role="button"
					tabIndex={0}
					onClick={openDetail}
					onKeyDown={(e) => {
						if (e.key === "Enter" || e.key === " ") {
							e.preventDefault();
							openDetail();
						}
					}}
					style={{ outline: "none" }}>
					<View style={{ flexDirection: "row", alignItems: "center", padding: 14 }}>
						<ProfileAvatar uri={concern.author_photo} name={concern.author_name} size={40} />
						<View style={{ flex: 1, marginLeft: 10 }}>
							<Text style={{ color: "#004D99", fontSize: 14, fontWeight: "600" }}>
								{concern.author_name || "Anonymous"}
							</Text>
							<Text style={{ color: "#90A4AE", fontSize: 11 }}>{timeAgo(concern.created_at)}</Text>
						</View>
						<StatusBadge status={concern.status} />
						{isOwner ? (
							<div
								ref={menuBtnRef}
								onClick={openMenu}
								style={{ marginLeft: 8, position: "relative" }}>
								<div
									style={{
										background: "#F4F7FC",
										borderRadius: 999,
										padding: 7,
										display: "flex",
										alignItems: "center",
										justifyContent: "center",
										cursor: "pointer",
									}}>
									<Icon name="more_vert" size={14} color="#90A4AE" />
								</div>
							</div>
						) : null}
					</View>

					{concern.category_label ? (
						<View style={{ alignSelf: "flex-start", marginLeft: 14, marginBottom: 8 }}>
							<View
								style={{
									backgroundColor: "#E3F2FD",
									borderRadius: 6,
									paddingVertical: 3,
									paddingHorizontal: 8,
								}}>
								<Text style={{ color: "#004D99", fontSize: 11, fontWeight: "600" }}>
									{concern.category_label}
								</Text>
							</View>
						</View>
					) : null}

					<Text
						style={{
							color: "#191C1E",
							fontSize: 15,
							fontWeight: "600",
							marginHorizontal: 14,
							marginBottom: 6,
						}}>
						{concern.title}
					</Text>
					{concern.description ? (
						<Text
							numberOfLines={3}
							style={{
								color: "#546E7A",
								fontSize: 13,
								lineHeight: 20,
								marginHorizontal: 14,
								marginBottom: 8,
							}}>
							{concern.description}
						</Text>
					) : null}

					{concern.image_url ? (
						<View style={{ overflow: "hidden", marginBottom: 12 }}>
							<img
								src={concern.image_url}
								alt={concern.title || "Concern"}
								style={{ width: "100%", height: 220, objectFit: "cover", display: "block" }}
							/>
						</View>
					) : null}

					{concern.location_name ? (
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								marginHorizontal: 14,
								marginBottom: 8,
							}}>
							<Icon name="place" size={16} color="#90A4AE" style={{ marginRight: 6 }} />
							<Text style={{ color: "#90A4AE", fontSize: 12, flex: 1 }} numberOfLines={1}>
								{concern.location_name}
							</Text>
						</View>
					) : null}

					<View
						style={{
							flexDirection: "row",
							alignItems: "center",
							justifyContent: "flex-end",
							marginHorizontal: 14,
							marginBottom: 12,
						}}>
						<Text style={{ color: "#004D99", fontSize: 12, fontWeight: "600", marginRight: 2 }}>
							View full details & status
						</Text>
						<Icon name="chevron_right" size={16} color="#004D99" />
					</View>
				</div>
			) : (
				<>
					<View style={{ flexDirection: "row", alignItems: "center", padding: 14 }}>
						<ProfileAvatar uri={concern.author_photo} name={concern.author_name} size={40} />
						<View style={{ flex: 1, marginLeft: 10 }}>
							<Text style={{ color: "#004D99", fontSize: 14, fontWeight: "600" }}>
								{concern.author_name || "Anonymous"}
							</Text>
							<Text style={{ color: "#90A4AE", fontSize: 11 }}>{timeAgo(concern.created_at)}</Text>
						</View>
						<StatusBadge status={concern.status} />
					</View>
					<View style={{ paddingHorizontal: 14, paddingBottom: 14, zIndex: 2 }}>
						<TextInput
							value={title}
							onChangeText={setTitle}
							placeholder="Title"
							placeholderTextColor="#90A4AE"
							style={{
								backgroundColor: "#F4F7FC",
								borderRadius: 10,
								paddingVertical: 10,
								paddingHorizontal: 12,
								marginBottom: 8,
								fontSize: 14,
								color: "#263238",
							}}
						/>
						<TextInput
							value={description}
							onChangeText={setDescription}
							placeholder="Description"
							placeholderTextColor="#90A4AE"
							multiline
							style={{
								backgroundColor: "#F4F7FC",
								borderRadius: 10,
								paddingVertical: 10,
								paddingHorizontal: 12,
								marginBottom: 10,
								minHeight: 70,
								textAlignVertical: "top",
								fontSize: 14,
								color: "#263238",
							}}
						/>
						<View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
							<TouchableOpacity
								onPress={cancelEdit}
								disabled={busy}
								style={{ paddingVertical: 8, paddingHorizontal: 16, marginRight: 8 }}>
								<Text style={{ color: "#546E7A", fontSize: 13 }}>Cancel</Text>
							</TouchableOpacity>
							<TouchableOpacity onPress={saveEdit} disabled={busy} activeOpacity={0.85}>
								<LinearGradient
									start={{ x: 0, y: 0 }}
									end={{ x: 1, y: 0 }}
									colors={["#004D99", "#1565C0"]}
									style={{ borderRadius: 10, paddingVertical: 8, paddingHorizontal: 18 }}>
									{busy ? (
										<ActivityIndicator color="#FFFFFF" size="small" />
									) : (
										<Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600" }}>Save</Text>
									)}
								</LinearGradient>
							</TouchableOpacity>
						</View>
					</View>
				</>
			)}
		</View>
	);
}

export function isConcernOwner(concern, userId) {
	if (!userId || !concern?.user_id) return false;
	return String(userId) === String(concern.user_id);
}
