import React from "react";
import { View, TouchableOpacity, Text, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "./Icon.jsx";
import WeatherBackgroundAnimation from "./WeatherBackgroundAnimation.jsx";

function Stat({ icon, value }) {
	return (
		<View style={{ flexDirection: "row", alignItems: "center", marginRight: 14 }}>
			<Icon name={icon} size={13} color="#FFFFFF" style={{ marginRight: 4, opacity: 0.85 }} />
			<Text style={{ color: "#FFFFFF", fontSize: 11, opacity: 0.9 }}>{value}</Text>
		</View>
	);
}

export default function WeatherBanner({
	weather,
	loading,
	refreshing,
	theme,
	scene,
	greetingMessage,
	onRefresh,
}) {
	return (
		<LinearGradient
			start={{ x: 0, y: 0 }}
			end={{ x: 0, y: 1 }}
			colors={theme.colors}
			style={{
				flex: 1,
				borderRadius: 20,
				paddingVertical: 14,
				paddingHorizontal: 16,
				marginTop: 15,
				overflow: "hidden",
				position: "relative",
			}}>
			<WeatherBackgroundAnimation scene={scene} />
			<View style={{ position: "relative", zIndex: 1 }}>
				{/* Temp on the left, details on the right */}
				<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
					<Text style={{ color: "#FFFFFF", fontSize: 44, fontWeight: "200", lineHeight: 48, marginRight: 12 }}>
						{loading ? "--" : `${weather?.temperature ?? "--"}°`}
					</Text>
					<View style={{ flex: 1 }}>
						<View style={{ flexDirection: "row", alignItems: "center" }}>
							<Icon name="place" size={11} color="#FFFFFF" style={{ marginRight: 3, opacity: 0.85 }} />
							<Text style={{ color: "#FFFFFF", fontSize: 11, opacity: 0.85 }}>Pulilan, Bulacan</Text>
						</View>
						<Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "600", marginTop: 1 }}>
							{loading ? "Loading..." : weather?.description ?? "Weather unavailable"}
						</Text>
						{!loading && weather ? (
							<Text style={{ color: "#FFFFFF", fontSize: 11, opacity: 0.8, marginTop: 1 }}>
								{`Feels like ${weather.feelsLike}° · H:${weather.high}° L:${weather.low}°`}
							</Text>
						) : null}
					</View>
					<TouchableOpacity
						onPress={onRefresh}
						disabled={refreshing}
						activeOpacity={0.8}
						style={{
							backgroundColor: "#FFFFFF24",
							borderRadius: 999,
							padding: 6,
							alignSelf: "flex-start",
						}}>
						{refreshing ? (
							<ActivityIndicator size={13} color="#FFFFFF" />
						) : (
							<Icon name="refresh" size={13} color="#FFFFFF" />
						)}
					</TouchableOpacity>
				</View>

				{/* Compact stats line */}
				{!loading && weather ? (
					<View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
						<Stat icon="water_drop" value={`${weather.humidity}%`} />
						<Stat icon="air" value={`${weather.windSpeed} km/h`} />
						<Stat
							icon="umbrella"
							value={weather.rainChance != null ? `${weather.rainChance}%` : "--"}
						/>
						{weather.isRaining ? (
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#FFFFFF24",
									borderRadius: 999,
									paddingVertical: 2,
									paddingHorizontal: 8,
								}}>
								<Icon name="water" size={11} color="#FFFFFF" style={{ marginRight: 3 }} />
								<Text style={{ color: "#FFFFFF", fontSize: 10 }}>Umuulan</Text>
							</View>
						) : null}
					</View>
				) : null}

				{/* Greeting */}
				<Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "600" }}>{`${greetingMessage} 👋`}</Text>
				<Text style={{ color: "#FFFFFF", fontSize: 11, opacity: 0.85, marginTop: 1 }}>
					Stay informed, stay safe.
				</Text>
			</View>
		</LinearGradient>
	);
}
