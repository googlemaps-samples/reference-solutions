import type {
	DispatchProvider,
	EvConnectorSummary,
	HoursStatus,
	LatLngPoint
} from '#lib/types.ts';

const CONNECTOR_LABELS: Record<string, string> = {
	EV_CONNECTOR_TYPE_CCS_COMBO_1: 'CCS1',
	EV_CONNECTOR_TYPE_CCS_COMBO_2: 'CCS2',
	EV_CONNECTOR_TYPE_TESLA: 'NACS/Tesla',
	EV_CONNECTOR_TYPE_CHADEMO: 'CHAdeMO',
	EV_CONNECTOR_TYPE_J1772: 'J1772',
	EV_CONNECTOR_TYPE_TYPE_2: 'Type 2',
	EV_CONNECTOR_TYPE_WALL_OUTLET: 'Wall Outlet',
	EV_CONNECTOR_TYPE_UNSPECIFIED: 'EV Port'
};

export function formatDistance(meters: number | null | undefined): string {
	if (meters === null || meters === undefined || !Number.isFinite(meters)) {
		return '—';
	}
	if (meters < 1000) {
		return `${Math.round(meters)} m`;
	}
	const km = meters / 1000;
	const miles = meters / 1609.344;
	return `${km.toFixed(1)} km (${miles.toFixed(1)} mi)`;
}

