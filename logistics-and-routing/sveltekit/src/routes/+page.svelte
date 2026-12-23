<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { PUBLIC_GOOGLE_MAPS_API_KEY, PUBLIC_GOOGLE_MAPS_MAP_ID } from '$app/env/public';
	import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
	import {
		INITIAL_FLEET_VEHICLES,
		formatDistanceMiles,
		formatDuration,
		haversineMeters,
		parseDurationSeconds
	} from '#lib/fleetData';
	import type {
		DispatchRouteSummary,
		FleetVehicle,
		LatLngPoint,
		LogisticsHub,
		MatrixCellResult,
		SnapMetrics,
		SnappedPointResult,
		StatusFilter,
		VehicleStatus
	} from '#lib/types';

	const DALLAS_CENTER: LatLngPoint = { lat: 32.7767, lng: -96.797 };
	const SEED_SEARCH_QUERY = 'distribution center logistics hub Dallas TX';
	const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

	// Reactive UI state
	let vehicles = $state<FleetVehicle[]>(structuredClone(INITIAL_FLEET_VEHICLES));
	let statusFilter = $state<StatusFilter>('All');
	let selectedVehicleId = $state<string>(INITIAL_FLEET_VEHICLES[0].id);

	let snapToRoadsEnabled = $state<boolean>(true);
	let snapLoading = $state<boolean>(false);
	let snapError = $state<string | null>(null);
	let snappedPoints = $state<SnappedPointResult[]>([]);
	let snapMetrics = $state<SnapMetrics | null>(null);

	let hubs = $state<LogisticsHub[]>([]);
	let depotId = $state<string>('');
	let selectedStopIds = $state<string[]>([]);
	let hubsLoading = $state<boolean>(false);
	let hubsError = $state<string | null>(null);

	let optimizeWaypoints = $state<boolean>(true);
	let dispatchLoading = $state<boolean>(false);
	let dispatchError = $state<string | null>(null);
	let dispatchRoute = $state<DispatchRouteSummary | null>(null);
	let matrixCells = $state<MatrixCellResult[]>([]);
	let matrixError = $state<string | null>(null);

	let trafficEnabled = $state<boolean>(false);
	let apiKeyMissing = $state<boolean>(false);
	let mapInitError = $state<string | null>(null);
	let mapReady = $state<boolean>(false);

	// DOM bindings
	let mapContainer: HTMLDivElement | undefined = $state();
	let autocompleteContainer: HTMLDivElement | undefined = $state();

	// Google Maps imperative handles (non-reactive)
	let map: google.maps.Map | null = null;
	let infoWindow: google.maps.InfoWindow | null = null;
	let trafficLayer: google.maps.TrafficLayer | null = null;
	let rawTracePolyline: google.maps.Polyline | null = null;
	let snappedTracePolyline: google.maps.Polyline | null = null;
	let dispatchPolyline: google.maps.Polyline | null = null;

	let vehicleMarkers = new Map<string, google.maps.marker.AdvancedMarkerElement>();
	let hubMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
	let gmpLibs: {
		LatLngBounds: typeof google.maps.LatLngBounds;
		Map: typeof google.maps.Map;
		InfoWindow: typeof google.maps.InfoWindow;
		Polyline: typeof google.maps.Polyline;
		TrafficLayer: typeof google.maps.TrafficLayer;
		AdvancedMarkerElement: typeof google.maps.marker.AdvancedMarkerElement;
		PinElement: typeof google.maps.marker.PinElement;
		Place: typeof google.maps.places.Place;
		PlaceAutocompleteElement: typeof google.maps.places.PlaceAutocompleteElement;
		Route: typeof google.maps.routes.Route;
		RouteMatrix: typeof google.maps.routes.RouteMatrix;
		encoding: typeof google.maps.geometry.encoding;
	} | null = null;

	// Derived counts and selections
	let statusCounts = $derived.by(() => {
		let enRoute = 0;
		let delayed = 0;
		let idle = 0;
		for (const v of vehicles) {
			if (v.status === 'En Route') enRoute += 1;
			else if (v.status === 'Delayed') delayed += 1;
			else if (v.status === 'Idle') idle += 1;
		}
		return {
			all: vehicles.length,
			enRoute,
			delayed,
			idle
		};
	});

	let filteredVehicles = $derived(
		statusFilter === 'All' ? vehicles : vehicles.filter((v) => v.status === statusFilter)
	);

	let selectedVehicle = $derived(
		vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0]
	);

	let depotHub = $derived(hubs.find((h) => h.id === depotId) ?? hubs[0] ?? null);

	let activeStopHubs = $derived.by(() => {
		const ordered: LogisticsHub[] = [];
		for (const id of selectedStopIds) {
			if (id === depotHub?.id) continue;
			const found = hubs.find((h) => h.id === id);
			if (found) ordered.push(found);
		}
		return ordered;
	});

	function getStatusColors(status: VehicleStatus): {
		bg: string;
		border: string;
		glyph: string;
		letter: string;
	} {
		if (status === 'En Route') {
			return { bg: '#059669', border: '#064e3b', glyph: '#ffffff', letter: 'E' };
		}
		if (status === 'Delayed') {
			return { bg: '#d97706', border: '#78350f', glyph: '#ffffff', letter: 'D' };
		}
		return { bg: '#64748b', border: '#334155', glyph: '#ffffff', letter: 'I' };
	}

	function buildVehicleInfoContent(vehicle: FleetVehicle): HTMLDivElement {
		const root = document.createElement('div');
		root.style.fontFamily = 'Inter, system-ui, sans-serif';
		root.style.minWidth = '210px';
		root.style.color = '#0f172a';

		const title = document.createElement('div');
		title.style.fontWeight = '700';
		title.style.fontSize = '14px';
		title.style.marginBottom = '4px';
		title.textContent = `${vehicle.unitName} (${vehicle.status})`;
		root.appendChild(title);

		const sub = document.createElement('div');
		sub.style.fontSize = '12px';
		sub.style.color = '#475569';
		sub.style.marginBottom = '6px';
		sub.textContent = `${vehicle.vehicleClass} • Driver: ${vehicle.driver}`;
		root.appendChild(sub);

		const lines = [
			`Corridor: ${vehicle.corridor}`,
			`Speed: ${vehicle.speedMph} mph`,
			`Next Stop: ${getVehicleNextStopName(vehicle)}`,
			`Live ETA: ${vehicle.etaMinutes !== null ? `${vehicle.etaMinutes} min` : 'Calculating...'}`
		];

		for (const line of lines) {
			const row = document.createElement('div');
			row.style.fontSize = '12px';
			row.style.lineHeight = '1.45';
			row.textContent = line;
			root.appendChild(row);
		}

		return root;
	}

	function buildHubInfoContent(hub: LogisticsHub, roleLabel: string): HTMLDivElement {
		const root = document.createElement('div');
		root.style.fontFamily = 'Inter, system-ui, sans-serif';
		root.style.maxWidth = '230px';
		root.style.color = '#0f172a';

		const badge = document.createElement('div');
		badge.style.fontSize = '11px';
		badge.style.fontWeight = '700';
		badge.style.color = '#4f46e5';
		badge.style.textTransform = 'uppercase';
		badge.style.marginBottom = '2px';
		badge.textContent = roleLabel;
		root.appendChild(badge);

		const nameEl = document.createElement('div');
		nameEl.style.fontSize = '13px';
		nameEl.style.fontWeight = '700';
		nameEl.style.marginBottom = '4px';
		nameEl.textContent = hub.name;
		root.appendChild(nameEl);

		const addrEl = document.createElement('div');
		addrEl.style.fontSize = '12px';
		addrEl.style.color = '#475569';
		addrEl.textContent = hub.address;
		root.appendChild(addrEl);

		return root;
	}

	function getVehicleNextStopName(vehicle: FleetVehicle): string {
		if (hubs.length > 0) {
			const hub = hubs[vehicle.assignedHubIndex % hubs.length];
			if (hub) return hub.name;
		}
		return vehicle.fallbackNextStopLabel;
	}

	function syncVehicleMarkerVisibility() {
		if (!map) return;
		const visibleIds = new Set(filteredVehicles.map((v) => v.id));
		for (const [id, marker] of vehicleMarkers.entries()) {
			marker.map = visibleIds.has(id) ? map : null;
		}
	}

	function renderVehicleMarkers() {
		if (!map || !gmpLibs) return;
		const { AdvancedMarkerElement, PinElement } = gmpLibs;

		for (const marker of vehicleMarkers.values()) {
			marker.map = null;
		}
		vehicleMarkers.clear();

		for (const vehicle of vehicles) {
			const palette = getStatusColors(vehicle.status);
			const isSelected = vehicle.id === selectedVehicleId;
			const pin = new PinElement({
				background: palette.bg,
				borderColor: palette.border,
				glyphColor: palette.glyph,
				glyphText: palette.letter,
				scale: isSelected ? 1.2 : 1.0
			});

			const marker = new AdvancedMarkerElement({
				map,
				position: vehicle.position,
				title: `${vehicle.unitName} • ${vehicle.status}`,
				zIndex: isSelected ? 40 : 20
			});
			marker.append(pin);

			marker.addListener('click', () => {
				void selectVehicle(vehicle.id, true);
			});

			vehicleMarkers.set(vehicle.id, marker);
		}

		syncVehicleMarkerVisibility();
	}

	function renderHubMarkers() {
		if (!map || !gmpLibs) return;
		const { AdvancedMarkerElement, PinElement } = gmpLibs;

		for (const m of hubMarkers) {
			m.map = null;
		}
		hubMarkers = [];

		if (depotHub) {
			const depotPin = new PinElement({
				background: '#0f172a',
				borderColor: '#4f46e5',
				glyphColor: '#ffffff',
				glyphText: 'D',
				scale: 1.15
			});
			const depotMarker = new AdvancedMarkerElement({
				map,
				position: depotHub.location,
				title: `Central Depot: ${depotHub.name}`,
				zIndex: 30
			});
			depotMarker.append(depotPin);
			depotMarker.addListener('click', () => {
				if (!infoWindow || !map) return;
				infoWindow.setContent(buildHubInfoContent(depotHub, 'Central Dispatch Depot'));
				infoWindow.open({ map, anchor: depotMarker, shouldFocus: false });
			});
			hubMarkers.push(depotMarker);
		}

		const orderedStops = getDisplayOrderedStops();
		orderedStops.forEach((hub, idx) => {
			const stopPin = new PinElement({
				background: '#4f46e5',
				borderColor: '#312e81',
				glyphColor: '#ffffff',
				glyphText: String(idx + 1),
				scale: 1.05
			});
			const stopMarker = new AdvancedMarkerElement({
				map,
				position: hub.location,
				title: `Stop ${idx + 1}: ${hub.name}`,
				zIndex: 25
			});
			stopMarker.append(stopPin);
			stopMarker.addListener('click', () => {
				if (!infoWindow || !map) return;
				infoWindow.setContent(buildHubInfoContent(hub, `Drop-Off Stop #${idx + 1}`));
				infoWindow.open({ map, anchor: stopMarker, shouldFocus: false });
			});
			hubMarkers.push(stopMarker);
		});
	}

	function getDisplayOrderedStops(): LogisticsHub[] {
		const stops = activeStopHubs;
		if (
			dispatchRoute?.optimizedOrder &&
			dispatchRoute.optimizedOrder.length === stops.length - 1 &&
			stops.length > 1
		) {
			// When optimizeWaypointOrder is used with intermediate stops + final destination
			const intermediates = stops.slice(0, -1);
			const finalStop = stops[stops.length - 1];
			const reordered = dispatchRoute.optimizedOrder
				.map((idx) => intermediates[idx])
				.filter((h): h is LogisticsHub => Boolean(h));
			if (reordered.length === intermediates.length) {
				return [...reordered, finalStop];
			}
		}
		return stops;
	}

	function renderGpsPolylines(vehicle: FleetVehicle) {
		if (!map || !gmpLibs) return;
		const { Polyline } = gmpLibs;

		if (rawTracePolyline) {
			rawTracePolyline.setMap(null);
			rawTracePolyline = null;
		}
		if (snappedTracePolyline) {
			snappedTracePolyline.setMap(null);
			snappedTracePolyline = null;
		}

		// Dashed raw GPS breadcrumb polyline
		rawTracePolyline = new Polyline({
			map,
			path: vehicle.rawGpsTrace,
			strokeOpacity: 0,
			strokeWeight: 3,
			zIndex: 15,
			icons: [
				{
					icon: {
						path: 'M 0,-1 0,1',
						strokeOpacity: 0.95,
						strokeColor: '#f97316',
						scale: 3
					},
					offset: '0',
					repeat: '12px'
				}
			]
		});

		// Solid road-snapped polyline
		if (snapToRoadsEnabled && snappedPoints.length > 1) {
			snappedTracePolyline = new Polyline({
				map,
				path: snappedPoints.map((pt) => pt.location),
				strokeColor: '#0284c7',
				strokeOpacity: 0.92,
				strokeWeight: 5,
				zIndex: 18
			});
		}
	}

	function renderDispatchPolyline(path: google.maps.LatLng[] | google.maps.LatLngAltitude[] | LatLngPoint[]) {
		if (!map || !gmpLibs) return;
		const { Polyline } = gmpLibs;

		if (dispatchPolyline) {
			dispatchPolyline.setMap(null);
			dispatchPolyline = null;
		}

		if (path.length < 2) return;

		dispatchPolyline = new Polyline({
			map,
			path,
			strokeColor: '#4f46e5',
			strokeOpacity: 0.85,
			strokeWeight: 5,
			zIndex: 12
		});
	}

	async function snapVehicleTrace(vehicle: FleetVehicle) {
		snapLoading = true;
		snapError = null;
		try {
			const res = await fetch('/api/roads/snap', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					points: vehicle.rawGpsTrace,
					interpolate: true
				})
			});
			const data = (await res.json()) as {
				ok: boolean;
				snappedPoints?: SnappedPointResult[];
				warningMessage?: string;
				error?: string;
			};

			if (!data.ok || !data.snappedPoints?.length) {
				snappedPoints = [];
				snapMetrics = {
					rawCount: vehicle.rawGpsTrace.length,
					snappedCount: 0,
					uniqueRoadSegments: 0,
					meanOffsetMeters: 0
				};
				snapError = data.error || 'Roads API did not return snapped points.';
				renderGpsPolylines(vehicle);
				return;
			}

			snappedPoints = data.snappedPoints;
			const uniquePlaceIds = new Set(data.snappedPoints.map((pt) => pt.placeId));
			const offsets: number[] = [];
			for (const pt of data.snappedPoints) {
				if (
					typeof pt.originalIndex === 'number' &&
					pt.originalIndex >= 0 &&
					pt.originalIndex < vehicle.rawGpsTrace.length
				) {
					offsets.push(haversineMeters(vehicle.rawGpsTrace[pt.originalIndex], pt.location));
				}
			}
			const meanOffsetMeters =
				offsets.length > 0
					? Math.round((offsets.reduce((acc, v) => acc + v, 0) / offsets.length) * 10) / 10
					: 0;

			snapMetrics = {
				rawCount: vehicle.rawGpsTrace.length,
				snappedCount: data.snappedPoints.length,
				uniqueRoadSegments: uniquePlaceIds.size,
				meanOffsetMeters,
				warningMessage: data.warningMessage
			};

			renderGpsPolylines(vehicle);
		} catch (err) {
			snapError = err instanceof Error ? err.message : 'Unable to snap GPS trace.';
		} finally {
			snapLoading = false;
		}
	}

	async function discoverDallasHubs() {
		hubsLoading = true;
		hubsError = null;
		try {
			const res = await fetch('/api/places/search', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					textQuery: SEED_SEARCH_QUERY,
					maxResultCount: 6
				})
			});
			const data = (await res.json()) as {
				ok: boolean;
				fallbackToClientSdk?: boolean;
				places?: Array<{
					id: string;
					name: string;
					address: string;
					location: LatLngPoint;
				}>;
				error?: string;
			};

			let discovered: LogisticsHub[] = [];

			if (data.ok && data.places?.length) {
				discovered = data.places.map((p) => ({
					id: p.id,
					name: p.name,
					address: p.address,
					location: p.location,
					source: 'places-search' as const
				}));
			} else if (data.fallbackToClientSdk && gmpLibs) {
				const { Place } = gmpLibs;
				const { places } = await Place.searchByText({
					textQuery: SEED_SEARCH_QUERY,
					fields: ['id', 'displayName', 'formattedAddress', 'location'],
					locationBias: { center: DALLAS_CENTER, radius: 30000 },
					maxResultCount: 6,
					language: 'en-US',
					region: 'us'
				});
				discovered = places
					.filter((p) => p.id && p.location)
					.map((p) => ({
						id: p.id,
						name: p.displayName || 'Dallas Logistics Hub',
						address: p.formattedAddress || 'Dallas, TX',
						location: {
							lat: p.location!.lat(),
							lng: p.location!.lng()
						},
						source: 'places-search' as const
					}));
			} else if (data.error) {
				hubsError = data.error;
			}

			if (discovered.length > 0) {
				hubs = discovered;
				depotId = discovered[0].id;
				selectedStopIds = discovered.slice(1, 5).map((h) => h.id);
				renderHubMarkers();
				await Promise.all([computeDispatchCorridor(), computeHubMatrix()]);
			}
		} catch (err) {
			hubsError = err instanceof Error ? err.message : 'Failed to discover Dallas hubs.';
		} finally {
			hubsLoading = false;
		}
	}

	async function computeDispatchCorridor() {
		if (!depotHub || activeStopHubs.length === 0) {
			dispatchRoute = null;
			return;
		}

		dispatchLoading = true;
		dispatchError = null;
		const stops = activeStopHubs;
		const destinationHub = stops[stops.length - 1];
		const intermediateHubs = stops.slice(0, -1);

		try {
			const res = await fetch('/api/routes/compute', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					origin: depotHub.location,
					destination: destinationHub.location,
					intermediates: intermediateHubs.map((h) => h.location),
					optimizeWaypointOrder: optimizeWaypoints && intermediateHubs.length > 1
				})
			});
			const data = (await res.json()) as {
				ok: boolean;
				fallbackToClientSdk?: boolean;
				error?: string;
				route?: {
					duration: string;
					distanceMeters: number;
					encodedPolyline: string;
					legs: Array<{ duration: string; distanceMeters: number }>;
					optimizedIntermediateWaypointIndex: number[] | null;
				};
			};

			if (data.ok && data.route) {
				const optOrder = data.route.optimizedIntermediateWaypointIndex;
				const orderedIntermediates =
					optOrder && optOrder.length === intermediateHubs.length
						? optOrder.map((i) => intermediateHubs[i]).filter(Boolean)
						: intermediateHubs;
				const seq = [depotHub, ...orderedIntermediates, destinationHub];

				dispatchRoute = {
					totalDurationSeconds: parseDurationSeconds(data.route.duration),
					totalDistanceMeters: data.route.distanceMeters,
					encodedPolyline: data.route.encodedPolyline,
					optimizedOrder: optOrder,
					legs: data.route.legs.map((leg, i) => ({
						legIndex: i,
						fromName: seq[i]?.name ?? `Stop ${i}`,
						toName: seq[i + 1]?.name ?? `Stop ${i + 1}`,
						durationSeconds: parseDurationSeconds(leg.duration),
						distanceMeters: leg.distanceMeters
					}))
				};

				if (gmpLibs && data.route.encodedPolyline) {
					const decodedPath = gmpLibs.encoding.decodePath(data.route.encodedPolyline);
					renderDispatchPolyline(decodedPath);
				}
				renderHubMarkers();
				return;
			}

			// Fallback to Maps JS SDK Route.computeRoutes (supports HTTP-referrer-restricted browser keys & Demo Key)
			if (data.fallbackToClientSdk && gmpLibs) {
				const { Route } = gmpLibs;
				const { routes } = await Route.computeRoutes({
					origin: depotHub.location,
					destination: destinationHub.location,
					intermediates: intermediateHubs.map((h) => ({ location: h.location })),
					travelMode: 'DRIVING',
					optimizeWaypointOrder: optimizeWaypoints && intermediateHubs.length > 1,
					fields: [
						'path',
						'distanceMeters',
						'durationMillis',
						'legs',
						'optimizedIntermediateWaypointIndices'
					]
				});

				if (routes && routes.length > 0) {
					const r = routes[0];
					const optOrder = r.optimizedIntermediateWaypointIndices ?? null;
					const orderedIntermediates =
						optOrder && optOrder.length === intermediateHubs.length
							? optOrder.map((i) => intermediateHubs[i]).filter(Boolean)
							: intermediateHubs;
					const seq = [depotHub, ...orderedIntermediates, destinationHub];

					dispatchRoute = {
						totalDurationSeconds: Math.round((r.durationMillis ?? 0) / 1000),
						totalDistanceMeters: r.distanceMeters ?? 0,
						encodedPolyline: '',
						optimizedOrder: optOrder,
						legs: (r.legs ?? []).map((leg, i) => ({
							legIndex: i,
							fromName: seq[i]?.name ?? `Stop ${i}`,
							toName: seq[i + 1]?.name ?? `Stop ${i + 1}`,
							durationSeconds: Math.round((leg.durationMillis ?? 0) / 1000),
							distanceMeters: leg.distanceMeters ?? 0
						}))
					};

					if (r.path && r.path.length > 1) {
						renderDispatchPolyline(r.path);
					}
					renderHubMarkers();
					return;
				}
			}

			dispatchError = data.error || 'Unable to compute multi-stop dispatch route.';
		} catch (err) {
			dispatchError = err instanceof Error ? err.message : 'Route computation failed.';
		} finally {
			dispatchLoading = false;
		}
	}

	async function computeHubMatrix() {
		if (!depotHub || activeStopHubs.length === 0) {
			matrixCells = [];
			return;
		}
		matrixError = null;
		const originsList = [
			{ name: `Depot: ${depotHub.name}`, location: depotHub.location },
			...vehicles.slice(0, 3).map((v) => ({ name: v.unitName, location: v.position }))
		];
		const destList = activeStopHubs.map((h) => ({ name: h.name, location: h.location }));

		try {
			const res = await fetch('/api/routes/matrix', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					origins: originsList.map((o) => o.location),
					destinations: destList.map((d) => d.location)
				})
			});
			const data = (await res.json()) as {
				ok: boolean;
				fallbackToClientSdk?: boolean;
				error?: string;
				elements?: Array<{
					originIndex: number;
					destinationIndex: number;
					duration: string;
					distanceMeters: number;
					condition: string;
				}>;
			};

			if (data.ok && data.elements?.length) {
				const cells: MatrixCellResult[] = data.elements.map((el) => ({
					originIndex: el.originIndex,
					destinationIndex: el.destinationIndex,
					originName: originsList[el.originIndex]?.name ?? `Origin ${el.originIndex}`,
					destinationName:
						destList[el.destinationIndex]?.name ?? `Hub ${el.destinationIndex + 1}`,
					durationSeconds: parseDurationSeconds(el.duration),
					distanceMeters: el.distanceMeters,
					condition: el.condition
				}));
				matrixCells = cells;
				applyVehicleEtasFromMatrix(cells);
				return;
			}

			if (data.fallbackToClientSdk && gmpLibs) {
				try {
					const { RouteMatrix } = gmpLibs;
					const { matrix } = await RouteMatrix.computeRouteMatrix({
						origins: originsList.map((o) => o.location),
						destinations: destList.map((d) => d.location),
						travelMode: 'DRIVING',
						fields: ['distanceMeters', 'durationMillis', 'condition']
					});
					const cells: MatrixCellResult[] = [];
					matrix.rows.forEach((row, oIdx) => {
						row.items.forEach((item, dIdx) => {
							cells.push({
								originIndex: oIdx,
								destinationIndex: dIdx,
								originName: originsList[oIdx]?.name ?? `Origin ${oIdx}`,
								destinationName: destList[dIdx]?.name ?? `Hub ${dIdx + 1}`,
								durationSeconds:
									typeof item.durationMillis === 'number'
										? Math.round(item.durationMillis / 1000)
										: null,
								distanceMeters: item.distanceMeters ?? null,
								condition: item.condition ?? 'ROUTE_EXISTS'
							});
						});
					});
					matrixCells = cells;
					applyVehicleEtasFromMatrix(cells);
					return;
				} catch (sdkErr) {
					matrixError =
						sdkErr instanceof Error ? sdkErr.message : 'Route Matrix SDK unavailable.';
				}
			} else if (data.error) {
				matrixError = data.error;
			}
		} catch (err) {
			matrixError = err instanceof Error ? err.message : 'Matrix calculation failed.';
		}
	}

	function applyVehicleEtasFromMatrix(cells: MatrixCellResult[]) {
		// Origin 0 is Central Depot; origins 1..3 correspond to vehicles[0..2]
		vehicles = vehicles.map((v, vIdx) => {
			if (v.status === 'Idle') {
				return { ...v, etaMinutes: 0, distanceMeters: 0 };
			}
			const matrixOriginIdx = vIdx < 3 ? vIdx + 1 : 0;
			const destIdx = Math.min(v.assignedHubIndex, Math.max(0, activeStopHubs.length - 1));
			const match = cells.find(
				(c) => c.originIndex === matrixOriginIdx && c.destinationIndex === destIdx
			);
			if (match && match.durationSeconds !== null) {
				return {
					...v,
					etaMinutes: Math.max(1, Math.round(match.durationSeconds / 60)),
					distanceMeters: match.distanceMeters
				};
			}
			return v;
		});
	}

	async function selectVehicle(vehicleId: string, openPopup = false) {
		selectedVehicleId = vehicleId;
		const vehicle = vehicles.find((v) => v.id === vehicleId);
		if (!vehicle) return;

		renderVehicleMarkers();
		if (map) {
			map.panTo(vehicle.position);
			if (openPopup && infoWindow) {
				const marker = vehicleMarkers.get(vehicle.id);
				if (marker) {
					infoWindow.setContent(buildVehicleInfoContent(vehicle));
					infoWindow.open({ map, anchor: marker, shouldFocus: false });
				}
			}
		}

		await snapVehicleTrace(vehicle);
	}

	function setStatusFilter(filter: StatusFilter) {
		statusFilter = filter;
		syncVehicleMarkerVisibility();
	}

	function toggleSnapToRoads() {
		snapToRoadsEnabled = !snapToRoadsEnabled;
		renderGpsPolylines(selectedVehicle);
	}

	function toggleTrafficLayer() {
		trafficEnabled = !trafficEnabled;
		if (trafficLayer && map) {
			trafficLayer.setMap(trafficEnabled ? map : null);
		}
	}

	function toggleOptimizeWaypoints() {
		optimizeWaypoints = !optimizeWaypoints;
		void computeDispatchCorridor();
	}

	function removeStop(hubId: string) {
		if (selectedStopIds.length <= 1) return;
		selectedStopIds = selectedStopIds.filter((id) => id !== hubId);
		renderHubMarkers();
		void Promise.all([computeDispatchCorridor(), computeHubMatrix()]);
	}

	function promoteToDepot(hubId: string) {
		if (hubId === depotId) return;
		const previousDepot = depotId;
		depotId = hubId;
		selectedStopIds = [
			...selectedStopIds.filter((id) => id !== hubId),
			...(previousDepot ? [previousDepot] : [])
		].slice(0, 5);
		renderHubMarkers();
		void Promise.all([computeDispatchCorridor(), computeHubMatrix()]);
	}

	onMount(async () => {
		const apiKey = PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || '';
		if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
			apiKeyMissing = true;
			return;
		}

		try {
			setOptions({
				key: apiKey,
				v: 'weekly',
				language: 'en',
				region: 'US'
			});

			const [coreLib, mapsLib, markerLib, placesLib, routesLib, geometryLib] = await Promise.all([
				importLibrary('core'),
				importLibrary('maps'),
				importLibrary('marker'),
				importLibrary('places'),
				importLibrary('routes'),
				importLibrary('geometry')
			]);

			gmpLibs = {
				LatLngBounds: coreLib.LatLngBounds,
				Map: mapsLib.Map,
				InfoWindow: mapsLib.InfoWindow,
				Polyline: mapsLib.Polyline,
				TrafficLayer: mapsLib.TrafficLayer,
				AdvancedMarkerElement: markerLib.AdvancedMarkerElement,
				PinElement: markerLib.PinElement,
				Place: placesLib.Place,
				PlaceAutocompleteElement: placesLib.PlaceAutocompleteElement,
				Route: routesLib.Route,
				RouteMatrix: routesLib.RouteMatrix,
				encoding: geometryLib.encoding
			};

			if (!mapContainer) return;

			map = new gmpLibs.Map(mapContainer, {
				center: DALLAS_CENTER,
				zoom: 12,
				mapId: PUBLIC_GOOGLE_MAPS_MAP_ID?.trim() || 'DEMO_MAP_ID',
				clickableIcons: false,
				mapTypeControl: false,
				streetViewControl: false,
				fullscreenControl: true,
				internalUsageAttributionIds: [ATTRIBUTION_ID]
			});

			infoWindow = new gmpLibs.InfoWindow();
			trafficLayer = new gmpLibs.TrafficLayer();
			mapReady = true;

			// Imperatively mount PlaceAutocompleteElement (CF8-safe, native web component)
			if (autocompleteContainer) {
				const autocompleteEl = new gmpLibs.PlaceAutocompleteElement({
					includedRegionCodes: ['us'],
					locationBias: {
						north: 33.02,
						south: 32.55,
						east: -96.52,
						west: -97.08
					}
				});
				autocompleteEl.setAttribute('aria-label', 'Search Dallas logistics hub or address');
				autocompleteContainer.replaceChildren(autocompleteEl);

				autocompleteEl.addEventListener('gmp-select', async (event: Event) => {
					const selectEvent = event as unknown as {
						placePrediction?: google.maps.places.PlacePrediction;
					};
					if (!selectEvent.placePrediction) return;
					const place = selectEvent.placePrediction.toPlace();
					await place.fetchFields({
						fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport']
					});
					if (!place.location || !place.id) return;

					const newHub: LogisticsHub = {
						id: place.id,
						name: place.displayName || 'Custom Dallas Stop',
						address: place.formattedAddress || 'Dallas, TX',
						location: {
							lat: place.location.lat(),
							lng: place.location.lng()
						},
						source: 'autocomplete'
					};

					if (!hubs.some((h) => h.id === newHub.id)) {
						hubs = [...hubs, newHub];
					}
					if (newHub.id !== depotId && !selectedStopIds.includes(newHub.id)) {
						selectedStopIds = [...selectedStopIds, newHub.id];
					}

					renderHubMarkers();
					if (map) {
						if (place.viewport) map.fitBounds(place.viewport);
						else map.panTo(newHub.location);
					}
					await Promise.all([computeDispatchCorridor(), computeHubMatrix()]);
				});
			}

			renderVehicleMarkers();
			await Promise.all([snapVehicleTrace(selectedVehicle), discoverDallasHubs()]);
		} catch (err) {
			mapInitError =
				err instanceof Error ? err.message : 'Failed to initialize Google Maps Platform.';
		}
	});

	onDestroy(() => {
		rawTracePolyline?.setMap(null);
		snappedTracePolyline?.setMap(null);
		dispatchPolyline?.setMap(null);
		trafficLayer?.setMap(null);
		for (const m of vehicleMarkers.values()) m.map = null;
		for (const m of hubMarkers) m.map = null;
	});
