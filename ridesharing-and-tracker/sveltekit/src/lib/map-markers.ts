const SVG_NS = 'http://www.w3.org/2000/svg';

export function createWaypointMarkerElement(
	kind: 'pickup' | 'dropoff',
	title: string
): HTMLDivElement {
	const wrapper = document.createElement('div');
	wrapper.style.display = 'flex';
	wrapper.style.flexDirection = 'column';
	wrapper.style.alignItems = 'center';
	wrapper.style.pointerEvents = 'auto';
	wrapper.style.cursor = 'pointer';

	const pill = document.createElement('div');
	pill.style.display = 'inline-flex';
	pill.style.alignItems = 'center';
	pill.style.gap = '6px';
	pill.style.padding = '5px 10px';
	pill.style.borderRadius = '999px';
	pill.style.background = '#ffffff';
	pill.style.border = `2px solid ${kind === 'pickup' ? '#2563eb' : '#059669'}`;
	pill.style.boxShadow = '0 4px 12px rgba(15, 23, 42, 0.2)';
	pill.style.fontFamily = 'Inter, system-ui, sans-serif';
	pill.style.fontSize = '12px';
	pill.style.fontWeight = '700';
	pill.style.color = '#0f172a';
	pill.style.whiteSpace = 'nowrap';

	const badge = document.createElement('span');
	badge.textContent = kind === 'pickup' ? 'P' : 'D';
	badge.style.width = '18px';
	badge.style.height = '18px';
	badge.style.borderRadius = '50%';
	badge.style.display = 'inline-grid';
	badge.style.placeItems = 'center';
	badge.style.background = kind === 'pickup' ? '#2563eb' : '#059669';
	badge.style.color = '#ffffff';
	badge.style.fontSize = '10px';
	badge.style.fontWeight = '800';

	const label = document.createElement('span');
	label.textContent = title.length > 22 ? `${title.slice(0, 21)}…` : title;

	pill.append(badge, label);

	const stem = document.createElement('div');
	stem.style.width = '2px';
	stem.style.height = '8px';
	stem.style.background = kind === 'pickup' ? '#2563eb' : '#059669';

	const dot = document.createElement('div');
	dot.style.width = '10px';
	dot.style.height = '10px';
	dot.style.borderRadius = '50%';
	dot.style.background = kind === 'pickup' ? '#2563eb' : '#059669';
	dot.style.border = '2px solid #ffffff';
	dot.style.boxShadow = '0 2px 6px rgba(15, 23, 42, 0.35)';

	wrapper.append(pill, stem, dot);
	return wrapper;
}

export function createCandidateVehicleElement(labelText: string): HTMLDivElement {
	const container = document.createElement('div');
	container.title = labelText;
	container.style.width = '28px';
	container.style.height = '28px';
	container.style.borderRadius = '50%';
	container.style.background = 'rgba(15, 23, 42, 0.82)';
	container.style.border = '2px solid #ffffff';
	container.style.boxShadow = '0 3px 8px rgba(15, 23, 42, 0.25)';
	container.style.display = 'grid';
	container.style.placeItems = 'center';

	const svg = document.createElementNS(SVG_NS, 'svg');
	svg.setAttribute('width', '14');
	svg.setAttribute('height', '14');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('fill', 'none');
	svg.setAttribute('aria-hidden', 'true');

	const path = document.createElementNS(SVG_NS, 'path');
	path.setAttribute(
		'd',
		'M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11m-14 0v6a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-6m-14 0h14M7.5 14h.01M16.5 14h.01'
	);
	path.setAttribute('stroke', '#ffffff');
	path.setAttribute('stroke-width', '2');
	path.setAttribute('stroke-linecap', 'round');
	path.setAttribute('stroke-linejoin', 'round');

	svg.appendChild(path);
	container.appendChild(svg);
	return container;
}

export function createActiveDriverElement(): {
	root: HTMLDivElement;
	rotor: HTMLDivElement;
} {
	const root = document.createElement('div');
	root.style.position = 'relative';
	root.style.width = '42px';
	root.style.height = '42px';
	root.style.display = 'grid';
	root.style.placeItems = 'center';

	const halo = document.createElement('div');
	halo.style.position = 'absolute';
	halo.style.inset = '0';
	halo.style.borderRadius = '50%';
	halo.style.background = 'rgba(37, 99, 235, 0.22)';
	halo.style.border = '2px solid rgba(37, 99, 235, 0.45)';

	const rotor = document.createElement('div');
	rotor.style.width = '30px';
	rotor.style.height = '30px';
	rotor.style.borderRadius = '50%';
	rotor.style.background = '#0f172a';
	rotor.style.border = '2.5px solid #ffffff';
	rotor.style.boxShadow = '0 4px 14px rgba(15, 23, 42, 0.35)';
	rotor.style.display = 'grid';
	rotor.style.placeItems = 'center';
	rotor.style.transition = 'transform 80ms linear';

	const svg = document.createElementNS(SVG_NS, 'svg');
	svg.setAttribute('width', '16');
	svg.setAttribute('height', '16');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('fill', 'none');
	svg.setAttribute('aria-hidden', 'true');

	// Upward-pointing navigation arrow + vehicle glyph so rotation aligns with compass heading
	const arrow = document.createElementNS(SVG_NS, 'path');
	arrow.setAttribute('d', 'M12 3l6.5 16.5L12 16l-6.5 3.5L12 3z');
	arrow.setAttribute('fill', '#38bdf8');
	arrow.setAttribute('stroke', '#ffffff');
	arrow.setAttribute('stroke-width', '1.5');
	arrow.setAttribute('stroke-linejoin', 'round');

	svg.appendChild(arrow);
	rotor.appendChild(svg);
	root.append(halo, rotor);

	return { root, rotor };
}
