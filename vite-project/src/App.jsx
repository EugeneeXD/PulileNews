import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import PulileNewsSplashV2 from "./components/PulileNewsSplashV2.jsx";
import Login from "./Users/Login.jsx";
import Register from "./Users/Register.jsx";
import Home from "./Users/Home.jsx";
import Report from "./Users/Report.jsx";
import Details from "./Users/Details.jsx";
import Review from "./Users/Review.jsx";
import Concerns from "./Users/Concerns.jsx";
import Community from "./Users/Community.jsx";
import Profile from "./Users/Profile.jsx";
import AdminDashboard from "./admin/dashboard.jsx";
import AdminConcerns from "./admin/concern.jsx";
import AdminNews from "./admin/news.jsx";
import AdminCommunity from "./admin/community.jsx";
import AdminAnalytics from "./admin/analytics.jsx";
import AdminUsers from "./admin/users.jsx";
import { View, ActivityIndicator, Text, TouchableOpacity } from "react-native";
import { useAuth } from "./context/AuthContext.jsx";
import { DEFAULT_REPORT_DATA } from "./constants/reportCategories.js";
import { completeFacebookRedirectSignIn, logout } from "./firebase/auth.js";
import { auth } from "./firebase/config.js";
import Icon from "./components/Icon.jsx";

const TAB_PAGES = {
	home: Home,
	concerns: Concerns,
	community: Community,
	profile: Profile,
};

const AUTH_PHASES = new Set(["checking", "splash", "login", "register"]);

function AdminScreen() {
	// Simple admin router: sidebar clicks switch pages. Logout is inside AdminHeader.
	const [adminPage, setAdminPage] = useState("dashboard");
	const [focusPostId, setFocusPostId] = useState(null);

	const handleNavigate = (dest) => {
		if (dest && typeof dest === "object") {
			const page = dest.page || dest.id || "dashboard";
			setAdminPage(page);
			setFocusPostId(dest.postId || null);
			return;
		}
		setAdminPage(dest || "dashboard");
		setFocusPostId(null);
	};

	if (adminPage === "concerns") {
		return <AdminConcerns onNavigate={handleNavigate} />;
	}
	if (adminPage === "analytics") {
		return <AdminAnalytics onNavigate={handleNavigate} />;
	}
	if (adminPage === "news") {
		return (
			<AdminNews
				onNavigate={handleNavigate}
				focusPostId={focusPostId}
				onFocusHandled={() => setFocusPostId(null)}
			/>
		);
	}
	if (adminPage === "community") {
		return <AdminCommunity onNavigate={handleNavigate} />;
	}
	if (adminPage === "users") {
		return <AdminUsers onNavigate={handleNavigate} />;
	}
	return <AdminDashboard onNavigate={handleNavigate} />;
}

function BlockedAccountScreen({ reason }) {
	return (
		<View
			style={{
				flex: 1,
				minHeight: "100vh",
				alignItems: "center",
				justifyContent: "center",
				backgroundColor: "#F4F7FC",
				paddingHorizontal: 28,
			}}>
			<View
				style={{
					backgroundColor: "#FFFFFF",
					borderRadius: 20,
					paddingVertical: 32,
					paddingHorizontal: 28,
					maxWidth: 420,
					width: "100%",
					alignItems: "center",
					borderWidth: 1,
					borderColor: "#FFCDD2",
				}}>
				<View
					style={{
						backgroundColor: "#FFEBEE",
						borderRadius: 999,
						padding: 14,
						marginBottom: 16,
					}}>
					<Icon name="block" size={32} color="#C62828" />
				</View>
				<Text style={{ color: "#C62828", fontSize: 18, fontWeight: "bold", marginBottom: 8, textAlign: "center" }}>
					Account Blocked
				</Text>
				<Text style={{ color: "#546E7A", fontSize: 13, textAlign: "center", lineHeight: 20, marginBottom: 8 }}>
					Na-block ang account mo ng admin. Hindi ka pwedeng mag-post o gumamit ng app sa ngayon.
				</Text>
				{reason ? (
					<Text style={{ color: "#C62828", fontSize: 12, textAlign: "center", marginBottom: 20 }}>
						Reason: {reason}
					</Text>
				) : (
					<View style={{ height: 12 }} />
				)}
				<TouchableOpacity
					onPress={() => logout()}
					activeOpacity={0.85}
					style={{
						backgroundColor: "#1565C0",
						borderRadius: 12,
						paddingVertical: 12,
						paddingHorizontal: 24,
					}}>
					<Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600" }}>Logout</Text>
				</TouchableOpacity>
			</View>
		</View>
	);
}

