import React, { useEffect, useState } from "react";
import { View, TouchableOpacity, Text, ScrollView, ActivityIndicator } from "react-native";
import Icon from "./Icon.jsx";
import ProfileAvatar from "./ProfileAvatar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { logout } from "../firebase/auth.js";
import { colors } from "../constants/theme.js";
import { timeAgo } from "../utils/timeAgo.js";
import useNotifications from "../hooks/useNotifications.js";
import { getNotificationDestination } from "../supabase/notifications.js";
import pulileLogo from "../assets/pulilenews logo.jpg";

export const FLOATING_HEADER_OFFSET = 92;

const floatingShell = {
	backgroundColor: "#F8F9FB",
	borderRadius: 28,
	borderWidth: 1,
	borderColor: "#E8ECF2",
	shadowColor: colors.primary,
	shadowOpacity: 0.15,
	shadowOffset: { width: 0, height: 8 },
	shadowRadius: 20,
	elevation: 16,
};

function LogoImage({ size = 40 }) {
	return (
		<img
			src={pulileLogo}
			alt="PuliLeNews"
			style={{ width: size, height: size, borderRadius: 8, objectFit: "contain", display: "block" }}
		/>
	);
}

function FixedHeaderShell({ children }) {
	return (
		<View
			pointerEvents="box-none"
			style={{
				position: "fixed",
				top: 16,
				left: 16,
				right: 16,
				zIndex: 100,
			}}>
			<View
				style={{
					...floatingShell,
					flexDirection: "row",
					alignItems: "center",
					paddingVertical: 10,
					paddingHorizontal: 16,
				}}>
				{children}
			</View>
		</View>
	);
}

function ProfileMenu({ displayName, onLogout, onClose }) {
	return (
		<>
			<TouchableOpacity
				activeOpacity={1}
				onPress={onClose}
				style={{
					position: "fixed",
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					zIndex: 109,
				}}
			/>
			<View
				style={{
					position: "absolute",
					top: 44,
					right: 0,
					minWidth: 168,
					backgroundColor: "#FFFFFF",
					borderRadius: 14,
					borderWidth: 1,
					borderColor: "#E8ECF2",
					paddingVertical: 8,
					paddingHorizontal: 10,
					zIndex: 110,
					shadowColor: "#000000",
					shadowOpacity: 0.12,
					shadowOffset: { width: 0, height: 8 },
					shadowRadius: 16,
					elevation: 20,
				}}>
				<Text
					numberOfLines={1}
					style={{
						color: colors.textDark,
						fontSize: 13,
						fontWeight: "600",
						marginBottom: 8,
						paddingHorizontal: 6,
					}}>
					{displayName}
				</Text>
				<TouchableOpacity
					onPress={onLogout}
					activeOpacity={0.85}
					style={{
						flexDirection: "row",
						alignItems: "center",
						borderRadius: 10,
						paddingVertical: 10,
						paddingHorizontal: 8,
						backgroundColor: "#FFF5F5",
					}}>
					<Icon name="logout" size={18} color="#E53935" style={{ marginRight: 8 }} />
					<Text style={{ color: "#E53935", fontSize: 13, fontWeight: "600" }}>Logout</Text>
				</TouchableOpacity>
			</View>
		</>
	);
}

