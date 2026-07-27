import React from "react";
import { View, TouchableOpacity, Text } from "react-native";
import Icon from "./Icon.jsx";
import { colors } from "../constants/theme.js";
import { LinearGradient } from "expo-linear-gradient";

// Home sits in the CENTER as an elevated primary button.
const TABS = [
	{ id: "concerns", label: "Concerns", icon: "forum" },
	{ id: "report", label: "Report", icon: "campaign" },
	{ id: "home", label: "Home", icon: "home", center: true },
	{ id: "community", label: "Community", icon: "groups" },
	{ id: "profile", label: "Profile", icon: "person" },
];

export const FLOATING_NAV_OFFSET = 110;

export default function BottomNavBar({ activeTab, onTabPress }) {
	return (
		<View
			pointerEvents="box-none"
			style={{
				position: "fixed",
				bottom: 16,
				left: 16,
				right: 16,
				zIndex: 100,
			}}>
			<View
				style={{
					backgroundColor: "#F8F9FB",
					borderRadius: 28,
					borderWidth: 1,
					borderColor: "#E8ECF2",
					paddingTop: 10,
					paddingBottom: 10,
					paddingHorizontal: 8,
					flexDirection: "row",
					alignItems: "center",
					justifyContent: "space-around",
					shadowColor: colors.primary,
					shadowOpacity: 0.15,
					shadowOffset: { width: 0, height: 8 },
					shadowRadius: 20,
					elevation: 16,
				}}>
				{TABS.map((tab) => {
					const isActive = activeTab === tab.id;

					if (tab.center) {
						return (
							<TouchableOpacity
								key={tab.id}
								onPress={() => onTabPress(tab.id)}
								activeOpacity={0.85}
								style={{
									alignItems: "center",
									justifyContent: "center",
									marginTop: -34,
								}}>
								<LinearGradient
									start={{ x: 0, y: 0 }}
									end={{ x: 1, y: 1 }}
									colors={["#1565C0", "#004D99"]}
									style={{
										width: 60,
										height: 60,
										borderRadius: 30,
										alignItems: "center",
										justifyContent: "center",
										borderWidth: 4,
										borderColor: "#FFFFFF",
										shadowColor: colors.primary,
										shadowOpacity: 0.4,
										shadowOffset: { width: 0, height: 6 },
										shadowRadius: 12,
										elevation: 20,
									}}>
									<Icon name={tab.icon} size={26} color="#FFFFFF" />
								</LinearGradient>
								<Text
									style={{
										color: isActive ? colors.primary : "#546E7A",
										fontSize: 11,
										fontWeight: isActive ? "700" : "600",
										marginTop: 3,
									}}>
									{tab.label}
								</Text>
							</TouchableOpacity>
						);
					}

					return (
						<TouchableOpacity
							key={tab.id}
							onPress={() => onTabPress(tab.id)}
							activeOpacity={0.8}
							style={{
								alignItems: "center",
								justifyContent: "center",
								minWidth: 56,
								paddingVertical: 6,
								paddingHorizontal: isActive ? 12 : 4,
								borderRadius: 20,
								backgroundColor: isActive ? colors.primary : "transparent",
							}}>
							<Icon
								name={tab.icon}
								size={22}
								color={isActive ? "#FFFFFF" : "#546E7A"}
								style={{ marginBottom: 2 }}
							/>
							<Text
								style={{
									color: isActive ? "#FFFFFF" : "#546E7A",
									fontSize: 11,
									fontWeight: isActive ? "600" : "500",
								}}>
								{tab.label}
							</Text>
						</TouchableOpacity>
					);
				})}
			</View>
		</View>
	);
}
