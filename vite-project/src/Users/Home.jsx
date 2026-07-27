import React, { useCallback, useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import AppHeader, { FLOATING_HEADER_OFFSET } from "../components/AppHeader.jsx";
import HomeFeedCard from "../components/HomeFeedCard.jsx";
import { View, ScrollView, TouchableOpacity, Text, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomNavBar, { FLOATING_NAV_OFFSET } from "../components/BottomNavBar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import useWeather from "../hooks/useWeather.js";
import useTimeGreeting from "../hooks/useTimeGreeting.js";
import WeatherBanner from "../components/WeatherBanner.jsx";
import { isSupabaseConfigured } from "../supabase/config.js";
import { listFeedPosts } from "../supabase/feed.js";
import { subscribeToAnnouncements } from "../supabase/announcements.js";
import useLiveReload from "../hooks/useLiveReload.js";

const FEED_FILTERS = [
	{ id: "all", label: "All" },
	{ id: "emergency", label: "Emergency" },
	{ id: "news", label: "News" },
	{ id: "events", label: "Events" },
	{ id: "reports", label: "Reports" },
];

export default function Home({ onNavigate, navTab = "home" }) {
	const { firstName, user, displayName, photoURL } = useAuth();
	const timeGreeting = useTimeGreeting();
	const { weather, loading: weatherLoading, refreshing: weatherRefreshing, theme, scene, refresh: refreshWeather } = useWeather();
	const greetingMessage = `${timeGreeting}, ${firstName}!`;

	const [filter, setFilter] = useState("all");
	const [posts, setPosts] = useState([]);
	const [feedLoading, setFeedLoading] = useState(true);
	const [feedError, setFeedError] = useState("");

	const loadFeed = useCallback(async ({ quiet = false } = {}) => {
		if (!isSupabaseConfigured) {
			setFeedLoading(false);
			setPosts([]);
			return;
		}
		if (!quiet) {
			setFeedLoading(true);
			setFeedError("");
		}
		try {
			const data = await listFeedPosts({
				category: filter,
				userId: user?.uid,
			});
			setPosts(data);
			if (quiet) setFeedError("");
		} catch (err) {
			if (!quiet) {
				setFeedError(err.message || "Hindi ma-load ang feed.");
				setPosts([]);
			}
		} finally {
			if (!quiet) setFeedLoading(false);
		}
	}, [filter, user?.uid]);

	useEffect(() => {
		loadFeed();
	}, [loadFeed]);

	// Live: kapag nag-post/edit/delete ang admin ng news → agad sa Home (walang refresh)
	useLiveReload(
		() => loadFeed({ quiet: true }),
		() =>
			subscribeToAnnouncements({
				onInsert: (row) => {
					if (!row?.id) return;
					if (filter !== "all" && row.category !== filter) return;
					const feedPost = {
						...row,
						like_count: 0,
						comment_count: 0,
						save_count: 0,
						liked_by_me: false,
						saved_by_me: false,
					};
					setPosts((prev) => {
						if (prev.some((p) => p.id === row.id)) return prev;
						return [feedPost, ...prev];
					});
					// Quiet reload para kumpleto ang fields / engagement
					loadFeed({ quiet: true });
				},
				onUpdate: (row) => {
					if (!row?.id) return;
					setPosts((prev) => prev.map((p) => (p.id === row.id ? { ...p, ...row } : p)));
				},
				onDelete: (row) => {
					if (!row?.id) return;
					setPosts((prev) => prev.filter((p) => p.id !== row.id));
				},
			}),
		{ deps: [filter, loadFeed], pollMs: 20000 },
	);

	return (
		<SafeAreaView 
			style={{
				flex: 1,
				backgroundColor: "#FFFFFF",
			}}>
			<AppHeader variant="main" onNavigate={onNavigate} />
			<ScrollView  
				style={{
					flex: 1,
					backgroundColor: "#FFFFFF",
				}}
				contentContainerStyle={{
					paddingTop: FLOATING_HEADER_OFFSET,
					paddingBottom: FLOATING_NAV_OFFSET,
				}}>
				<View 
					style={{
						flexDirection: "row",
						marginBottom: 26,
						marginLeft: 16,
						marginRight: 16,
					}}>
					<WeatherBanner
						weather={weather}
						loading={weatherLoading}
						refreshing={weatherRefreshing}
						theme={theme}
						scene={scene}
						greetingMessage={greetingMessage}
						onRefresh={refreshWeather}
					/>
				</View>
				<View 
					style={{
						flexDirection: "row",
						justifyContent: "space-between",
						alignItems: "center",
						marginBottom: 8,
						marginHorizontal: 15,
					}}>
					<Text style={{ color: "#004D99", fontSize: 16, fontWeight: "bold" }}>{"Latest Updates"}</Text>
					<TouchableOpacity 
						style={{
							flexDirection: "row",
							alignItems: "center",
							backgroundColor: "#E3F2FD",
							borderRadius: 33554400,
							paddingVertical: 4,
							paddingHorizontal: 12,
						}} onPress={()=>alert('Pressed!')}>
						<Icon name="verified" size={12} color="#004D99" style={{ marginRight: 9 }} />
						<Text style={{ color: "#004D99", fontSize: 12 }}>{"Filter"}</Text>
					</TouchableOpacity>
				</View>
				<View
					style={{
						alignSelf: "flex-start",
						flexDirection: "row",
						alignItems: "center",
						marginBottom: 20,
						marginLeft: 15,
						flexWrap: "wrap",
					}}>
					{FEED_FILTERS.map((tab) => {
						const active = filter === tab.id;
						return (
							<TouchableOpacity key={tab.id} onPress={() => setFilter(tab.id)} activeOpacity={0.85} style={{ marginRight: 8, marginBottom: 8 }}>
								{active ? (
									<LinearGradient
										start={{ x: 0, y: 0 }}
										end={{ x: 0, y: 1 }}
										colors={["#1565C0", "#004D99"]}
										style={{ borderRadius: 33554400, paddingVertical: 7, paddingHorizontal: 16 }}>
										<Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600" }}>{tab.label}</Text>
									</LinearGradient>
								) : (
									<View
										style={{
											backgroundColor: "#FFFFFF",
											borderColor: "#E0E0E0",
											borderRadius: 33554400,
											borderWidth: 1,
											paddingVertical: 7,
											paddingHorizontal: 17,
										}}>
										<Text style={{ color: "#546E7A", fontSize: 13 }}>{tab.label}</Text>
									</View>
								)}
							</TouchableOpacity>
						);
					})}
				</View>

				{!isSupabaseConfigured ? (
					<Text style={{ color: "#546E7A", fontSize: 13, textAlign: "center", marginHorizontal: 24, marginBottom: 24 }}>
						I-run ang supabase/feed-engagement.sql sa SQL Editor para lumabas ang Home feed.
					</Text>
				) : feedLoading ? (
					<ActivityIndicator color="#004D99" style={{ marginVertical: 32 }} />
				) : feedError ? (
					<Text style={{ color: "#E53935", fontSize: 13, textAlign: "center", marginHorizontal: 24 }}>{feedError}</Text>
				) : posts.length === 0 ? (
					<Text style={{ color: "#546E7A", fontSize: 13, textAlign: "center", marginHorizontal: 24 }}>
						Walang post sa category na ito.
					</Text>
				) : (
					posts.map((post) => (
						<HomeFeedCard
							key={post.id}
							post={post}
							userId={user?.uid}
							displayName={displayName}
							photoURL={photoURL}
						/>
					))
				)}
			</ScrollView>
			<BottomNavBar activeTab={navTab} onTabPress={onNavigate} />
		</SafeAreaView>
	);
}