function NotificationsPanel({ notifications, loading, onClose, onSelect }) {
	return (
		<>
			<TouchableOpacity
				activeOpacity={1}
				onPress={onClose}
				style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 109 }}
			/>
			<View
				style={{
					position: "absolute",
					top: 44,
					right: 0,
					width: 300,
					maxHeight: 400,
					backgroundColor: "#FFFFFF",
					borderRadius: 14,
					borderWidth: 1,
					borderColor: "#E8ECF2",
					paddingVertical: 8,
					zIndex: 110,
					shadowColor: "#000000",
					shadowOpacity: 0.12,
					shadowOffset: { width: 0, height: 8 },
					shadowRadius: 16,
					elevation: 20,
				}}>
				<Text
					style={{
						color: colors.textDark,
						fontSize: 14,
						fontWeight: "bold",
						paddingHorizontal: 14,
						paddingVertical: 6,
					}}>
					Notifications
				</Text>
				<View style={{ height: 1, backgroundColor: "#F0F3F7", marginBottom: 4 }} />
				{loading ? (
					<View style={{ paddingVertical: 24 }}>
						<ActivityIndicator color={colors.primary} />
					</View>
				) : notifications.length === 0 ? (
					<Text style={{ color: "#90A4AE", fontSize: 13, paddingHorizontal: 14, paddingVertical: 20, textAlign: "center" }}>
						Wala pang notification.
					</Text>
				) : (
					<ScrollView style={{ maxHeight: 340 }}>
						{notifications.map((n) => (
							<TouchableOpacity
								key={n.id}
								activeOpacity={0.85}
								onPress={() => onSelect?.(n)}
								style={{
									flexDirection: "row",
									paddingHorizontal: 14,
									paddingVertical: 10,
									backgroundColor: n.read ? "transparent" : "#F0F7FF",
								}}>
								<View
									style={{
										backgroundColor: n.type === "community_event" ? "#E8F5E9" : "#E3F2FD",
										borderRadius: 999,
										width: 34,
										height: 34,
										alignItems: "center",
										justifyContent: "center",
										marginRight: 10,
									}}>
									<Icon
										name={n.type === "community_event" ? "event" : "campaign"}
										size={18}
										color={n.type === "community_event" ? "#2E7D32" : colors.primary}
									/>
								</View>
								<View style={{ flex: 1 }}>
									<Text style={{ color: "#263238", fontSize: 13, fontWeight: "600" }} numberOfLines={2}>
										{n.title}
									</Text>
									{n.body ? (
										<Text style={{ color: "#546E7A", fontSize: 12, marginTop: 1 }} numberOfLines={2}>
											{n.body}
										</Text>
									) : null}
									<Text style={{ color: "#B0BEC5", fontSize: 10, marginTop: 2 }}>{timeAgo(n.created_at)}</Text>
								</View>
							</TouchableOpacity>
						))}
					</ScrollView>
				)}
			</View>
		</>
	);
}

