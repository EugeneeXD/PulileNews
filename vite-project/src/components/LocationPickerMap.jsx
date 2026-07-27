import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
	PULILAN_VIEW_BOUNDS,
	PULILAN_CENTER,
	getPulilanBoundary,
	isWithinPulilan,
} from "../utils/pulilanBoundary.js";

/**
 * Leaflet map na naka-restrict sa bayan ng Pulilan, Bulacan.
 * Iginuguhit ang totoong municipal boundary at tinatanggihan ang
 * anumang pin sa labas nito.
 */

// Custom pin para hindi kailangan ng Leaflet image assets (ayaw ng bundlers doon).
const PIN_ICON = L.divIcon({
	className: "",
	html: `
		<div style="position: relative; width: 30px; height: 40px;">
			<div style="
				position: absolute; left: 3px; top: 2px;
				width: 24px; height: 24px;
				background: #E53935;
				border: 3px solid #FFFFFF;
				border-radius: 50% 50% 50% 0;
				transform: rotate(-45deg);
				box-shadow: 0 2px 6px rgba(0,0,0,0.4);
			"></div>
			<div style="
				position: absolute; left: 12px; top: 11px;
				width: 6px; height: 6px;
				background: #FFFFFF;
				border-radius: 50%;
			"></div>
		</div>`,
	iconSize: [30, 40],
	iconAnchor: [15, 33],
});

// Asul na tuldok para sa kasalukuyang lokasyon (start ng ruta).
const START_ICON = L.divIcon({
	className: "",
	html: `
		<div style="
			width: 16px; height: 16px;
			background: #1565C0;
			border: 3px solid #FFFFFF;
			border-radius: 50%;
			box-shadow: 0 0 0 4px rgba(21,101,192,0.25), 0 2px 6px rgba(0,0,0,0.35);
		"></div>`,
	iconSize: [16, 16],
	iconAnchor: [8, 8],
});

export default function LocationPickerMap({
	latitude,
	longitude,
	onSelect,
	onOutOfBounds,
	height = 240,
	selectable = true,
	route = null, // GeoJSON coordinates [[lng, lat], ...] ng ruta
	routeStart = null, // { latitude, longitude } ng pinanggalingan
}) {
	const containerRef = useRef(null);
	const mapRef = useRef(null);
	const markerRef = useRef(null);
	const routeLayerRef = useRef(null);
	const startMarkerRef = useRef(null);
	const onSelectRef = useRef(onSelect);
	const onOutOfBoundsRef = useRef(onOutOfBounds);
	const selectableRef = useRef(selectable);
	onSelectRef.current = onSelect;
	onOutOfBoundsRef.current = onOutOfBounds;
	selectableRef.current = selectable;

	// Isang beses lang i-setup ang mapa.
	useEffect(() => {
		if (!containerRef.current || mapRef.current) return;

		const map = L.map(containerRef.current, {
			center: PULILAN_CENTER,
			zoom: 14,
			minZoom: 13,
			maxZoom: 18,
			maxBounds: PULILAN_VIEW_BOUNDS,
			maxBoundsViscosity: 1.0, // bawal i-drag ang view palabas
			zoomControl: true,
			attributionControl: false,
		});

		L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
			maxZoom: 19,
		}).addTo(map);

		// Iguhit ang totoong boundary ng Pulilan para kita ang hangganan.
		let cancelled = false;
		getPulilanBoundary().then((geojson) => {
			if (cancelled || !geojson || !mapRef.current) return;
			const layer = L.geoJSON(geojson, {
				style: {
					color: "#1565C0",
					weight: 2.5,
					dashArray: "6 4",
					fillColor: "#1565C0",
					fillOpacity: 0.06,
				},
				interactive: false,
			}).addTo(mapRef.current);
			try {
				mapRef.current.fitBounds(layer.getBounds(), { padding: [10, 10] });
			} catch {
				// hayaan sa default center kapag may problema sa bounds
			}
		});

		map.on("click", async (event) => {
			if (!selectableRef.current) return;
			const { lat, lng } = event.latlng;
			const inside = await isWithinPulilan(lat, lng);
			if (!inside) {
				onOutOfBoundsRef.current?.();
				return;
			}
			onSelectRef.current?.(lat, lng);
		});

		mapRef.current = map;

		// Siguraduhin na tama ang sukat pag na-render na ang container.
		setTimeout(() => map.invalidateSize(), 50);

		return () => {
			cancelled = true;
			map.remove();
			mapRef.current = null;
			markerRef.current = null;
			routeLayerRef.current = null;
			startMarkerRef.current = null;
		};
	}, []);

	// Iguhit ang ruta (built-in directions) kapag meron.
	useEffect(() => {
		const map = mapRef.current;
		if (!map) return;

		if (routeLayerRef.current) {
			routeLayerRef.current.remove();
			routeLayerRef.current = null;
		}
		if (startMarkerRef.current) {
			startMarkerRef.current.remove();
			startMarkerRef.current = null;
		}

		if (!route?.length) {
			// Ibalik ang normal na restriction kapag tinanggal ang ruta.
			map.setMaxBounds(PULILAN_VIEW_BOUNDS);
			map.setMinZoom(13);
			if (latitude != null && longitude != null) map.panTo([latitude, longitude]);
			return;
		}

		const latlngs = route.map(([lng, lat]) => [lat, lng]);
		const line = L.polyline(latlngs, {
			color: "#1565C0",
			weight: 5,
			opacity: 0.85,
			lineJoin: "round",
		}).addTo(map);
		routeLayerRef.current = line;

		if (routeStart) {
			startMarkerRef.current = L.marker([routeStart.latitude, routeStart.longitude], {
				icon: START_ICON,
				interactive: false,
			}).addTo(map);
		}

		// Payagang lumuwag ang view para makita ang buong ruta,
		// kahit nagsisimula ito sa labas ng Pulilan.
		const routeBounds = line.getBounds().pad(0.2);
		map.setMaxBounds(L.latLngBounds(PULILAN_VIEW_BOUNDS).extend(routeBounds));
		map.setMinZoom(9);
		map.fitBounds(line.getBounds(), { padding: [24, 24] });
	}, [route, routeStart, latitude, longitude]);

	// I-sync ang marker sa napiling lokasyon.
	useEffect(() => {
		const map = mapRef.current;
		if (!map) return;

		if (latitude == null || longitude == null) {
			if (markerRef.current) {
				markerRef.current.remove();
				markerRef.current = null;
			}
			return;
		}

		if (markerRef.current) {
			markerRef.current.setLatLng([latitude, longitude]);
		} else {
			const marker = L.marker([latitude, longitude], { icon: PIN_ICON, draggable: selectableRef.current });
			marker.on("dragend", async () => {
				const pos = marker.getLatLng();
				const inside = await isWithinPulilan(pos.lat, pos.lng);
				if (!inside) {
					// Ibalik sa dating puwesto kapag lumagpas sa Pulilan ang drag.
					marker.setLatLng([latitude, longitude]);
					onOutOfBoundsRef.current?.();
					return;
				}
				onSelectRef.current?.(pos.lat, pos.lng);
			});
			marker.addTo(map);
			markerRef.current = marker;
		}
		map.panTo([latitude, longitude]);
	}, [latitude, longitude]);

	return (
		<div
			ref={containerRef}
			style={{
				width: "100%",
				height,
				borderRadius: 12,
				overflow: "hidden",
				border: "1px solid #E0E0E0",
				zIndex: 0,
			}}
		/>
	);
}