export function formatCompactDistance(meters: number | null | undefined): string {
	if (meters === null || meters === undefined || !Number.isFinite(meters)) {
		return '—';
	}
	if (meters < 1000) {
		return `${Math.round(meters)} m`;
	}
	return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(ms: number | null | undefined): string {
	if (ms === null || ms === undefined || !Number.isFinite(ms)) {
		return '—';
	}
	const totalMinutes = Math.max(1, Math.round(ms / 60000));
	if (totalMinutes < 60) {
		return `${totalMinutes} min`;
	}
	const hours = Math.floor(totalMinutes / 60);
	const mins = totalMinutes % 60;
	return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
	const R = 6371000;
	const dLat = ((b.lat - a.lat) * Math.PI) / 180;
	const dLng = ((b.lng - a.lng) * Math.PI) / 180;
	const lat1 = (a.lat * Math.PI) / 180;
	const lat2 = (b.lat * Math.PI) / 180;
	const sinLat = Math.sin(dLat / 2);
	const sinLng = Math.sin(dLng / 2);
	const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
	return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function summarizeEvChargeOptions(
	evChargeOptions: google.maps.places.EVChargeOptions | null | undefined
): EvConnectorSummary | null {
	if (!evChargeOptions) return null;

	const aggregations = evChargeOptions.connectorAggregations ?? [];
	let availableSum = 0;
	let hasAvailabilityData = false;
	let maxKw: number | null = null;
	const typeSet = new Set<string>();

	for (const agg of aggregations) {
		if (typeof agg.availableCount === 'number') {
			availableSum += agg.availableCount;
			hasAvailabilityData = true;
		}
		if (typeof agg.maxChargeRateKw === 'number' && agg.maxChargeRateKw > 0) {
			maxKw = maxKw === null ? agg.maxChargeRateKw : Math.max(maxKw, agg.maxChargeRateKw);
		}
		if (agg.type) {
			typeSet.add(CONNECTOR_LABELS[agg.type] ?? agg.type.replace('EV_CONNECTOR_TYPE_', ''));
		}
	}

	return {
		connectorCount: evChargeOptions.connectorCount ?? 0,
		availableCount: hasAvailabilityData ? availableSum : null,
		maxKw,
		connectorTypes: Array.from(typeSet)
	};
}

function getSeattleDayAndMinutes(): { day: number; minutesOfDay: number } {
	try {
		const parts = new Intl.DateTimeFormat('en-US', {
			timeZone: 'America/Los_Angeles',
			weekday: 'short',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).formatToParts(new Date());

		const weekdayMap: Record<string, number> = {
			Sun: 0,
			Mon: 1,
			Tue: 2,
			Wed: 3,
			Thu: 4,
			Fri: 5,
			Sat: 6
		};
		const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
		const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
		const minStr = parts.find((p) => p.type === 'minute')?.value ?? '00';
		const hour = Number.parseInt(hourStr, 10) % 24;
		const minute = Number.parseInt(minStr, 10);

		return {
			day: weekdayMap[weekdayStr] ?? new Date().getDay(),
			minutesOfDay: hour * 60 + minute
		};
	} catch {
		const now = new Date();
		return {
			day: now.getDay(),
			minutesOfDay: now.getHours() * 60 + now.getMinutes()
		};
	}
}

/**
 * Safely computes open status from `regularOpeningHours` without calling
 * beta-only `place.isOpen()` on the `weekly` Maps JS channel.
 */
export function computeHoursStatus(
	openingHours: google.maps.places.OpeningHours | null | undefined
): HoursStatus {
	if (!openingHours) {
		return { label: 'Hours N/A', isOpenNow: null, todaySummary: null };
	}

	const periods = openingHours.periods ?? [];
	const descriptions = openingHours.weekdayDescriptions ?? [];
	const { day, minutesOfDay } = getSeattleDayAndMinutes();

	// weekdayDescriptions typically starts on Monday (index 0 = Mon ... 6 = Sun)
	const descIndex = day === 0 ? 6 : day - 1;
	const todaySummary = descriptions[descIndex] ?? descriptions[0] ?? null;

	if (periods.length === 1 && periods[0].open && !periods[0].close) {
		return { label: 'Open 24h', isOpenNow: true, todaySummary };
	}

	if (periods.length === 0) {
		return { label: 'Hours listed', isOpenNow: null, todaySummary };
	}

	const nowWeekMinutes = day * 1440 + minutesOfDay;
	let openNow = false;

	for (const period of periods) {
		if (!period.open || !period.close) continue;
		const openMin = period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
		let closeMin = period.close.day * 1440 + period.close.hour * 60 + period.close.minute;
		if (closeMin <= openMin) {
			closeMin += 7 * 1440;
		}
		const candidateNow = nowWeekMinutes < openMin ? nowWeekMinutes + 7 * 1440 : nowWeekMinutes;
		if (candidateNow >= openMin && candidateNow < closeMin) {
			openNow = true;
			break;
		}
	}

	return {
		label: openNow ? 'Open Now' : 'Closed',
		isOpenNow: openNow,
		todaySummary
	};
}

export function buildInfoWindowContent(
	provider: DispatchProvider,
	onRouteClick: () => void
): HTMLElement {
	const root = document.createElement('div');
	root.style.maxWidth = '270px';
	root.style.fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
	root.style.color = '#0f172a';
	root.style.lineHeight = '1.4';

	const badge = document.createElement('div');
	badge.textContent =
		provider.category === 'ev_charging' ? 'EV Fast Charging' : 'Roadside & Auto Repair';
	badge.style.display = 'inline-block';
	badge.style.fontSize = '11px';
	badge.style.fontWeight = '700';
	badge.style.padding = '2px 8px';
	badge.style.borderRadius = '999px';
	badge.style.marginBottom = '6px';
	badge.style.background = provider.category === 'ev_charging' ? '#dcfce7' : '#dbeafe';
	badge.style.color = provider.category === 'ev_charging' ? '#166534' : '#1e40af';
	root.appendChild(badge);

	const title = document.createElement('div');
	title.textContent = provider.name;
	title.style.fontWeight = '700';
	title.style.fontSize = '14px';
	title.style.marginBottom = '4px';
	root.appendChild(title);

	const address = document.createElement('div');
	address.textContent = provider.address;
	address.style.fontSize = '12px';
	address.style.color = '#475569';
	address.style.marginBottom = '6px';
	root.appendChild(address);

	const meta = document.createElement('div');
	meta.style.fontSize = '12px';
	meta.style.marginBottom = '8px';
	meta.style.display = 'flex';
	meta.style.flexWrap = 'wrap';
	meta.style.gap = '8px';

	if (provider.rating !== null) {
		const ratingEl = document.createElement('span');
		ratingEl.textContent =
			provider.userRatingCount !== null
				? `★ ${provider.rating.toFixed(1)} (${provider.userRatingCount})`
				: `★ ${provider.rating.toFixed(1)}`;
		ratingEl.style.fontWeight = '600';
		meta.appendChild(ratingEl);
	}

	if (provider.durationMillis !== null) {
		const etaEl = document.createElement('span');
		etaEl.textContent = `${provider.etaEstimated ? '~' : ''}${formatDuration(provider.durationMillis)} · ${formatCompactDistance(provider.distanceMeters)}`;
		etaEl.style.fontWeight = '600';
		etaEl.style.color = '#1d4ed8';
		meta.appendChild(etaEl);
	}
	root.appendChild(meta);

	if (provider.evSummary) {
		const evEl = document.createElement('div');
		const parts: string[] = [];
		if (provider.evSummary.availableCount !== null) {
			parts.push(
				`${provider.evSummary.availableCount}/${provider.evSummary.connectorCount} available`
			);
		} else if (provider.evSummary.connectorCount > 0) {
			parts.push(`${provider.evSummary.connectorCount} connectors`);
		}
		if (provider.evSummary.maxKw !== null) {
			parts.push(`up to ${provider.evSummary.maxKw} kW`);
		}
		if (provider.evSummary.connectorTypes.length > 0) {
			parts.push(provider.evSummary.connectorTypes.slice(0, 2).join(', '));
		}
		evEl.textContent = parts.join(' · ');
		evEl.style.fontSize = '12px';
		evEl.style.color = '#065f46';
		evEl.style.marginBottom = '8px';
		root.appendChild(evEl);
	}

	const actions = document.createElement('div');
	actions.style.display = 'flex';
	actions.style.alignItems = 'center';
	actions.style.gap = '8px';

	const routeBtn = document.createElement('button');
	routeBtn.type = 'button';
	routeBtn.textContent = 'Route Here';
	routeBtn.style.background = '#2563eb';
	routeBtn.style.color = '#ffffff';
	routeBtn.style.border = 'none';
	routeBtn.style.borderRadius = '6px';
	routeBtn.style.padding = '6px 10px';
	routeBtn.style.fontSize = '12px';
	routeBtn.style.fontWeight = '600';
	routeBtn.style.cursor = 'pointer';
	routeBtn.addEventListener('click', onRouteClick);
	actions.appendChild(routeBtn);

	if (provider.googleMapsUri) {
		const link = document.createElement('a');
		link.href = provider.googleMapsUri;
		link.target = '_blank';
		link.rel = 'noopener noreferrer';
		link.textContent = 'Google Maps';
		link.style.fontSize = '12px';
		link.style.color = '#2563eb';
		link.style.textDecoration = 'none';
		link.style.fontWeight = '500';
		actions.appendChild(link);
	}

	root.appendChild(actions);
	return root;
}
