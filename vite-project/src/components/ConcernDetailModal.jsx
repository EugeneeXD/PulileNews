import React, { useEffect, useState } from "react";
import { View, Text, Image, ScrollView, TouchableOpacity } from "react-native";
import Icon from "./Icon.jsx";
import ProfileAvatar from "./ProfileAvatar.jsx";
import LocationPickerMap from "./LocationPickerMap.jsx";
import { timeAgo } from "../utils/timeAgo.js";

const STATUS_STEPS = [
	{ id: "pending", label: "Pending", icon: "pending_actions", color: "#F57F17", bg: "#FFF9C4" },
	{ id: "in_review", label: "In Review", icon: "visibility", color: "#1565C0", bg: "#E3F2FD" },
	{ id: "resolved", label: "Resolved", icon: "check_circle", color: "#2E7D32", bg: "#E8F5E9" },
];

function statusIndex(status) {
	const i = STATUS_STEPS.findIndex((s) => s.id === status);
	return i >= 0 ? i : 0;
}

function StatusTracker({ status }) {
	const active = statusIndex(status);
	const meta = STATUS_STEPS[active] || STATUS_STEPS[0];

	return (
		<View
			style={{
				backgroundColor: "#F8FAFD",
				borderRadius: 14,
				borderWidth: 1,
				borderColor: "#E8EEF7",
				padding: 14,
				marginBottom: 16,
			}}>
			<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
				<View style={{ backgroundColor: meta.bg, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12 }}>
					<Text style={{ color: meta.color, fontSize: 12, fontWeight: "bold" }}>Status: {meta.label}</Text>
				</View>
				<View style={{ flex: 1 }} />
				<View style={{ flexDirection: "row", alignItems: "center" }}>
					<View
						style={{
							width: 8,
							height: 8,
							borderRadius: 999,
							backgroundColor: "#2E7D32",
							marginRight: 6,
						}}
					/>
					<Text style={{ color: "#2E7D32", fontSize: 11, fontWeight: "600" }}>Live</Text>
				</View>
			</View>

			<View style={{ flexDirection: "row", alignItems: "center" }}>
				{STATUS_STEPS.map((step, i) => {
					const done = i <= active;
					const isCurrent = i === active;
					return (
						<React.Fragment key={step.id}>
							<View style={{ alignItems: "center", width: 72 }}>
								<View
									style={{
										width: 36,
										height: 36,
										borderRadius: 999,
										backgroundColor: done ? step.bg : "#ECEFF1",
										borderWidth: isCurrent ? 2 : 0,
										borderColor: step.color,
										alignItems: "center",
										justifyContent: "center",
										marginBottom: 6,
									}}>
									<Icon name={step.icon} size={18} color={done ? step.color : "#90A4AE"} />
								</View>
								<Text
									style={{
										color: done ? step.color : "#90A4AE",
										fontSize: 10,
										fontWeight: isCurrent ? "700" : "500",
										textAlign: "center",
									}}>
									{step.label}
								</Text>
							</View>
							{i < STATUS_STEPS.length - 1 ? (
								<View
									style={{
										flex: 1,
										height: 3,
										marginBottom: 22,
										backgroundColor: i < active ? STATUS_STEPS[i + 1].color : "#E0E6ED",
										borderRadius: 999,
									}}
								/>
							) : null}
						</React.Fragment>
					);
				})}
			</View>

			<Text style={{ color: "#90A4AE", fontSize: 11, marginTop: 12, lineHeight: 16 }}>
				Kapag in-update ng admin ang status, automatic itong magbabago dito.
			</Text>
		</View>
	);
}

/**
 * Full concern details + live status.
 * Uses fixed overlay (not RN Modal) — reliable on react-native-web.
 */
