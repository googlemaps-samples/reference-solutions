/**
 * Compute open-now status on the `weekly` Maps JS channel without calling
 * beta-only `Place.prototype.isOpen()`.
 */
export function computeIsOpenNow(
	periods: google.maps.places.OpeningHoursPeriod[] | undefined,
	utcOffsetMinutes?: number | null
): boolean | null {
	if (!periods || periods.length === 0) {
		return null;
	}

	if (
		periods.length === 1 &&
		periods[0].open.day === 0 &&
		periods[0].open.hour === 0 &&
		periods[0].open.minute === 0 &&
		!periods[0].close
	) {
		return true;
	}

	let currentDay: number;
	let currentHour: number;
	let currentMinute: number;

	if (typeof utcOffsetMinutes === 'number' && Number.isFinite(utcOffsetMinutes)) {
		const shifted = new Date(Date.now() + utcOffsetMinutes * 60_000);
		currentDay = shifted.getUTCDay();
		currentHour = shifted.getUTCHours();
		currentMinute = shifted.getUTCMinutes();
	} else {
		const now = new Date();
		const parts = new Intl.DateTimeFormat('en-US', {
			timeZone: 'America/Los_Angeles',
			weekday: 'short',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).formatToParts(now);

		const weekdayMap: Record<string, number> = {
			Sun: 0,
			Mon: 1,
			Tue: 2,
			Wed: 3,
			Thu: 4,
			Fri: 5,
			Sat: 6
		};
		const weekdayPart = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
		const hourPart = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
		const minutePart = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

		currentDay = weekdayMap[weekdayPart] ?? now.getDay();
		currentHour = hourPart === 24 ? 0 : hourPart;
		currentMinute = minutePart;
	}

	const nowMinutes = currentDay * 1440 + currentHour * 60 + currentMinute;

	for (const period of periods) {
		const openMinutes = period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
		if (!period.close) {
			if (nowMinutes >= openMinutes) return true;
			continue;
		}
		const closeMinutes = period.close.day * 1440 + period.close.hour * 60 + period.close.minute;
		if (closeMinutes <= openMinutes) {
			if (nowMinutes >= openMinutes || nowMinutes < closeMinutes) {
				return true;
			}
		} else if (nowMinutes >= openMinutes && nowMinutes < closeMinutes) {
			return true;
		}
	}

	return false;
}

export function formatDurationFallback(durationMillis: number | null | undefined): string {
	if (typeof durationMillis !== 'number' || !Number.isFinite(durationMillis)) {
		return '—';
	}
	const totalMinutes = Math.max(1, Math.round(durationMillis / 60_000));
	if (totalMinutes < 60) {
		return `${totalMinutes} min`;
	}
	const hours = Math.floor(totalMinutes / 60);
	const mins = totalMinutes % 60;
	return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatDistanceFallback(distanceMeters: number | null | undefined): string {
	if (typeof distanceMeters !== 'number' || !Number.isFinite(distanceMeters)) {
		return '—';
	}
	const miles = distanceMeters / 1609.344;
	if (miles < 0.2) {
		const feet = Math.round(distanceMeters * 3.28084);
		return `${feet} ft`;
	}
	return `${miles.toFixed(1)} mi`;
}

/**
 * Create a custom branded DOM element for the clinic AdvancedMarkerElement
 * using safe DOM APIs (no innerHTML).
 */
export function createClinicMarkerElement(label: string): HTMLElement {
	const wrapper = document.createElement('div');
	wrapper.className = 'clinic-marker-badge';
	wrapper.style.display = 'inline-flex';
	wrapper.style.alignItems = 'center';
	wrapper.style.gap = '8px';
	wrapper.style.background = '#0f766e';
	wrapper.style.color = '#ffffff';
	wrapper.style.padding = '6px 12px 6px 8px';
	wrapper.style.borderRadius = '9999px';
	wrapper.style.border = '2px solid #ffffff';
	wrapper.style.boxShadow = '0 8px 20px rgba(15, 23, 42, 0.28)';
	wrapper.style.fontFamily = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
	wrapper.style.fontSize = '12px';
	wrapper.style.fontWeight = '700';
	wrapper.style.cursor = 'pointer';
	wrapper.style.whiteSpace = 'nowrap';

	const iconCircle = document.createElement('span');
	iconCircle.style.display = 'inline-flex';
	iconCircle.style.alignItems = 'center';
	iconCircle.style.justifyContent = 'center';
	iconCircle.style.width = '22px';
	iconCircle.style.height = '22px';
	iconCircle.style.borderRadius = '9999px';
	iconCircle.style.background = '#ffffff';
	iconCircle.style.color = '#0f766e';

	const svgNS = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(svgNS, 'svg');
	svg.setAttribute('width', '14');
	svg.setAttribute('height', '14');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('fill', 'none');
	svg.setAttribute('aria-hidden', 'true');

	const path = document.createElementNS(svgNS, 'path');
	path.setAttribute('d', 'M12 4v16M4 12h16');
	path.setAttribute('stroke', 'currentColor');
	path.setAttribute('stroke-width', '3');
	path.setAttribute('stroke-linecap', 'round');

	svg.appendChild(path);
	iconCircle.appendChild(svg);

	const text = document.createElement('span');
	text.textContent = label;

	wrapper.appendChild(iconCircle);
	wrapper.appendChild(text);

	return wrapper;
}
