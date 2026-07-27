import React, { useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import AppHeader from "../components/AppHeader.jsx";
import {
	View,
	ScrollView,
	TouchableOpacity,
	Text,
	Image,
	TextInput,
	KeyboardAvoidingView,
	Platform,
	ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import {
	configureAuthPersistence,
	loginWithEmail,
	loginWithGoogle,
	loginWithFacebook,
	getAuthErrorMessage,
} from "../firebase/auth.js";
import { loadRememberMePreference, saveRememberMePreference } from "../utils/rememberMe.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login({ onSignIn, onForgotPassword, onCreateAccount }) {
	const { refreshAuthSession } = useAuth();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [rememberMe, setRememberMe] = useState(false);
	const [socialLoading, setSocialLoading] = useState(null);
	const [emailLoading, setEmailLoading] = useState(false);
	const [error, setError] = useState("");

	const isLoading = emailLoading || !!socialLoading;

	useEffect(() => {
		const saved = loadRememberMePreference();
		setRememberMe(saved.rememberMe);
		if (saved.email) setEmail(saved.email);
	}, []);

	const applyRememberMePreference = (shouldRemember, emailValue = email) => {
		saveRememberMePreference(shouldRemember, emailValue);
	};

	const handleEmailSignIn = async () => {
		setError("");

		if (!email.trim()) {
			setError("Ilagay ang email address.");
			return;
		}
		if (!password) {
			setError("Ilagay ang password.");
			return;
		}

		setEmailLoading(true);
		try {
			await configureAuthPersistence(rememberMe);
			await loginWithEmail(email.trim(), password);
			applyRememberMePreference(rememberMe, email);
			onSignIn?.();
		} catch (err) {
			setError(getAuthErrorMessage(err));
		} finally {
			setEmailLoading(false);
		}
	};

	const handleSocialSignIn = async (provider) => {
		setError("");
		setSocialLoading(provider);
		try {
			await configureAuthPersistence(rememberMe);
			applyRememberMePreference(rememberMe, email);

			if (provider === "google") {
				await loginWithGoogle();
			} else {
				await loginWithFacebook();
			}
			await refreshAuthSession();
			onSignIn?.();
			setSocialLoading(null);
		} catch (err) {
			setError(getAuthErrorMessage(err));
			setSocialLoading(null);
		}
	};

	return (
		<SafeAreaView
			style={{
				flex: 1,
				backgroundColor: "#FFFFFF",
			}}
		>
			<KeyboardAvoidingView
				style={{ flex: 1 }}
				behavior={Platform.OS === "ios" ? "padding" : undefined}
			>
				<ScrollView
					style={{
						flex: 1,
						backgroundColor: "#FFFFFF",
					}}
					keyboardShouldPersistTaps="handled"
					contentContainerStyle={{ flexGrow: 1 }}
				>
					<View
						style={{
							flex: 1,
							alignItems: "center",
							backgroundColor: "#F4F7FC",
							paddingTop: 67,
						}}
					>
						<View
							style={{
								transform: [{ scale: 1.2 }],
								marginBottom: 16,
							}}
						>
							<AppHeader variant="auth" />
						</View>

						<Text
							style={{
								fontSize: 22,
								fontWeight: "bold",
								color: "#263238",
								marginBottom: 4,
							}}
						>
							{"Welcome back!"}
						</Text>
						<Text
							style={{
								fontSize: 13,
								color: "#78909C",
								marginBottom: 24,
							}}
						>
							{"Sign in to stay informed and stay safe."}
						</Text>

						<View
							style={{
								alignSelf: "stretch",
								backgroundColor: "#FFFFFF",
								borderRadius: 20,
								paddingVertical: 28,
								marginBottom: 40,
								marginHorizontal: 26,
								shadowColor: "#000000",
								shadowOpacity: 0.06,
								shadowOffset: {
									width: 0,
									height: 8,
								},
								shadowRadius: 16,
								elevation: 6,
							}}
						>
							{/* Email */}
							<Text
								style={{
									fontSize: 13,
									fontWeight: "600",
									color: "#37474F",
									marginBottom: 6,
									marginLeft: 24,
								}}
							>
								{"Email Address"}
							</Text>
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#F4F7FC",
									borderColor: "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 4,
									marginBottom: 20,
									marginHorizontal: 25,
								}}
							>
								<Icon
									name="mail"
									size={20}
									color="#004D99"
									style={{ marginLeft: 11, marginRight: 8 }}
								/>
								<TextInput
									value={email}
									onChangeText={setEmail}
									placeholder="juan@example.com"
									placeholderTextColor="#999999"
									keyboardType="email-address"
									autoCapitalize="none"
									autoCorrect={false}
									accessibilityLabel="Email address"
									style={{
										flex: 1,
										fontSize: 14,
										color: "#263238",
										paddingVertical: 9,
										paddingRight: 12,
									}}
								/>
							</View>

							{/* Password */}
							<Text
								style={{
									fontSize: 13,
									fontWeight: "600",
									color: "#37474F",
									marginBottom: 5,
									marginLeft: 24,
								}}
							>
								{"Password"}
							</Text>
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#F4F7FC",
									borderColor: "#E0E0E0",
									borderRadius: 12,
									borderWidth: 1,
									paddingVertical: 4,
									paddingHorizontal: 11,
									marginBottom: 12,
									marginHorizontal: 25,
								}}
							>
								<Icon name="lock" size={20} color="#999999" style={{ marginRight: 8 }} />
								<TextInput
									value={password}
									onChangeText={setPassword}
									placeholder="Enter your password"
									placeholderTextColor="#999999"
									secureTextEntry={!showPassword}
									autoCapitalize="none"
									autoCorrect={false}
									accessibilityLabel="Password"
									style={{
										flex: 1,
										fontSize: 14,
										color: "#263238",
										paddingVertical: 9,
									}}
								/>
								<TouchableOpacity
									onPress={() => setShowPassword((v) => !v)}
									accessibilityRole="button"
									accessibilityLabel={showPassword ? "Hide password" : "Show password"}
									hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
								>
									<Icon
										name={showPassword ? "visibility_off" : "visibility"}
										size={20}
										color="#999999"
									/>
								</TouchableOpacity>
							</View>

							{/* Remember me / Forgot password */}
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									marginBottom: 20,
									marginHorizontal: 25,
								}}
							>
								<TouchableOpacity
									onPress={() => setRememberMe((v) => !v)}
									accessibilityRole="checkbox"
									accessibilityState={{ checked: rememberMe }}
									accessibilityLabel="Remember me"
									hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
									style={{
										flexDirection: "row",
										alignItems: "center",
									}}
								>
									<View
										style={{
											width: 18,
											height: 18,
											justifyContent: "center",
											alignItems: "center",
											backgroundColor: rememberMe ? "#004D99" : "#FFFFFF",
											borderColor: rememberMe ? "#004D99" : "#E0E0E0",
											borderRadius: 5,
											borderWidth: 1,
											marginRight: 7,
										}}
									>
										{rememberMe && <Icon name="check" size={13} color="#FFFFFF" />}
									</View>
									<Text style={{ color: "#546E7A", fontSize: 13 }}>{"Remember me"}</Text>
								</TouchableOpacity>

								<View style={{ flex: 1 }} />

								<TouchableOpacity
									onPress={() => onForgotPassword?.()}
									hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
								>
									<Text
										style={{
											color: "#004D99",
											fontSize: 13,
											fontWeight: "600",
										}}
									>
										{"Forgot password?"}
									</Text>
								</TouchableOpacity>
							</View>

							{/* Sign in button */}
							{error ? (
								<Text style={{ color: "#E53935", fontSize: 13, marginBottom: 12, marginHorizontal: 25 }}>
									{error}
								</Text>
							) : null}
							<TouchableOpacity
								activeOpacity={0.85}
								disabled={isLoading}
								style={{
									borderRadius: 14,
									marginBottom: 20,
									marginHorizontal: 25,
									overflow: "hidden",
									opacity: isLoading ? 0.7 : 1,
								}}
								onPress={handleEmailSignIn}
								accessibilityRole="button"
								accessibilityLabel="Sign in"
							>
								<LinearGradient
									start={{ x: 0, y: 0 }}
									end={{ x: 0, y: 1 }}
									colors={["#004D99", "#1565C0"]}
									style={{
										flexDirection: "row",
										justifyContent: "center",
										alignItems: "center",
										paddingVertical: 14,
									}}
								>
									{emailLoading ? (
										<ActivityIndicator color="#FFFFFF" />
									) : (
										<>
											<Icon name="login" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
											<Text
												style={{
													color: "#FFFFFF",
													fontSize: 15,
													fontWeight: "bold",
												}}
											>
												{"Sign In"}
											</Text>
										</>
									)}
								</LinearGradient>
							</TouchableOpacity>

							{/* Divider */}
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									marginBottom: 20,
									marginHorizontal: 25,
								}}
							>
								<View
									style={{
										height: 1,
										flex: 1,
										backgroundColor: "#E0E0E0",
										marginRight: 11,
									}}
								/>
								<Text
									style={{
										color: "#90A4AE",
										fontSize: 12,
										marginRight: 6,
									}}
								>
									{"or continue with"}
								</Text>
								<View
									style={{
										height: 1,
										flex: 1,
										backgroundColor: "#E0E0E0",
									}}
								/>
							</View>

							{/* Social buttons */}
							<View
								style={{
									flexDirection: "row",
									alignItems: "center",
									marginBottom: 30,
									marginHorizontal: 25,
								}}
							>
								<TouchableOpacity
									style={{
										flex: 1,
										flexDirection: "row",
										justifyContent: "center",
										alignItems: "center",
										backgroundColor: "#F4F7FC",
										borderColor: "#E0E0E0",
										borderRadius: 12,
										borderWidth: 1,
										paddingVertical: 13,
										marginRight: 12,
										opacity: socialLoading ? 0.7 : 1,
									}}
									disabled={isLoading}
									accessibilityRole="button"
									accessibilityLabel="Continue with Google"
									onPress={() => handleSocialSignIn("google")}
								>
									<Image
										source={{
											uri: "https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/zcnycaqy_expires_30_days.png",
										}}
										resizeMode="stretch"
										style={{
											width: 18,
											height: 18,
											marginRight: 8,
										}}
									/>
									<Text
										style={{
											color: "#37474F",
											fontSize: 13,
										}}
									>
										{"Google"}
									</Text>
								</TouchableOpacity>
								<TouchableOpacity
									style={{
										flex: 1,
										flexDirection: "row",
										justifyContent: "center",
										alignItems: "center",
										backgroundColor: "#F4F7FC",
										borderColor: "#E0E0E0",
										borderRadius: 12,
										borderWidth: 1,
										paddingVertical: 13,
										opacity: socialLoading ? 0.7 : 1,
									}}
									disabled={isLoading}
									accessibilityRole="button"
									accessibilityLabel="Continue with Facebook"
									onPress={() => handleSocialSignIn("facebook")}
								>
									<Image
										source={{
											uri: "https://storage.googleapis.com/tagjs-prod.appspot.com/v1/n5U7zJJkvL/9e7dx59s_expires_30_days.png",
										}}
										resizeMode="stretch"
										style={{
											width: 18,
											height: 18,
											marginRight: 8,
										}}
									/>
									<Text
										style={{
											color: "#37474F",
											fontSize: 13,
										}}
									>
										{"Facebook"}
									</Text>
								</TouchableOpacity>
							</View>

							{/* Sign up link */}
							<View
								style={{
									alignItems: "center",
									marginBottom: 25,
								}}
							>
								<View
									style={{
										flexDirection: "row",
										alignItems: "center",
									}}
								>
									<Text
										style={{
											color: "#546E7A",
											fontSize: 13,
											marginRight: 6,
										}}
									>
										{"Don't have an account?"}
									</Text>
									<TouchableOpacity onPress={() => onCreateAccount?.()}>
										<Text
											style={{
												color: "#004D99",
												fontSize: 13,
												fontWeight: "bold",
											}}
										>
											{"Create one"}
										</Text>
									</TouchableOpacity>
								</View>
							</View>

							{/* Footer links */}
							<View style={{ alignItems: "center" }}>
								<View
									style={{
										flexDirection: "row",
										alignItems: "center",
										flexWrap: "wrap",
										justifyContent: "center",
									}}
								>
									<Text style={{ color: "#90A4AE", fontSize: 11, marginRight: 14 }}>
										{"Privacy Policy"}
									</Text>
									<Text style={{ color: "#E0E0E0", fontSize: 11, marginRight: 17 }}>
										{"•"}
									</Text>
									<Text style={{ color: "#90A4AE", fontSize: 11, marginRight: 12 }}>
										{"Terms of Service"}
									</Text>
									<Text style={{ color: "#E0E0E0", fontSize: 11, marginRight: 17 }}>
										{"•"}
									</Text>
									<Text style={{ color: "#90A4AE", fontSize: 11 }}>{"Help Center"}</Text>
								</View>
							</View>
						</View>
					</View>
				</ScrollView>
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}