export default function App() {
	const { isAdmin, isBlocked, blockReason, loading: authLoading } = useAuth();
	const [appPhase, setAppPhase] = useState("checking");
	const [activeTab, setActiveTab] = useState("home");
	const [reportStep, setReportStep] = useState(null);
	const [selectedCategory, setSelectedCategory] = useState(null);
	const [reportData, setReportData] = useState(DEFAULT_REPORT_DATA);

	useEffect(() => {
		let mounted = true;

		(async () => {
			try {
				await completeFacebookRedirectSignIn();
			} catch {
				// Ignore redirect errors here; auth listener handles state.
			}

			if (!mounted) return;
			setAppPhase(auth.currentUser ? "main" : "splash");
		})();

		const unsubscribe = onAuthStateChanged(auth, (user) => {
			setAppPhase((phase) => {
				if (user) {
					if (AUTH_PHASES.has(phase)) return "main";
					return phase;
				}
				return phase === "main" ? "login" : phase;
			});
		});

		return () => {
			mounted = false;
			unsubscribe();
		};
	}, []);

	const handleNavigate = (tab) => {
		setActiveTab(tab);
		if (tab !== "report") {
			setReportStep(null);
			setSelectedCategory(null);
			setReportData(DEFAULT_REPORT_DATA);
		}
	};

	const handleSelectCategory = (category) => {
		setSelectedCategory(category);
		setReportStep("details");
	};

	if (appPhase === "checking") {
		return null;
	}

	if (appPhase === "splash") {
		return <PulileNewsSplashV2 onFinish={() => setAppPhase("login")} />;
	}

	if (appPhase === "login") {
		return (
			<Login
				onSignIn={() => {
					if (auth.currentUser) setAppPhase("main");
				}}
				onCreateAccount={() => setAppPhase("register")}
			/>
		);
	}

	if (appPhase === "register") {
		return (
			<Register
				onBackToLogin={() => setAppPhase("login")}
				onSignIn={() => {
					if (auth.currentUser) setAppPhase("main");
				}}
			/>
		);
	}

	if (!auth.currentUser) {
		return <Login onSignIn={() => setAppPhase("main")} onCreateAccount={() => setAppPhase("register")} />;
	}

	// Naghihintay pa ng profile/role mula Firestore — iwas flash ng maling screen
	if (authLoading) {
		return (
			<View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF" }}>
				<ActivityIndicator size="large" color="#004D99" />
			</View>
		);
	}

	// Blocked users: hindi pwedeng gumamit ng app (troll / abuse)
	if (isBlocked && !isAdmin) {
		return <BlockedAccountScreen reason={blockReason} />;
	}

	// Admin → admin dashboard lang; walang access sa user tabs
	if (isAdmin) {
		return <AdminScreen />;
	}

	if (activeTab === "report") {
		if (reportStep === "review" && selectedCategory) {
			return (
				<Review
					category={selectedCategory}
					reportData={reportData}
					onBack={() => setReportStep("details")}
					onNavigate={handleNavigate}
					onSubmitted={() => {
						setReportStep(null);
						setSelectedCategory(null);
						setReportData(DEFAULT_REPORT_DATA);
						setActiveTab("concerns");
					}}
				/>
			);
		}

		if (reportStep === "details" && selectedCategory) {
			return (
				<Details
					category={selectedCategory}
					reportData={reportData}
					onChange={setReportData}
					onContinue={() => setReportStep("review")}
					onBack={() => {
						setReportStep(null);
						setSelectedCategory(null);
					}}
					onNavigate={handleNavigate}
				/>
			);
		}

		return (
			<Report
				onNavigate={handleNavigate}
				onSelectCategory={handleSelectCategory}
			/>
		);
	}

	const Page = TAB_PAGES[activeTab];
	return <Page onNavigate={handleNavigate} />;
}
