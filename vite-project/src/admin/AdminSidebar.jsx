import React, { useEffect, useState } from "react";
import { View, TouchableOpacity, Text } from "react-native";
import Icon from "../components/Icon.jsx";
import pulileLogo from "../assets/pulilenews logo.jpg";
import { countConcernsSince, subscribeToConcerns } from "../supabase/concerns.js";

export const ADMIN_NAV_ITEMS = [
	{ id: "dashboard", label: "Dashboard", icon: "dashboard" },
	{ id: "concerns", label: "Concerns", icon: "campaign" },
	{ id: "users", label: "Users", icon: "group" },
	{ id: "analytics", label: "Analytics", icon: "bar_chart" },
	{ id: "news", label: "News", icon: "newspaper" },
	{ id: "community", label: "Community", icon: "groups" },
];

/** Kailan huling binuksan ng admin ang Concerns page. */
const CONCERNS_SEEN_KEY = "admin_concerns_seen_at";

function NavItem({ item, active, collapsed, onPress }) {
	return (
		<TouchableOpacity
			onPress={onPress}
			activeOpacity={0.8}
			style={{
				flexDirection: "row",
				alignItems: "center",
				backgroundColor: active ? "#E3F2FD" : "transparent",
				borderRadius: 12,
				paddingVertical: 9,
				paddingHorizontal: 10,
				marginBottom: 8,
			}}>
			<Icon
				name={item.icon}
				size={20}
				color={active ? "#1565C0" : "#546E7A"}
				style={{ marginRight: collapsed ? 0 : 14 }}
			/>
			{!collapsed && (
				<>
					<Text style={{ color: active ? "#1565C0" : "#546E7A", fontSize: 13, flex: 1 }}>
						{item.label}
					</Text>
					{item.badge ? (
						<View
							style={{
								backgroundColor: "#E53935",
								borderRadius: 999,
								paddingVertical: 1,
								paddingHorizontal: 6,
								marginLeft: 8,
							}}>
							<Text style={{ color: "#FFFFFF", fontSize: 10, fontWeight: "bold" }}>
								{item.badge > 99 ? "99+" : item.badge}
							</Text>
						</View>
					) : null}
				</>
			)}
		</TouchableOpacity>
	);
}

export default function AdminSidebar({ activeItem = "dashboard", onNavigate }) {
	const [collapsed, setCollapsed] = useState(false);
	const [concernBadge, setConcernBadge] = useState(0);
	const width = collapsed ? 64 : 200;

	// Bilangin ang mga bagong concern posts mula nang huling buksan ang Concerns page.
	useEffect(() => {
		if (activeItem === "concerns") return;
		let mounted = true;
		(async () => {
			try {
				const seenAt = localStorage.getItem(CONCERNS_SEEN_KEY);
				const count = await countConcernsSince(seenAt);
				if (mounted) setConcernBadge(count);
			} catch {
				// Hindi kritikal ang badge; huwag i-crash ang sidebar kung offline/di pa naka-setup.
			}
		})();
		return () => {
			mounted = false;
		};
	}, [activeItem]);

	// Live: bagong user concern → bump sidebar badge
	useEffect(() => {
		if (activeItem === "concerns") return undefined;
		return subscribeToConcerns({
			onInsert: () => {
				setConcernBadge((n) => n + 1);
			},
		});
	}, [activeItem]);

	const handleNavigate = (id) => {
		if (id === "concerns") {
			localStorage.setItem(CONCERNS_SEEN_KEY, new Date().toISOString());
			setConcernBadge(0);
		}
		onNavigate?.(id);
	};

	return (
		<>
		{/* Spacer: nagre-reserve ng space sa layout habang naka-fixed ang totoong sidebar */}
		<View style={{ width }} />
		<View
			style={{
				position: "fixed",
				top: 0,
				left: 0,
				bottom: 0,
				width,
				zIndex: 120,
				backgroundColor: "#FFFFFF",
				paddingVertical: 17,
				paddingHorizontal: 10,
				shadowColor: "#1565C012",
				shadowOpacity: 0.1,
				shadowOffset: { width: 2, height: 0 },
				shadowRadius: 16,
				elevation: 16,
			}}>
			{/* Logo */}
			<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 27 }}>
				<img
					src={pulileLogo}
					alt="PuliLeNews"
					style={{
						width: 40,
						height: 40,
						borderRadius: 10,
						objectFit: "contain",
						display: "block",
						marginRight: collapsed ? 0 : 10,
					}}
				/>
				{!collapsed && (
					<View>
						<Text style={{ color: "#1565C0", fontSize: 15, fontWeight: "600" }}>PuliLeNews</Text>
						<Text style={{ color: "#90A4AE", fontSize: 10 }}>Admin Panel</Text>
					</View>
				)}
			</View>

			{/* Nav items */}
			{ADMIN_NAV_ITEMS.map((item) => (
				<NavItem
					key={item.id}
					item={item.id === "concerns" && concernBadge > 0 ? { ...item, badge: concernBadge } : item}
					collapsed={collapsed}
					active={activeItem === item.id}
					onPress={() => handleNavigate(item.id)}
				/>
			))}

			<View style={{ flex: 1 }} />

			{/* Collapse toggle */}
			<TouchableOpacity
				onPress={() => setCollapsed((v) => !v)}
				activeOpacity={0.8}
				style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, paddingHorizontal: 10 }}>
				<Icon
					name={collapsed ? "chevron_right" : "chevron_left"}
					size={20}
					color="#90A4AE"
					style={{ marginRight: collapsed ? 0 : 14 }}
				/>
				{!collapsed && <Text style={{ color: "#90A4AE", fontSize: 13 }}>Collapse</Text>}
			</TouchableOpacity>
		</View>
		</>
	);
}
