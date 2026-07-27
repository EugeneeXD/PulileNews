import React, { useEffect, useState } from "react";
import { View, Text } from "react-native";
import { colors } from "../constants/theme.js";
import { getInitials } from "../utils/userDisplay.js";

export default function ProfileAvatar({ uri, name, size = 32, style }) {
	const radius = size / 2;
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		setFailed(false);
	}, [uri]);

	const showImage = Boolean(uri?.trim()) && !failed;

	if (showImage) {
		return (
			<View
				style={[
					{
						width: size,
						height: size,
						borderRadius: radius,
						overflow: "hidden",
						backgroundColor: "#E8ECF2",
					},
					style,
				]}>
				<img
					src={uri.trim()}
					alt={name || "Profile"}
					referrerPolicy="no-referrer"
					crossOrigin="anonymous"
					onError={() => setFailed(true)}
					style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
				/>
			</View>
		);
	}

	return (
		<View
			style={[
				{
					width: size,
					height: size,
					borderRadius: radius,
					backgroundColor: colors.primary,
					alignItems: "center",
					justifyContent: "center",
				},
				style,
			]}>
			<Text style={{ color: "#FFFFFF", fontSize: Math.max(11, size * 0.34), fontWeight: "bold" }}>
				{getInitials(name)}
			</Text>
		</View>
	);
}
