import React, { useState } from "react";
import Icon from "../components/Icon.jsx";
import AppHeader from "../components/AppHeader.jsx";
import { View, ScrollView, TouchableOpacity, Text, TextInput, Image, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { registerWithEmail, getAuthErrorMessage } from "../firebase/auth.js";

function isValidPassword(password) {
	return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export default function Register({ onBackToLogin, onSignIn }) {
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const [agreedToTerms, setAgreedToTerms] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");

	const canSubmit =
		firstName.trim() &&
		lastName.trim() &&
		email.trim() &&
		isValidPassword(password) &&
		password === confirmPassword &&
		agreedToTerms &&
		!loading;

	const handleRegister = async () => {
		setError("");

		if (!firstName.trim() || !lastName.trim()) {
			setError("Ilagay ang buong pangalan.");
			return;
		}
		if (!email.trim()) {
			setError("Ilagay ang email address.");
			return;
		}
		if (!isValidPassword(password)) {
			setError("Password dapat may 8+ characters, letters, at numbers.");
			return;
		}
		if (password !== confirmPassword) {
			setError("Hindi magkatugma ang password.");
			return;
		}
		if (!agreedToTerms) {
			setError("Kailangan mong sumang-ayon sa Terms at Privacy Policy.");
			return;
		}

		setLoading(true);
		try {
			await registerWithEmail(email.trim(), password, {
				firstName: firstName.trim(),
				lastName: lastName.trim(),
			});
			onSignIn?.();
		} catch (err) {
			setError(getAuthErrorMessage(err));
		} finally {
			setLoading(false);
		}
	};

	const inputStyle = {
		backgroundColor: "#F4F7FC",
		borderColor: "#E0E0E0",
		borderRadius: 12,
		borderWidth: 1,
		paddingVertical: 4,
		paddingHorizontal: 14,
		fontSize: 14,
		color: "#263238",
	};

	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
			<ScrollView style={{ flex: 1, backgroundColor: "#FFFFFF" }} keyboardShouldPersistTaps="handled">
				<View style={{ alignItems: "center", backgroundColor: "#F4F7FC", paddingVertical: 57 }}>
					<AppHeader variant="auth" />
					<Text style={{ marginBottom: 4 }}>{"Create your account"}</Text>
					<Text style={{ marginBottom: 23 }}>{"Join PuliLeNews and stay informed and safe."}</Text>

					<View
						style={{
							alignSelf: "stretch",
							backgroundColor: "#FFFFFF",
							borderRadius: 20,
							paddingVertical: 21,
							marginHorizontal: 16,
						}}>
						<Text style={{ marginBottom: 4, marginLeft: 24 }}>{"Full Name"}</Text>
						<TextInput
							placeholder="First name"
							placeholderTextColor="#999999"
							value={firstName}
							onChangeText={setFirstName}
							autoCapitalize="words"
							style={{ ...inputStyle, marginBottom: 16, marginHorizontal: 24 }}
						/>
						<TextInput
							placeholder="Last name"
							placeholderTextColor="#999999"
							value={lastName}
							onChangeText={setLastName}
							autoCapitalize="words"
							style={{ ...inputStyle, marginBottom: 13, marginHorizontal: 24 }}
						/>

						<Text style={{ marginBottom: 4, marginLeft: 24 }}>{"Email Address"}</Text>
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#F4F7FC",
								borderColor: "#E0E0E0",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 4,
								marginBottom: 13,
								marginHorizontal: 24,
							}}>
							<Icon name="mail" size={20} color="#004D99" style={{ marginLeft: 11, marginRight: 8 }} />
							<TextInput
								placeholder="juan@example.com"
								placeholderTextColor="#999999"
								value={email}
								onChangeText={setEmail}
								keyboardType="email-address"
								autoCapitalize="none"
								autoCorrect={false}
								style={{ flex: 1, fontSize: 14, color: "#263238", paddingVertical: 9, paddingRight: 12 }}
							/>
						</View>

						<Text style={{ marginBottom: 4, marginLeft: 24 }}>{"Password"}</Text>
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#F4F7FC",
								borderColor: "#E0E0E0",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 4,
								paddingHorizontal: 13,
								marginBottom: 8,
								marginHorizontal: 24,
							}}>
							<Icon name="lock" size={20} color="#999999" style={{ marginRight: 8 }} />
							<TextInput
								placeholder="Create a password"
								placeholderTextColor="#999999"
								value={password}
								onChangeText={setPassword}
								secureTextEntry={!showPassword}
								autoCapitalize="none"
								autoCorrect={false}
								style={{ flex: 1, fontSize: 14, color: "#263238", paddingVertical: 9 }}
							/>
							<TouchableOpacity onPress={() => setShowPassword((v) => !v)}>
								<Icon name={showPassword ? "visibility_off" : "visibility"} size={20} color="#999999" />
							</TouchableOpacity>
						</View>

						<Text style={{ color: "#90A4AE", fontSize: 12, marginBottom: 13, marginHorizontal: 24 }}>
							{"Use at least 8 characters with letters and numbers."}
						</Text>

						<Text style={{ marginBottom: 4, marginLeft: 24 }}>{"Confirm Password"}</Text>
						<View
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#F4F7FC",
								borderColor: "#E0E0E0",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 4,
								paddingHorizontal: 13,
								marginBottom: 22,
								marginHorizontal: 24,
							}}>
							<Icon name="lock" size={20} color="#999999" style={{ marginRight: 8 }} />
							<TextInput
								placeholder="Re-enter your password"
								placeholderTextColor="#999999"
								value={confirmPassword}
								onChangeText={setConfirmPassword}
								secureTextEntry={!showConfirmPassword}
								autoCapitalize="none"
								autoCorrect={false}
								style={{ flex: 1, fontSize: 14, color: "#263238", paddingVertical: 9 }}
							/>
							<TouchableOpacity onPress={() => setShowConfirmPassword((v) => !v)}>
								<Icon
									name={showConfirmPassword ? "visibility_off" : "visibility"}
									size={20}
									color="#999999"
								/>
							</TouchableOpacity>
						</View>

						<TouchableOpacity
							onPress={() => setAgreedToTerms((v) => !v)}
							style={{
								flexDirection: "row",
								alignItems: "center",
								marginBottom: 16,
								marginHorizontal: 24,
							}}>
							<View
								style={{
									width: 18,
									height: 18,
									justifyContent: "center",
									alignItems: "center",
									backgroundColor: agreedToTerms ? "#004D99" : "#FFFFFF",
									borderColor: agreedToTerms ? "#004D99" : "#E0E0E0",
									borderRadius: 5,
									borderWidth: 1,
									marginRight: 10,
								}}>
								{agreedToTerms && <Icon name="check" size={13} color="#FFFFFF" />}
							</View>
							<Text style={{ color: "#546E7A", fontSize: 13, flex: 1 }}>
								{"I agree to the Terms of Service and Privacy Policy of PuliLeNews."}
							</Text>
						</TouchableOpacity>

						{error ? (
							<Text style={{ color: "#E53935", fontSize: 13, marginBottom: 12, marginHorizontal: 24 }}>
								{error}
							</Text>
						) : null}

						<View style={{ paddingBottom: 8, marginBottom: 14, marginHorizontal: 24 }}>
							<TouchableOpacity
								disabled={!canSubmit}
								onPress={handleRegister}
								activeOpacity={0.85}
								style={{
									flexDirection: "row",
									justifyContent: "center",
									alignItems: "center",
									backgroundColor: canSubmit ? "#004D99" : "#B0BEC5",
									borderRadius: 14,
									paddingVertical: 12,
								}}>
								{loading ? (
									<ActivityIndicator color="#FFFFFF" />
								) : (
									<Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "bold" }}>
										{"Create Account"}
									</Text>
								)}
							</TouchableOpacity>
						</View>

						<View style={{ alignItems: "center", marginBottom: 18 }}>
							<View style={{ flexDirection: "row", alignItems: "center" }}>
								<Text style={{ color: "#546E7A", fontSize: 13, marginRight: 9 }}>
									{"Already have an account?"}
								</Text>
								<TouchableOpacity onPress={() => onBackToLogin?.()}>
									<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "bold" }}>{"Sign in"}</Text>
								</TouchableOpacity>
							</View>
						</View>
					</View>
				</View>
			</ScrollView>
		</SafeAreaView>
	);
}
