import React, { useCallback, useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import ConcernCard, { isConcernOwner } from "./ConcernCard.jsx";
import ConcernDetailModal from "./ConcernDetailModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { isSupabaseConfigured } from "../supabase/config.js";
import { listUserConcerns, subscribeToConcerns } from "../supabase/concerns.js";
import { View, TouchableOpacity, Text, ActivityIndicator } from "react-native";

export default function ProfileMyReports({ onNavigate }) {
	const { user } = useAuth();
	const [concerns, setConcerns] = useState([]);
	const [loading, setLoading] = useState(true);
	const [selected, setSelected] = useState(null);

	const load = useCallback(async () => {
		if (!isSupabaseConfigured || !user?.uid) {
			setConcerns([]);
			setLoading(false);
			return;
		}
		setLoading(true);
		try {
			const data = await listUserConcerns(user.uid, { limit: 10 });
			setConcerns(data);
		} catch {
			setConcerns([]);
		} finally {
			setLoading(false);
		}
	}, [user?.uid]);

	useEffect(() => {
		load();
	}, [load]);

	useEffect(() => {
		if (!isSupabaseConfigured || !user?.uid) return undefined;

		return subscribeToConcerns({
			onInsert: (row) => {
				if (!row?.id || row.user_id !== user.uid) return;
				setConcerns((prev) => {
					if (prev.some((c) => c.id === row.id)) return prev;
					return [row, ...prev].slice(0, 10);
				});
			},
			onUpdate: (row) => {
				if (!row?.id || row.user_id !== user.uid) return;
				setConcerns((prev) => prev.map((c) => (c.id === row.id ? { ...c, ...row } : c)));
				setSelected((prev) => (prev?.id === row.id ? { ...prev, ...row } : prev));
			},
			onDelete: (row) => {
				if (!row?.id) return;
				setConcerns((prev) => prev.filter((c) => c.id !== row.id));
				setSelected((prev) => (prev?.id === row.id ? null : prev));
			},
		});
	}, [user?.uid]);

	const handleEdited = (updated) =>
		setConcerns((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
	const handleDeleted = (id) => {
		setConcerns((prev) => prev.filter((c) => c.id !== id));
		setSelected((prev) => (prev?.id === id ? null : prev));
	};

	if (loading) {
		return (
			<View style={{ paddingVertical: 24 }}>
				<ActivityIndicator color="#004D99" />
			</View>
		);
	}

	if (concerns.length === 0) {
		return (
			<View style={{ alignItems: "center", paddingVertical: 20, paddingHorizontal: 17 }}>
				<Text style={{ color: "#546E7A", fontSize: 13, textAlign: "center", marginBottom: 12 }}>
					Wala pang na-submit na report.
				</Text>
				<TouchableOpacity onPress={() => onNavigate?.("report")}>
					<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "600" }}>Mag-report ng concern</Text>
				</TouchableOpacity>
			</View>
		);
	}

	return (
		<View style={{ paddingBottom: 8 }}>
			{concerns.map((concern) => (
				<ConcernCard
					key={concern.id}
					embedded
					concern={concern}
					isOwner={isConcernOwner(concern, user?.uid)}
					onEdited={handleEdited}
					onDeleted={handleDeleted}
					onOpen={setSelected}
				/>
			))}
			<TouchableOpacity
				onPress={() => onNavigate?.("concerns")}
				style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 8 }}>
				<Text style={{ color: "#004D99", fontSize: 13, fontWeight: "600" }}>Tingnan sa Concerns tab</Text>
				<Icon name="arrow_forward" size={16} color="#004D99" style={{ marginLeft: 4 }} />
			</TouchableOpacity>

			<ConcernDetailModal
				visible={Boolean(selected)}
				concern={selected}
				isOwner
				onClose={() => setSelected(null)}
			/>
		</View>
	);
}
