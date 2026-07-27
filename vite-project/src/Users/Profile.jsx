import React from "react";
import Icon from "../components/Icon.jsx";
import AppHeader, { FLOATING_HEADER_OFFSET } from "../components/AppHeader.jsx";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import ProfileMyReports from "../components/ProfileMyReports.jsx";
import BottomNavBar, { FLOATING_NAV_OFFSET } from "../components/BottomNavBar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { View, ScrollView, TouchableOpacity, Text, Image, ImageBackground, } from "react-native";
import {LinearGradient} from 'expo-linear-gradient';
import { SafeAreaView } from "react-native-safe-area-context";

export default function Profile({ onNavigate }) {
	const { displayName, photoURL } = useAuth();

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
					paddingRight: 15,
				}}
				contentContainerStyle={{
					paddingTop: FLOATING_HEADER_OFFSET,
					paddingBottom: FLOATING_NAV_OFFSET,
				}}>
				<View 
					style={{
						backgroundColor: "#F4F7FC",
						paddingBottom: 40,
					}}>
					<View 
						style={{
							paddingBottom: 40,
							marginBottom: 16,
							marginHorizontal: 8,
						}}>
						<View 
							style={{
								alignItems: "flex-end",
								backgroundColor: "#00000000",
								paddingTop: 16,
								paddingRight: 16,
							}}>
							<TouchableOpacity 
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#FFFFFF2E",
									borderRadius: 22369600,
									paddingVertical: 3,
									paddingHorizontal: 12,
									marginBottom: 60,
								}} onPress={()=>alert('Pressed!')}>
								<Text style={{ color: "#FFFFFF", fontSize: 24, marginRight: 10 }}>Share</Text>
							</TouchableOpacity>
						</View>
						<View
							style={{
								position: "absolute",
								bottom: 0,
								left: 12,
								backgroundColor: "#E3F2FD",
								borderColor: "#FFFFFF",
								borderRadius: 22369600,
								borderWidth: 4,
								padding: 4,
							}}>
							<ProfileAvatar uri={photoURL} name={displayName} size={96} />
						</View>
						<View 
							style={{
								position: "absolute",
								bottom: 4,
								right: 0,
								left: 0,
								alignItems: "center",
							}}>
							<TouchableOpacity 
								style={{
									flexDirection: "row",
									alignItems: "center",
									backgroundColor: "#FFFFFF",
									borderColor: "#E0E0E0",
									borderRadius: 14,
									borderWidth: 1,
									paddingVertical: 8,
									paddingHorizontal: 17,
									shadowColor: "#00000000",
									shadowOpacity: 1,
									shadowOffset: {
									    width: 0,
									    height: 0
									},
								}} onPress={()=>alert('Pressed!')}>
								<Icon name="edit" size={18} color="#546E7A" style={{ marginRight: 8 }} />
								<Text style={{ color: "#546E7A", fontSize: 13 }}>Edit</Text>
							</TouchableOpacity>
						</View>
						<TouchableOpacity 
							style={{
								position: "absolute",
								bottom: 4,
								right: 65,
								borderRadius: 14,
								paddingVertical: 8,
								paddingHorizontal: 16,
							}} onPress={()=>alert('Pressed!')}>
							<LinearGradient 
								start={{x:0, y:0}}
								end={{x:0, y:1}}
								colors={["#1565C0", "#004D99"]}
								style={{
									borderRadius: 14,
									paddingVertical: 8,
									paddingHorizontal: 16,
								}}>
								<View 
									style={{
										alignSelf: "flex-start",
										flexDirection: "row",
										alignItems: "center",
									}}>
									<Icon name="person_add" size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
									<Text style={{ color: "#FFFFFF", fontSize: 13 }}>Follow</Text>
								</View>
							</LinearGradient>
						</TouchableOpacity>
						<TouchableOpacity 
							style={{
								position: "absolute",
								bottom: 4,
								right: 12,
								backgroundColor: "#FFFFFF",
								borderColor: "#E0E0E0",
								borderRadius: 14,
								borderWidth: 1,
								paddingVertical: 8,
								paddingHorizontal: 13,
								shadowColor: "#00000000",
								shadowOpacity: 1,
								shadowOffset: {
								    width: 0,
								    height: 0
								},
							}} onPress={()=>alert('Pressed!')}>
							<Icon name="chat_bubble" size={18} color="#546E7A" />
						</TouchableOpacity>
					</View>
					<View 
						style={{
							alignSelf: "flex-start",
							flexDirection: "row",
							alignItems: "center",
							marginBottom: 2,
							marginLeft: 20,
						}}>
						<Text style={{ color: "#004D99", fontSize: 20, fontWeight: "bold",
								marginRight: 11 }}>{displayName}</Text>
						<View 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#E3F2FD",
								borderColor: "#004D992E",
								borderRadius: 22369600,
								borderWidth: 1,
								paddingHorizontal: 8,
							}}>
							<Icon name="verified" size={14} color="#004D99" style={{ marginRight: 4 }} />
							<Text style={{ color: "#004D99", fontSize: 11 }}>Verified</Text>
						</View>
					</View>
					<Text 
						style={{
							marginBottom: 10,
							marginLeft: 20,
						}}>
						{"@eugene.eugenio · Pulilan, Bulacan"}
					</Text>
					<Text 
						style={{
							marginBottom: 9,
							marginLeft: 20,
							marginRight: 45,
						}}>
						{"Community advocate and active reporter helping improve Pulilan one report at a time. 🌿 Passionate about clean streets and safe neighborhoods."}
					</Text>
					<View 
						style={{
							alignSelf: "flex-start",
							flexDirection: "row",
							alignItems: "center",
							marginBottom: 1,
							marginLeft: 29,
						}}>
						<Text 
							style={{
								fontWeight: "bold",
								marginRight: 44,
							}}>
							{"47"}
						</Text>
						<Text 
							style={{
								fontWeight: "bold",
								marginRight: 41,
							}}>
							{"1.2k"}
						</Text>
						<Text 
							style={{
								fontWeight: "bold",
								marginRight: 55,
							}}>
							{"234"}
						</Text>
						<Text 
							style={{
								fontWeight: "bold",
							}}>
							{"89%"}
						</Text>
					</View>
					<View 
						style={{
							alignSelf: "flex-start",
							flexDirection: "row",
							alignItems: "center",
							marginBottom: 15,
							marginLeft: 20,
						}}>
						<Text 
							style={{
								marginRight: 26,
							}}>
							{"Reports"}
						</Text>
						<Text 
							style={{
								marginRight: 28,
							}}>
							{"Followers"}
						</Text>
						<Text 
							style={{
								marginRight: 27,
							}}>
							{"Following"}
						</Text>
						<Text 
							style={{
								}}>
							{"Resolution Rate"}
						</Text>
					</View>
					<View 
						style={{
							alignSelf: "flex-start",
							flexDirection: "row",
							alignItems: "center",
							marginBottom: 9,
							marginLeft: 20,
						}}>
						<TouchableOpacity 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#004D990F",
								borderColor: "#004D9933",
								borderRadius: 22369600,
								borderWidth: 1,
								paddingVertical: 4,
								paddingHorizontal: 13,
								marginRight: 8,
								shadowColor: "#00000000",
								shadowOpacity: 1,
								shadowOffset: {
								    width: 0,
								    height: 0
								},
							}} onPress={()=>alert('Pressed!')}>
							<Icon name="verified" size={14} color="#004D99" style={{ marginRight: 6 }} />
							<Text style={{ color: "#004D99", fontSize: 11 }}>Verified Reporter</Text>
						</TouchableOpacity>
						<TouchableOpacity 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#F57F170F",
								borderColor: "#F57F1733",
								borderRadius: 22369600,
								borderWidth: 1,
								paddingVertical: 4,
								paddingHorizontal: 13,
								shadowColor: "#00000000",
								shadowOpacity: 1,
								shadowOffset: {
								    width: 0,
								    height: 0
								},
							}} onPress={()=>alert('Pressed!')}>
							<Icon name="star" size={14} color="#F57F17" style={{ marginRight: 6 }} />
							<Text style={{ color: "#F57F17", fontSize: 11 }}>Top Contributor</Text>
						</TouchableOpacity>
					</View>
					<View 
						style={{
							alignSelf: "flex-start",
							flexDirection: "row",
							alignItems: "center",
							marginBottom: 20,
							marginLeft: 20,
						}}>
						<TouchableOpacity 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#2E7D320F",
								borderColor: "#2E7D3233",
								borderRadius: 22369600,
								borderWidth: 1,
								paddingVertical: 4,
								paddingHorizontal: 13,
								marginRight: 8,
								shadowColor: "#00000000",
								shadowOpacity: 1,
								shadowOffset: {
								    width: 0,
								    height: 0
								},
							}} onPress={()=>alert('Pressed!')}>
							<Icon name="eco" size={14} color="#2E7D32" style={{ marginRight: 6 }} />
							<Text style={{ color: "#2E7D32", fontSize: 11 }}>Eco Advocate</Text>
						</TouchableOpacity>
						<TouchableOpacity 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#7B1FA20F",
								borderColor: "#7B1FA233",
								borderRadius: 22369600,
								borderWidth: 1,
								paddingVertical: 4,
								paddingHorizontal: 13,
								shadowColor: "#00000000",
								shadowOpacity: 1,
								shadowOffset: {
								    width: 0,
								    height: 0
								},
							}} onPress={()=>alert('Pressed!')}>
							<Icon name="campaign" size={14} color="#7B1FA2" style={{ marginRight: 6 }} />
							<Text style={{ color: "#7B1FA2", fontSize: 11 }}>Community Voice</Text>
						</TouchableOpacity>
					</View>
					<View 
						style={{
							backgroundColor: "#FFFFFF",
							borderColor: "#E0E0E0",
							borderRadius: 18,
							borderWidth: 1,
							paddingVertical: 15,
							paddingRight: 17,
							marginBottom: 16,
							marginHorizontal: 20,
							shadowColor: "#00000000",
							shadowOpacity: 1,
							shadowOffset: {
							    width: 0,
							    height: 0
							},
						}}>
						<View 
							style={{
								alignSelf: "flex-start",
								flexDirection: "row",
								alignItems: "center",
								marginBottom: 14,
								marginLeft: 17,
							}}>
							<Icon name="insights" size={20} color="#004D99" style={{ marginRight: 8 }} />
							<Text style={{ color: "#004D99", fontSize: 14 }}>Activity Overview</Text>
						</View>
						<LinearGradient 
							start={{x:0, y:0}}
							end={{x:0, y:1}}
							colors={["#BBDEFB", "#E3F2FD"]}
							style={{
								borderRadius: 12,
								paddingVertical: 11,
								paddingLeft: 12,
								marginBottom: 11,
								marginLeft: 17,
							}}>
							<Icon name="task_alt" size={18} color="#004D99" style={{ marginBottom: 6 }} />
							<Text style={{ color: "#004D99", fontSize: 16, fontWeight: "bold", marginBottom: 4 }}>42</Text>
							<Text style={{ color: "#546E7A", fontSize: 12 }}>Resolved Reports
							</Text>
						</LinearGradient>
						<LinearGradient 
							start={{x:0, y:0}}
							end={{x:0, y:1}}
							colors={["#FFF176", "#FFF9C4"]}
							style={{
								borderRadius: 12,
								paddingVertical: 11,
								paddingLeft: 12,
								marginBottom: 12,
								marginLeft: 17,
							}}>
							<Icon name="pending" size={18} color="#F57F17" style={{ marginBottom: 6 }} />
							<Text style={{ color: "#004D99", fontSize: 16, fontWeight: "bold", marginBottom: 4 }}>3</Text>
							<Text style={{ color: "#546E7A", fontSize: 12 }}>Pending Reports
							</Text>
						</LinearGradient>
						<LinearGradient 
							start={{x:0, y:0}}
							end={{x:0, y:1}}
							colors={["#BBDEFB", "#E3F2FD"]}
							style={{
								borderRadius: 12,
								paddingVertical: 11,
								paddingLeft: 12,
								marginBottom: 11,
								marginLeft: 17,
							}}>
							<Icon name="thumb_up" size={18} color="#2E7D32" style={{ marginBottom: 6 }} />
							<Text style={{ color: "#004D99", fontSize: 16, fontWeight: "bold", marginBottom: 4 }}>312</Text>
							<Text style={{ color: "#546E7A", fontSize: 12 }}>Total Upvotes
							</Text>
						</LinearGradient>
						<LinearGradient 
							start={{x:0, y:0}}
							end={{x:0, y:1}}
							colors={["#E1BEE7", "#F3E5F5"]}
							style={{
								borderRadius: 12,
								paddingVertical: 11,
								paddingLeft: 12,
								marginLeft: 17,
							}}>
							<Icon name="military_tech" size={18} color="#7B1FA2" style={{ marginBottom: 6 }} />
							<Text style={{ color: "#004D99", fontSize: 16, fontWeight: "bold", marginBottom: 4 }}>4</Text>
							<Text style={{ color: "#546E7A", fontSize: 12 }}>Badges Earned
							</Text>
						</LinearGradient>
					</View>
					<View 
						style={{
							backgroundColor: "#FFFFFF",
							borderColor: "#E0E0E0",
							borderRadius: 18,
							borderWidth: 1,
							paddingVertical: 13,
							marginBottom: 16,
							marginHorizontal: 20,
							shadowColor: "#00000000",
							shadowOpacity: 1,
							shadowOffset: {
							    width: 0,
							    height: 0
							},
						}}>
						<View 
							style={{
								flexDirection: "row",
								alignItems: "center",
								marginBottom: 12,
								marginLeft: 20,
								marginRight: 38,
							}}>
							<Icon name="article" size={18} color="#004D99" style={{ marginRight: 6 }} />
							<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "600" }}>My Reports</Text>
							<View style={{ flex: 1 }} />
							<Icon name="timeline" size={18} color="#90A4AE" style={{ marginRight: 6 }} />
							<Text style={{ color: "#90A4AE", fontSize: 13 }}>Activity</Text>
							<View style={{ flex: 1 }} />
							<Icon name="person" size={18} color="#90A4AE" style={{ marginRight: 6 }} />
							<Text style={{ color: "#90A4AE", fontSize: 13 }}>About</Text>
						</View>
						<LinearGradient 
							start={{x:0, y:0}}
							end={{x:0, y:1}}
							colors={["#1565C0", "#004D99"]}
							style={{
								width: 139,
								height: 2,
								borderRadius: 22369600,
								marginBottom: 17,
								marginLeft: 1,
							}}>
						</LinearGradient>
						<ProfileMyReports onNavigate={onNavigate} />
					</View>
					<View 
						style={{
							backgroundColor: "#FFFFFF",
							borderColor: "#E0E0E0",
							borderRadius: 18,
							borderWidth: 1,
							paddingVertical: 15,
							paddingHorizontal: 17,
							marginBottom: 16,
							marginHorizontal: 20,
							shadowColor: "#00000000",
							shadowOpacity: 1,
							shadowOffset: {
							    width: 0,
							    height: 0
							},
						}}>
						<View 
							style={{
								flexDirection: "row",
								alignItems: "center",
								marginBottom: 14,
							}}>
							
							<Text style={{ color: "#004D99", fontSize: 14 }}>Badges & Achievements</Text>
							<View 
								style={{
									flex: 1,
								}}>
							</View>
							<Text 
								style={{
									}}>
								{"View All"}
							</Text>
						</View>
						<View 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#E3F2FD",
								borderColor: "#004D992E",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 13,
								marginBottom: 12,
							}}>
							<TouchableOpacity 
								style={{
									backgroundColor: "#004D99",
									borderRadius: 22369600,
									padding: 8,
									marginHorizontal: 12,
								}} onPress={()=>alert('Pressed!')}>
								
							</TouchableOpacity>
							<View >
								<Text style={{ color: "#004D99", fontSize: 13 }}>Verified Reporter</Text>
								<Text 
									style={{
										marginRight: 12,
									}}>
									{"Identity confirmed"}
								</Text>
							</View>
						</View>
						<View 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#FFF9C4",
								borderColor: "#F57F1740",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 13,
								marginBottom: 13,
							}}>
							<TouchableOpacity 
								style={{
									backgroundColor: "#F57F17",
									borderRadius: 22369600,
									padding: 8,
									marginHorizontal: 12,
								}} onPress={()=>alert('Pressed!')}>
								
							</TouchableOpacity>
							<View 
								style={{
									alignItems: "center",
								}}>
								<View 
									style={{
										alignItems: "center",
									}}>
									<Text style={{ color: "#004D99", fontSize: 13 }}>Top Contributor</Text>
									<Text 
										style={{
											}}>
										{"Top 5% of reporters"}
									</Text>
								</View>
							</View>
						</View>
						<View 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#E3F2FD",
								borderColor: "#2E7D3240",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 12,
								marginBottom: 12,
							}}>
							<TouchableOpacity 
								style={{
									backgroundColor: "#2E7D32",
									borderRadius: 22369600,
									padding: 8,
									marginHorizontal: 12,
								}} onPress={()=>alert('Pressed!')}>
								
							</TouchableOpacity>
							<View >
								<Text style={{ color: "#004D99", fontSize: 13, marginRight: 42 }}>Eco Advocate</Text>
								<Text 
									style={{
										}}>
									{"10+ environment reports"}
								</Text>
							</View>
						</View>
						<View 
							style={{
								flexDirection: "row",
								alignItems: "center",
								backgroundColor: "#F3E5F5",
								borderColor: "#7B1FA240",
								borderRadius: 12,
								borderWidth: 1,
								paddingVertical: 13,
							}}>
							<TouchableOpacity 
								style={{
									backgroundColor: "#7B1FA2",
									borderRadius: 22369600,
									padding: 8,
									marginHorizontal: 12,
								}} onPress={()=>alert('Pressed!')}>
								
							</TouchableOpacity>
							<View >
								<Text 
									style={{
										color: "#004D99",
										fontSize: 13,
										marginRight: 37,
									}}>
									{"Community Voice"}
								</Text>
								<Text 
									style={{
										color: "#546E7A",
										fontSize: 11,
									}}>
									{"50+ community interactions"}
								</Text>
							</View>
						</View>
					</View>
					<View 
						style={{
							alignItems: "center",
						}}>
						<Text 
							style={{
								color: "#B0BEC5",
								fontSize: 11,
							}}>
							{"PuliLeNews · Pulilan, Bulacan · Community Reporting Platform"}
						</Text>
					</View>
				</View>
			</ScrollView>
			<BottomNavBar activeTab="profile" onTabPress={onNavigate} />
		</SafeAreaView>
	);
}