</script>

<div class="app-shell">
	<!-- Top Command Bar (56px) -->
	<header class="top-bar">
		<div class="brand-group">
			<div class="brand-badge" aria-hidden="true">
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M3 7h11v10H3z" />
					<path d="M14 10h4l3 3v4h-7z" />
					<circle cx="7.5" cy="18.5" r="2" />
					<circle cx="17.5" cy="18.5" r="2" />
				</svg>
			</div>
			<div>
				<h1 class="app-title">Dallas Fleet Telematics &amp; Dispatch</h1>
				<p class="app-subtitle">Roads API GPS Snap • Places Hub Discovery • Routes Corridor</p>
			</div>
		</div>

		<div class="filter-group" role="group" aria-label="Fleet status filters">
			<button
				type="button"
				class={['filter-pill', statusFilter === 'All' && 'active']}
				data-testid="status-filter-all"
				onclick={() => setStatusFilter('All')}
			>
				All <span class="pill-count">{statusCounts.all}</span>
			</button>
			<button
				type="button"
				class={['filter-pill', 'en-route', statusFilter === 'En Route' && 'active']}
				data-testid="status-filter-en-route"
				onclick={() => setStatusFilter('En Route')}
			>
				En Route <span class="pill-count">{statusCounts.enRoute}</span>
			</button>
			<button
				type="button"
				class={['filter-pill', 'delayed', statusFilter === 'Delayed' && 'active']}
				data-testid="status-filter-delayed"
				onclick={() => setStatusFilter('Delayed')}
			>
				Delayed <span class="pill-count">{statusCounts.delayed}</span>
			</button>
			<button
				type="button"
				class={['filter-pill', 'idle', statusFilter === 'Idle' && 'active']}
				data-testid="status-filter-idle"
				onclick={() => setStatusFilter('Idle')}
			>
				Idle <span class="pill-count">{statusCounts.idle}</span>
			</button>
		</div>

		<div class="header-actions">
			<button
				type="button"
				class={['traffic-btn', trafficEnabled && 'active']}
				data-testid="traffic-layer-toggle"
				onclick={toggleTrafficLayer}
			>
				<span class={['traffic-dot', trafficEnabled && 'on']}></span>
				Traffic Layer
			</button>

			<div
				class="autocomplete-slot"
				data-testid="place-autocomplete-container"
				bind:this={autocompleteContainer}
			></div>
		</div>
	</header>

	<!-- Split-Screen Workspace -->
	<div class="workspace">
		<!-- Left Telemetry & Dispatch Sidebar -->
		<aside class="sidebar">
			<!-- Section 1: Active Fleet Telemetry -->
			<section class="panel">
				<div class="panel-header">
					<h2>Active Fleet Telemetry</h2>
					<span class="panel-meta">{filteredVehicles.length} units</span>
				</div>

				<div class="vehicle-list" data-testid="fleet-vehicle-list">
					{#each filteredVehicles as vehicle (vehicle.id)}
						<button
							type="button"
							class={['vehicle-card', vehicle.id === selectedVehicleId && 'selected']}
							onclick={() => selectVehicle(vehicle.id, true)}
						>
							<div class="vehicle-card-top">
								<div class="vehicle-title-row">
									<span class="vehicle-unit">{vehicle.unitName}</span>
									<span class="vehicle-class">{vehicle.vehicleClass}</span>
								</div>
								<span
									class={[
										'status-badge',
										vehicle.status === 'En Route' && 'badge-en-route',
										vehicle.status === 'Delayed' && 'badge-delayed',
										vehicle.status === 'Idle' && 'badge-idle'
									]}
								>
									{vehicle.status}
								</span>
							</div>

							<div class="vehicle-corridor">{vehicle.corridor}</div>

							<div class="telemetry-grid">
								<div>
									<span class="metric-label">Speed</span>
									<span class="metric-val">{vehicle.speedMph} mph</span>
								</div>
								<div>
									<span class="metric-label">Next Stop</span>
									<span class="metric-val truncate">{getVehicleNextStopName(vehicle)}</span>
								</div>
								<div>
									<span class="metric-label">ETA</span>
									<span class="metric-val">
										{vehicle.status === 'Idle'
											? 'Staged'
											: vehicle.etaMinutes !== null
												? `${vehicle.etaMinutes} min`
												: '—'}
									</span>
								</div>
							</div>
						</button>
					{/each}
				</div>
			</section>

			<!-- Section 2: GPS Trace & Roads API Inspector -->
			<section class="panel" data-testid="raw-vs-snapped-panel">
				<div class="panel-header">
					<h2>GPS Trace &amp; Roads API</h2>
					<label class="switch-label">
						<input
							type="checkbox"
							checked={snapToRoadsEnabled}
							data-testid="snap-to-roads-toggle"
							onchange={toggleSnapToRoads}
						/>
						<span>Road-Snapped</span>
					</label>
				</div>

				<div class="inspector-unit">
					Inspecting <strong>{selectedVehicle.unitName}</strong> • {selectedVehicle.corridor}
				</div>

				<div class="trace-legend-row">
					<span class="trace-chip raw">--- Raw GPS Breadcrumbs</span>
					<span class="trace-chip snapped">━━ Snap to Roads</span>
				</div>

				{#if snapLoading}
					<div class="status-note">Snapping breadcrumbs via Roads API…</div>
				{:else if snapError}
					<div class="error-note">{snapError}</div>
				{/if}

				<div class="metrics-row">
					<div class="stat-box">
						<span class="stat-label">Raw Points</span>
						<span class="stat-value">
							{snapMetrics?.rawCount ?? selectedVehicle.rawGpsTrace.length}
						</span>
					</div>
					<div class="stat-box">
						<span class="stat-label">Snapped Pts</span>
						<span class="stat-value">{snapMetrics?.snappedCount ?? 0}</span>
					</div>
					<div class="stat-box">
						<span class="stat-label">Road Segments</span>
						<span class="stat-value">{snapMetrics?.uniqueRoadSegments ?? 0}</span>
					</div>
					<div class="stat-box">
						<span class="stat-label">Mean Offset</span>
						<span class="stat-value">
							{snapMetrics ? `${snapMetrics.meanOffsetMeters} m` : '—'}
						</span>
					</div>
				</div>
			</section>

			<!-- Section 3: Multi-Stop Dispatch & Route Matrix -->
			<section class="panel" data-testid="dispatch-matrix-panel">
				<div class="panel-header">
					<h2>Multi-Stop Dispatch &amp; Matrix</h2>
					{#if hubsLoading}
						<span class="panel-meta">Discovering hubs…</span>
					{/if}
				</div>

				{#if hubsError}
					<div class="error-note">{hubsError}</div>
				{/if}

				{#if depotHub}
					<div class="depot-box">
						<div class="depot-tag">D • Central Depot</div>
						<div class="hub-name">{depotHub.name}</div>
						<div class="hub-addr">{depotHub.address}</div>
					</div>
				{/if}

				<div class="stops-list">
					{#each getDisplayOrderedStops() as stop, index (stop.id)}
						<div class="stop-row">
							<span class="stop-num">{index + 1}</span>
							<div class="stop-info">
								<div class="hub-name">{stop.name}</div>
								<div class="hub-addr">{stop.address}</div>
							</div>
							<div class="stop-actions">
								<button
									type="button"
									class="mini-btn"
									title="Set as Central Depot"
									onclick={() => promoteToDepot(stop.id)}
								>
									Depot
								</button>
								{#if activeStopHubs.length > 1}
									<button
										type="button"
										class="mini-btn remove"
										title="Remove stop"
										onclick={() => removeStop(stop.id)}
									>
										×
									</button>
								{/if}
							</div>
						</div>
					{/each}
				</div>

				<div class="dispatch-controls">
					<label class="switch-label">
						<input
							type="checkbox"
							checked={optimizeWaypoints}
							data-testid="optimize-waypoints-toggle"
							onchange={toggleOptimizeWaypoints}
						/>
						<span>Optimize Stop Order</span>
					</label>

					<button
						type="button"
						class="primary-btn"
						data-testid="calculate-dispatch-route-btn"
						disabled={dispatchLoading || !depotHub || activeStopHubs.length === 0}
						onclick={() => Promise.all([computeDispatchCorridor(), computeHubMatrix()])}
					>
						{dispatchLoading ? 'Computing…' : 'Compute Dispatch'}
					</button>
				</div>

				{#if dispatchError}
					<div class="error-note">{dispatchError}</div>
				{/if}

				{#if dispatchRoute}
					<div class="route-summary-bar">
						<div>
							<span class="stat-label">Corridor ETA</span>
							<strong>{formatDuration(dispatchRoute.totalDurationSeconds)}</strong>
						</div>
						<div>
							<span class="stat-label">Total Distance</span>
							<strong>{formatDistanceMiles(dispatchRoute.totalDistanceMeters)}</strong>
						</div>
						<div>
							<span class="stat-label">Legs</span>
							<strong>{dispatchRoute.legs.length}</strong>
						</div>
					</div>

					<div class="legs-list">
						{#each dispatchRoute.legs as leg (leg.legIndex)}
							<div class="leg-item">
								<span class="leg-route">{leg.fromName} → {leg.toName}</span>
								<span class="leg-metrics">
									{formatDuration(leg.durationSeconds)} • {formatDistanceMiles(leg.distanceMeters)}
								</span>
							</div>
						{/each}
					</div>
				{/if}

				{#if matrixError}
					<div class="error-note">{matrixError}</div>
				{/if}

				{#if matrixCells.length > 0}
					<div class="matrix-wrapper">
						<div class="matrix-title">Hub-to-Stop Travel Matrix</div>
						<table class="matrix-table">
							<thead>
								<tr>
									<th>Origin</th>
									<th>Destination Hub</th>
									<th>ETA</th>
									<th>Dist</th>
								</tr>
							</thead>
							<tbody>
								{#each matrixCells.slice(0, 8) as cell (`${cell.originIndex}-${cell.destinationIndex}`)}
									<tr>
										<td class="truncate-cell">{cell.originName}</td>
										<td class="truncate-cell">{cell.destinationName}</td>
										<td>{formatDuration(cell.durationSeconds)}</td>
										<td>{formatDistanceMiles(cell.distanceMeters)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</section>
		</aside>

		<!-- Right Map Canvas -->
		<main class="map-pane">
			<div class="map-canvas" data-testid="map-container" bind:this={mapContainer}></div>

			{#if apiKeyMissing || mapInitError}
				<div class="map-overlay-notice">
					{#if apiKeyMissing}
						<h3>Google Maps API Key Required</h3>
						<p>
							Set <code>PUBLIC_GOOGLE_MAPS_API_KEY</code> in your local <code>.env</code> file to
							load the interactive Dallas vector map, Roads API Snap to Roads, Places API (New), and
							Routes API dispatch.
						</p>
						<p class="notice-sub">
							For zero-cost prototyping, generate a free Maps Demo Key at
							<a
								href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
								target="_blank"
								rel="noopener noreferrer"
							>
								mapsplatform.google.com/maps-demo-key
							</a>.
						</p>
					{:else if mapInitError}
						<h3>Map Initialization Error</h3>
						<p>{mapInitError}</p>
					{/if}
				</div>
			{/if}

			{#if mapReady}
				<div class="map-legend" aria-label="Map legend">
					<div class="legend-title">Dallas Corridor Legend</div>
					<div class="legend-items">
						<span class="legend-item"><i class="dot en-route"></i>En Route</span>
						<span class="legend-item"><i class="dot delayed"></i>Delayed</span>
						<span class="legend-item"><i class="dot idle"></i>Idle</span>
						<span class="legend-item"><i class="line raw"></i>Raw GPS</span>
						<span class="legend-item"><i class="line snapped"></i>Road-Snapped</span>
						<span class="legend-item"><i class="line dispatch"></i>Dispatch Route</span>
					</div>
				</div>
			{/if}
		</main>
	</div>
</div>

<style>
	.app-shell {
		display: flex;
		flex-direction: column;
		height: 100vh;
		overflow: hidden;
		background: var(--bg-canvas);
	}

	.top-bar {
		height: 56px;
		flex-shrink: 0;
		background: var(--bg-header);
		color: #f8fafc;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px;
		border-bottom: 1px solid #1e293b;
		z-index: 20;
	}

	.brand-group {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.brand-badge {
		width: 34px;
		height: 34px;
		border-radius: 8px;
		background: linear-gradient(135deg, #4f46e5, #0284c7);
		display: grid;
		place-items: center;
		color: #ffffff;
		flex-shrink: 0;
	}

	.app-title {
		margin: 0;
		font-size: 14px;
		font-weight: 700;
		letter-spacing: -0.01em;
		white-space: nowrap;
	}

	.app-subtitle {
		margin: 0;
		font-size: 11px;
		color: #94a3b8;
		white-space: nowrap;
	}

	.filter-group {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.filter-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		border-radius: 999px;
		border: 1px solid #334155;
		background: #1e293b;
		color: #cbd5e1;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.filter-pill:hover {
		border-color: #64748b;
		color: #ffffff;
	}

	.filter-pill.active {
		background: #4f46e5;
		border-color: #6366f1;
		color: #ffffff;
	}

	.filter-pill.en-route.active {
		background: #059669;
		border-color: #10b981;
	}

	.filter-pill.delayed.active {
		background: #d97706;
		border-color: #f59e0b;
	}

	.filter-pill.idle.active {
		background: #475569;
		border-color: #94a3b8;
	}

	.pill-count {
		background: rgba(15, 23, 42, 0.45);
		padding: 1px 6px;
		border-radius: 999px;
		font-size: 11px;
	}

	.header-actions {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.traffic-btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 11px;
		border-radius: 8px;
		border: 1px solid #334155;
		background: #1e293b;
		color: #e2e8f0;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
		white-space: nowrap;
	}

	.traffic-btn.active {
		background: #0f766e;
		border-color: #14b8a6;
		color: #ffffff;
	}

	.traffic-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #64748b;
	}

	.traffic-dot.on {
		background: #34d399;
		box-shadow: 0 0 6px #34d399;
	}

	.autocomplete-slot {
		width: 240px;
		min-height: 36px;
		display: flex;
		align-items: center;
	}

	.autocomplete-slot :global(gmp-place-autocomplete) {
		width: 100%;
		--gmp-px-color-surface: #1e293b;
		--gmp-px-color-on-surface: #f8fafc;
	}

	.workspace {
		flex: 1;
		min-height: 0;
		display: flex;
		overflow: hidden;
	}

	.sidebar {
		width: 400px;
		flex-shrink: 0;
		min-height: 0;
		overflow-y: auto;
		background: var(--bg-subtle);
		border-right: 1px solid var(--border-color);
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.panel {
		background: var(--bg-surface);
		border: 1px solid var(--border-color);
		border-radius: 10px;
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.panel-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.panel-header h2 {
		margin: 0;
		font-size: 13px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--text-secondary);
	}

	.panel-meta {
		font-size: 11px;
		font-weight: 600;
		color: var(--text-muted);
	}

	.vehicle-list {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.vehicle-card {
		text-align: left;
		width: 100%;
		background: var(--bg-surface);
		border: 1px solid var(--border-color);
		border-radius: 8px;
		padding: 10px;
		cursor: pointer;
		transition: border-color 0.15s ease, box-shadow 0.15s ease;
	}

	.vehicle-card:hover {
		border-color: var(--border-strong);
	}

	.vehicle-card.selected {
		border-color: var(--accent-indigo);
		box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.15);
		background: #fafaff;
	}

	.vehicle-card-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 3px;
	}

	.vehicle-title-row {
		display: flex;
		align-items: baseline;
		gap: 6px;
		min-width: 0;
	}

	.vehicle-unit {
		font-size: 13px;
		font-weight: 700;
		color: var(--text-primary);
	}

	.vehicle-class {
		font-size: 11px;
		color: var(--text-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.status-badge {
		font-size: 11px;
		font-weight: 700;
		padding: 2px 8px;
		border-radius: 999px;
		flex-shrink: 0;
	}

	.badge-en-route {
		background: var(--status-en-route-bg);
		color: var(--status-en-route);
	}

	.badge-delayed {
		background: var(--status-delayed-bg);
		color: var(--status-delayed);
	}

	.badge-idle {
		background: var(--status-idle-bg);
		color: var(--status-idle);
	}

	.vehicle-corridor {
		font-size: 11px;
		color: var(--text-secondary);
		margin-bottom: 8px;
	}

	.telemetry-grid {
		display: grid;
		grid-template-columns: 64px 1fr 62px;
		gap: 8px;
		padding-top: 6px;
		border-top: 1px dashed var(--border-color);
	}

	.metric-label {
		display: block;
		font-size: 10px;
		text-transform: uppercase;
		color: var(--text-muted);
	}

	.metric-val {
		display: block;
		font-size: 12px;
		font-weight: 600;
		color: var(--text-primary);
	}

	.truncate {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.switch-label {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		font-weight: 600;
		color: var(--text-primary);
		cursor: pointer;
	}

	.inspector-unit {
		font-size: 12px;
		color: var(--text-secondary);
	}

	.trace-legend-row {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}

	.trace-chip {
		font-size: 11px;
		font-weight: 600;
		padding: 3px 8px;
		border-radius: 6px;
		background: var(--bg-subtle);
		border: 1px solid var(--border-color);
	}

	.trace-chip.raw {
		color: #ea580c;
	}

	.trace-chip.snapped {
		color: #0284c7;
	}

	.metrics-row {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 8px;
	}

	.stat-box {
		background: var(--bg-subtle);
		border: 1px solid var(--border-color);
		border-radius: 8px;
		padding: 8px;
	}

	.stat-label {
		display: block;
		font-size: 10px;
		text-transform: uppercase;
		color: var(--text-muted);
		margin-bottom: 2px;
	}

	.stat-value {
		font-size: 14px;
		font-weight: 700;
		color: var(--text-primary);
	}

	.depot-box {
		background: #eef2ff;
		border: 1px solid #c7d2fe;
		border-radius: 8px;
		padding: 8px 10px;
	}

	.depot-tag {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		color: #4338ca;
		margin-bottom: 2px;
	}

	.hub-name {
		font-size: 12px;
		font-weight: 700;
		color: var(--text-primary);
	}

	.hub-addr {
		font-size: 11px;
		color: var(--text-secondary);
	}

	.stops-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.stop-row {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 7px 8px;
		border: 1px solid var(--border-color);
		border-radius: 8px;
		background: var(--bg-subtle);
	}

	.stop-num {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: var(--accent-indigo);
		color: #ffffff;
		font-size: 11px;
		font-weight: 700;
		display: grid;
		place-items: center;
		flex-shrink: 0;
	}

	.stop-info {
		flex: 1;
		min-width: 0;
	}

	.stop-actions {
		display: flex;
		gap: 4px;
	}

	.mini-btn {
		padding: 3px 7px;
		font-size: 11px;
		font-weight: 600;
		border-radius: 5px;
		border: 1px solid var(--border-strong);
		background: #ffffff;
		color: var(--text-secondary);
		cursor: pointer;
	}

	.mini-btn:hover {
		border-color: var(--accent-indigo);
		color: var(--accent-indigo);
	}

	.mini-btn.remove:hover {
		border-color: #dc2626;
		color: #dc2626;
	}

	.dispatch-controls {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.primary-btn {
		padding: 8px 14px;
		border-radius: 8px;
		border: none;
		background: var(--accent-indigo);
		color: #ffffff;
		font-size: 12px;
		font-weight: 700;
		cursor: pointer;
	}

	.primary-btn:hover:not(:disabled) {
		background: #4338ca;
	}

	.primary-btn:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}

	.route-summary-bar {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
		background: #f0fdf4;
		border: 1px solid #bbf7d0;
		border-radius: 8px;
		padding: 8px 10px;
		font-size: 13px;
	}

	.legs-list {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.leg-item {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		font-size: 11px;
		padding: 4px 0;
		border-bottom: 1px solid var(--border-color);
	}

	.leg-route {
		color: var(--text-primary);
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.leg-metrics {
		color: var(--text-secondary);
		font-weight: 600;
		white-space: nowrap;
	}

	.matrix-wrapper {
		margin-top: 2px;
	}

	.matrix-title {
		font-size: 11px;
		font-weight: 700;
		color: var(--text-secondary);
		margin-bottom: 6px;
		text-transform: uppercase;
	}

	.matrix-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 11px;
	}

	.matrix-table th,
	.matrix-table td {
		padding: 5px 6px;
		text-align: left;
		border-bottom: 1px solid var(--border-color);
	}

	.matrix-table th {
		color: var(--text-muted);
		font-weight: 600;
	}

	.truncate-cell {
		max-width: 105px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.status-note {
		font-size: 12px;
		color: var(--accent-cyan);
		font-weight: 500;
	}

	.error-note {
		font-size: 11px;
		color: #b45309;
		background: #fffbeb;
		border: 1px solid #fde68a;
		border-radius: 6px;
		padding: 6px 8px;
	}

	.map-pane {
		flex: 1;
		min-width: 0;
		min-height: 520px;
		height: calc(100vh - 56px);
		position: relative;
		background: #e2e8f0;
	}

	.map-canvas {
		width: 100%;
		height: 100%;
	}

	.map-overlay-notice {
		position: absolute;
		top: 24px;
		left: 24px;
		max-width: 440px;
		background: rgba(255, 255, 255, 0.96);
		border: 1px solid var(--border-strong);
		border-radius: 12px;
		padding: 16px 18px;
		box-shadow: 0 10px 25px rgba(15, 23, 42, 0.12);
		z-index: 15;
	}

	.map-overlay-notice h3 {
		margin: 0 0 6px;
		font-size: 15px;
	}

	.map-overlay-notice p {
		margin: 0 0 8px;
		font-size: 13px;
		line-height: 1.5;
		color: var(--text-secondary);
	}

	.notice-sub {
		margin-bottom: 0;
		font-size: 12px;
	}

	.map-legend {
		position: absolute;
		bottom: 20px;
		left: 16px;
		background: rgba(255, 255, 255, 0.94);
		backdrop-filter: blur(6px);
		border: 1px solid var(--border-color);
		border-radius: 10px;
		padding: 8px 12px;
		box-shadow: 0 4px 14px rgba(15, 23, 42, 0.1);
		z-index: 10;
	}

	.legend-title {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		color: var(--text-muted);
		margin-bottom: 5px;
	}

	.legend-items {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		font-size: 11px;
		font-weight: 600;
		color: var(--text-primary);
	}

	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}

	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		display: inline-block;
	}

	.dot.en-route {
		background: var(--status-en-route);
	}

	.dot.delayed {
		background: var(--status-delayed);
	}

	.dot.idle {
		background: var(--status-idle);
	}

	.line {
		width: 16px;
		height: 3px;
		display: inline-block;
		border-radius: 2px;
	}

	.line.raw {
		border-top: 3px dashed var(--raw-trace);
		height: 0;
	}

	.line.snapped {
		background: var(--accent-cyan);
	}

	.line.dispatch {
		background: var(--accent-indigo);
	}

	@media (max-width: 959px) {
		.app-shell {
			height: auto;
			min-height: 100vh;
			overflow: visible;
		}

		.top-bar {
			height: auto;
			flex-wrap: wrap;
			padding: 10px 12px;
		}

		.autocomplete-slot {
			width: 100%;
		}

		.workspace {
			flex-direction: column-reverse;
			overflow: visible;
		}

		.sidebar {
			width: 100%;
			overflow-y: visible;
			border-right: none;
			border-top: 1px solid var(--border-color);
		}

		.map-pane {
			width: 100%;
			height: 460px;
			min-height: 460px;
		}
	}
</style>