export default function AppHeader({
	variant = "main",
	title,
	onBack,
	onLogoPress,
	onNavigate,
	onNotificationPress,
	onProfilePress,
	showNotifications = true,
	showProfile = true,
	profileImageUri,
}) {
	const { photoURL, displayName } = useAuth();
	const avatarUri = profileImageUri ?? photoURL;
	const avatarName = displayName;
	const [menuOpen, setMenuOpen] = useState(false);
	const [notifOpen, setNotifOpen] = useState(false);
	const { notifications, unreadCount, loading: notifLoading, markAllRead, markOneRead } = useNotifications();

	useEffect(() => {
		setMenuOpen(false);
		setNotifOpen(false);
	}, [variant, title]);

	const handleNotificationPress = () => {
		if (onNotificationPress) {
			onNotificationPress();
			return;
		}
		setNotifOpen((open) => {
			const next = !open;
			if (next && unreadCount > 0) markAllRead();
			return next;
		});
	};

	const handleSelectNotification = (n) => {
		setNotifOpen(false);
		if (!n?.read) markOneRead(n.id);
		const dest = getNotificationDestination(n);
		onNavigate?.(dest);
	};

	const handleProfilePress = () => {
		if (onProfilePress) {
			onProfilePress();
			return;
		}
		setMenuOpen((open) => !open);
	};

	const handleLogout = async () => {
		setMenuOpen(false);
		try {
			await logout();
		} catch {
			// Auth listener will still redirect if sign-out partially succeeds.
		}
	};

	if (variant === "auth") {
		return (
			<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
				<TouchableOpacity onPress={onLogoPress} activeOpacity={0.85} style={{ marginRight: 11 }}>
					<LogoImage size={48} />
				</TouchableOpacity>
				<View>
					<Text style={{ color: colors.primary, fontSize: 15, fontWeight: "bold" }}>PuliLeNews</Text>
					<Text style={{ color: "#90A4AE", fontSize: 10 }}>Pulilan, Bulacan</Text>
				</View>
			</View>
		);
	}

	if (variant === "back") {
		return (
			<FixedHeaderShell>
				<TouchableOpacity
					onPress={onBack}
					activeOpacity={0.85}
					style={{ borderRadius: 12, padding: 4, marginRight: 8 }}>
					<Icon name="arrow_back" size={22} color={colors.primary} />
				</TouchableOpacity>
				<Text style={{ color: colors.primary, fontSize: 16, fontWeight: "bold", flex: 1 }}>{title}</Text>
			</FixedHeaderShell>
		);
	}

	const isReport = variant === "report";
	const logoSize = isReport ? 36 : 40;

	return (
		<FixedHeaderShell>
			<TouchableOpacity onPress={onLogoPress} activeOpacity={0.85} style={{ marginRight: 8 }}>
				<LogoImage size={logoSize} />
			</TouchableOpacity>

			<View>
				<Text
					style={{
						color: colors.primary,
						fontSize: 15,
						fontWeight: isReport ? "600" : "bold",
					}}>
					PuliLeNews
				</Text>
				<Text style={{ color: "#90A4AE", fontSize: 10 }}>Pulilan, Bulacan</Text>
			</View>

			<View style={{ flex: 1 }} />

			{isReport && title ? (
				<Text style={{ color: colors.textDark, fontSize: 14, fontWeight: "600", marginRight: 8 }}>{title}</Text>
			) : null}

			{showNotifications && (
				<View style={{ position: "relative", zIndex: 111, marginRight: 8 }}>
					{notifOpen ? (
						<NotificationsPanel
							notifications={notifications}
							loading={notifLoading}
							onClose={() => setNotifOpen(false)}
							onSelect={handleSelectNotification}
						/>
					) : null}
					<TouchableOpacity
						onPress={handleNotificationPress}
						activeOpacity={0.85}
						style={{
							flexDirection: "row",
							alignItems: "center",
							backgroundColor: "#FFFFFF",
							borderRadius: 33554400,
							paddingVertical: 7,
							paddingHorizontal: 9,
						}}>
						<Icon
							name={unreadCount > 0 ? "notifications_active" : "notifications"}
							size={22}
							color={unreadCount > 0 ? colors.primary : "#546E7A"}
						/>
						{unreadCount > 0 && (
							<View
								style={{
									position: "absolute",
									top: 2,
									right: 2,
									minWidth: 16,
									height: 16,
									paddingHorizontal: 3,
									backgroundColor: "#E53935",
									borderColor: "#FFFFFF",
									borderRadius: 33554400,
									borderWidth: 1.5,
									alignItems: "center",
									justifyContent: "center",
								}}>
								<Text style={{ color: "#FFFFFF", fontSize: 9, fontWeight: "bold" }}>
									{unreadCount > 9 ? "9+" : unreadCount}
								</Text>
							</View>
						)}
					</TouchableOpacity>
				</View>
			)}

			{showProfile && (
				<View style={{ position: "relative", zIndex: 110 }}>
					{menuOpen ? (
						<ProfileMenu
							displayName={avatarName}
							onLogout={handleLogout}
							onClose={() => setMenuOpen(false)}
						/>
					) : null}
					<TouchableOpacity
						onPress={handleProfilePress}
						activeOpacity={0.85}
						style={{
							borderColor: menuOpen ? colors.primary : colors.primaryLight,
							borderRadius: 33554400,
							borderWidth: 2,
							padding: 2,
						}}>
						<ProfileAvatar uri={avatarUri} name={avatarName} size={32} />
					</TouchableOpacity>
				</View>
			)}
		</FixedHeaderShell>
	);
}
