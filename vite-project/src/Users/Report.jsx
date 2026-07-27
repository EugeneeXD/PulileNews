import React from "react";
import Icon from "../components/Icon.jsx";
import AppHeader, { FLOATING_HEADER_OFFSET } from "../components/AppHeader.jsx";
import { View, ScrollView, TouchableOpacity, Text, Image, } from "react-native";
import {LinearGradient} from 'expo-linear-gradient';
import { SafeAreaView } from "react-native-safe-area-context";
import BottomNavBar, { FLOATING_NAV_OFFSET } from "../components/BottomNavBar.jsx";

import { REPORT_CATEGORIES } from "../constants/reportCategories.js";

export default function Report({ onNavigate, onSelectCategory }) {
	return (
		<SafeAreaView 
			style={{
				flex: 1,
				backgroundColor: "#FFFFFF",
			}}>
			<AppHeader
				variant="report"
				
			/>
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
						backgroundColor: "#F4F7FC",
						paddingBottom: 135,
					}}>
					<LinearGradient 
						start={{x:0, y:0}}
						end={{x:0, y:1}}
						colors={["#004D99", "#1565C0"]}
						style={{
							flexDirection: "row",
							alignItems: "center",
							borderRadius: 18,
							paddingVertical: 15,
							paddingHorizontal: 16,
							marginBottom: 8,
							marginHorizontal: 16,
						}}>
						<TouchableOpacity 
							style={{
								backgroundColor: "#FFFFFF33",
								borderRadius: 14,
								padding: 12,
								marginRight: 12,
							}} onPress={()=>alert('Pressed!')}>
							<Icon name="campaign" size={24} color="#FFFFFF" />
						</TouchableOpacity>
						<View>
							<Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "bold", marginBottom: 5 }}>{"Report a Concern"}</Text>
							<Text 
								style={{
									color: "#FFFFFF",
									fontSize: 12,
									width: 162,
								}}>
								{"Help us improve Pulilan. Your report matters."}
							</Text>
						</View>
						<View 
							style={{
								flex: 1,
								alignSelf: "stretch",
							}}>
						</View>
						<TouchableOpacity 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#FFFFFF36",
								borderRadius: 33554400,
								paddingVertical: 2,
								paddingHorizontal: 12,
							}} onPress={()=>alert('Pressed!')}>
							
							<Text style={{ color: "#FFFFFF", fontSize: 11 }}>{"~2 min"}</Text>
						</TouchableOpacity>
					</LinearGradient>
					<View 
						style={{
							flexDirection: "row",
							alignItems: "center",
							marginBottom: 16,
							marginHorizontal: 16,
						}}>
						<TouchableOpacity 
							style={{
								borderRadius: 33554400,
								paddingVertical: 6,
								paddingHorizontal: 12,
								marginRight: 12,
							}} onPress={()=>alert('Pressed!')}>
							<LinearGradient 
								start={{x:0, y:0}}
								end={{x:0, y:1}}
								colors={["#004D99", "#1565C0"]}
								style={{
									borderRadius: 33554400,
									paddingVertical: 6,
									paddingHorizontal: 12,
									marginRight: 12,
								}}>
								<Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "bold" }}>
									{"1"}
								</Text>
							</LinearGradient>
						</TouchableOpacity>
						<Text 
							style={{
								marginRight: 6,
								flex: 1,
							}}>
							{"Category"}
						</Text>
						<View 
							style={{
								height: 2,
								flex: 1,
								backgroundColor: "#E0E0E0",
								borderRadius: 33554400,
								marginRight: 7,
							}}>
						</View>
						<TouchableOpacity 
							style={{
								backgroundColor: "#E0E0E0",
								borderRadius: 33554400,
								paddingVertical: 6,
								paddingHorizontal: 13,
								marginRight: 12,
							}} onPress={()=>alert('Pressed!')}>
							<Text 
								style={{
									}}>
								{"2"}
							</Text>
						</TouchableOpacity>
						<Text 
							style={{
								marginRight: 8,
							}}>
							{"Details"}
						</Text>
						<View 
							style={{
								height: 2,
								flex: 1,
								backgroundColor: "#E0E0E0",
								borderRadius: 33554400,
								marginRight: 8,
							}}>
						</View>
						<TouchableOpacity 
							style={{
								backgroundColor: "#E0E0E0",
								borderRadius: 33554400,
								paddingVertical: 6,
								paddingHorizontal: 12,
								marginRight: 12,
							}} onPress={()=>alert('Pressed!')}>
							<Text 
								style={{
									}}>
								{"3"}
							</Text>
						</TouchableOpacity>
						<Text 
							style={{
								}}>
							{"Review"}
						</Text>
					</View>
					<Text 
						style={{
							marginBottom: 3,
							marginLeft: 16,
						}}>
						{"What type of concern?"}
					</Text>
					<Text 
						style={{
							marginBottom: 16,
							marginLeft: 16,
						}}>
						{"Select the category that best describes your report."}
					</Text>
					{REPORT_CATEGORIES.reduce((rows, category, index) => {
						if (index % 2 === 0) rows.push([category]);
						else rows[rows.length - 1].push(category);
						return rows;
					}, []).map((row, rowIndex) => (
						<View
							key={rowIndex}
							style={{
								flexDirection: "row",
								alignItems: "center",
								marginBottom: rowIndex === 3 ? 13 : 12,
								marginHorizontal: 16,
							}}>
							{row.map((category, colIndex) => (
								<TouchableOpacity
									key={category.id}
									activeOpacity={0.85}
									onPress={() => onSelectCategory(category)}
									style={{
										flex: 1,
										backgroundColor: "#FFFFFF",
										borderColor: "#00000000",
										borderRadius: 18,
										borderWidth: 2,
										paddingVertical: colIndex === 0 && row.length === 2 ? 18 : 17,
										paddingLeft: category.id === "emergency" ? 18 : undefined,
										marginRight: colIndex === 0 && row.length === 2 ? 12 : 0,
										shadowColor: "#004D9912",
										shadowOpacity: 0.1,
										shadowOffset: { width: 0, height: 4 },
										shadowRadius: 16,
										elevation: 16,
									}}>
									<View
										style={{
											alignSelf: "flex-start",
											backgroundColor: category.iconBg,
											borderRadius: 14,
											padding: 10,
											marginBottom: 7,
											marginLeft: 18,
										}}>
										<Icon name={category.icon} size={24} color={category.iconColor} />
									</View>
									<Text
										style={{
											color: category.labelColor,
											fontSize: category.id === "construction" ? 12 : 13,
											marginLeft: 18,
										}}>
										{category.label}
									</Text>
								</TouchableOpacity>
							))}
						</View>
					))}
				</View>
			</ScrollView>
			<BottomNavBar activeTab="report" onTabPress={onNavigate} />
		</SafeAreaView>
	);
}