export default function ConcernDetailModal({ concern, visible, onClose, isOwner }) {
	const [live, setLive] = useState(concern);

	useEffect(() => {
		setLive(concern);
	}, [concern]);

	if (!visible || !live) return null;

	const hasLocation = live.latitude != null && live.longitude != null;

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
					maxWidth: 520,
					maxHeight: "92vh",
					backgroundColor: "#FFFFFF",
					borderRadius: 18,
					overflow: "hidden",
					zIndex: 401,
				}}>
				<View
					style={{
						flexDirection: "row",
						alignItems: "center",
						paddingHorizontal: 16,
						paddingVertical: 14,
						borderBottomWidth: 1,
						borderBottomColor: "#F0F3F7",
					}}>
					<View style={{ flex: 1 }}>
						<Text style={{ color: "#1A237E", fontSize: 16, fontWeight: "bold" }}>Concern Details</Text>
						<Text style={{ color: "#90A4AE", fontSize: 11 }}>
							{isOwner ? "Your report · full info & live status" : "Full report details"}
						</Text>
					</View>
					<TouchableOpacity
						onPress={onClose}
						activeOpacity={0.85}
						style={{ backgroundColor: "#F4F7FC", borderRadius: 999, padding: 8 }}>
						<Icon name="close" size={18} color="#546E7A" />
					</TouchableOpacity>
				</View>

				<ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
					<StatusTracker status={live.status} />

					<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
						<ProfileAvatar uri={live.author_photo} name={live.author_name || "User"} size={44} />
						<View style={{ marginLeft: 12, flex: 1 }}>
							<Text style={{ color: "#004D99", fontSize: 14, fontWeight: "600" }}>
								{live.author_name || "Anonymous"}
							</Text>
							<Text style={{ color: "#90A4AE", fontSize: 12 }}>
								Posted {timeAgo(live.created_at)}
								{live.updated_at && live.updated_at !== live.created_at
									? ` · Updated ${timeAgo(live.updated_at)}`
									: ""}
							</Text>
						</View>
					</View>

					{live.category_label ? (
						<View
							style={{
								alignSelf: "flex-start",
								backgroundColor: "#E3F2FD",
								borderRadius: 8,
								paddingVertical: 4,
								paddingHorizontal: 10,
								marginBottom: 12,
							}}>
							<Text style={{ color: "#004D99", fontSize: 12, fontWeight: "600" }}>{live.category_label}</Text>
						</View>
					) : null}

					<Text style={{ color: "#191C1E", fontSize: 18, fontWeight: "700", marginBottom: 8 }}>{live.title}</Text>

					{live.description ? (
						<Text style={{ color: "#455A64", fontSize: 14, lineHeight: 22, marginBottom: 14 }}>
							{live.description}
						</Text>
					) : (
						<Text style={{ color: "#90A4AE", fontSize: 13, fontStyle: "italic", marginBottom: 14 }}>
							Walang description.
						</Text>
					)}

					{live.image_url ? (
						<View style={{ borderRadius: 14, overflow: "hidden", marginBottom: 14 }}>
							<img
								src={live.image_url}
								alt={live.title || "Concern"}
								style={{ width: "100%", height: 240, objectFit: "cover", display: "block" }}
							/>
						</View>
					) : null}

					<View
						style={{
							backgroundColor: "#F8FAFD",
							borderRadius: 14,
							borderWidth: 1,
							borderColor: "#E8EEF7",
							padding: 12,
							marginBottom: 12,
						}}>
						<View style={{ flexDirection: "row", alignItems: "center", marginBottom: hasLocation ? 10 : 0 }}>
							<Icon name="place" size={18} color="#E53935" style={{ marginRight: 8 }} />
							<View style={{ flex: 1 }}>
								<Text style={{ color: "#263238", fontSize: 13, fontWeight: "600" }}>
									{live.location_name || "Walang location name"}
								</Text>
								{hasLocation ? (
									<Text style={{ color: "#90A4AE", fontSize: 11, marginTop: 2 }}>
										{Number(live.latitude).toFixed(5)}, {Number(live.longitude).toFixed(5)}
									</Text>
								) : null}
							</View>
						</View>
						{hasLocation ? (
							<LocationPickerMap
								latitude={live.latitude}
								longitude={live.longitude}
								selectable={false}
								height={200}
							/>
						) : null}
					</View>

					<View style={{ backgroundColor: "#FAFBFE", borderRadius: 12, padding: 12 }}>
						<Text style={{ color: "#90A4AE", fontSize: 11, marginBottom: 4 }}>Report ID</Text>
						<Text style={{ color: "#546E7A", fontSize: 11 }}>{live.id}</Text>
					</View>
				</ScrollView>
			</View>
		</View>
	);
}
