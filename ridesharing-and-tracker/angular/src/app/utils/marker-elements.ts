import { CandidateDriver } from '../models/rideshare.models';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgIcon(
  viewBox: string,
  width: number,
  height: number,
  pathD: string,
  fill: string,
  stroke?: string,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', pathD);
  path.setAttribute('fill', fill);
  if (stroke) {
    path.setAttribute('stroke', stroke);
    path.setAttribute('stroke-width', '1.5');
  }
  svg.appendChild(path);
  return svg;
}

/**
 * Creates a custom DOM pin for the Pickup location (emerald pill + pointer stem).
 */
export function createPickupMarkerElement(label: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.style.display = 'flex';
  wrapper.style.flexDirection = 'column';
  wrapper.style.alignItems = 'center';
  wrapper.style.cursor = 'pointer';
  wrapper.style.transform = 'translateY(4px)';

  const pill = document.createElement('div');
  pill.style.display = 'flex';
  pill.style.alignItems = 'center';
  pill.style.gap = '6px';
  pill.style.padding = '5px 10px';
  pill.style.borderRadius = '9999px';
  pill.style.background = '#059669';
  pill.style.color = '#ffffff';
  pill.style.fontSize = '11px';
  pill.style.fontWeight = '700';
  pill.style.letterSpacing = '0.02em';
  pill.style.boxShadow = '0 6px 16px rgba(5, 150, 105, 0.38)';
  pill.style.border = '2px solid #ffffff';
  pill.style.whiteSpace = 'nowrap';

  const dot = document.createElement('span');
  dot.style.width = '7px';
  dot.style.height = '7px';
  dot.style.borderRadius = '50%';
  dot.style.background = '#a7f3d0';
  pill.appendChild(dot);

  const text = document.createElement('span');
  text.textContent = `PICKUP · ${truncateLabel(label, 20)}`;
  pill.appendChild(text);

  const stem = document.createElement('div');
  stem.style.width = '3px';
  stem.style.height = '10px';
  stem.style.background = '#059669';

  const anchor = document.createElement('div');
  anchor.style.width = '10px';
  anchor.style.height = '10px';
  anchor.style.borderRadius = '50%';
  anchor.style.background = '#059669';
  anchor.style.border = '2px solid #ffffff';
  anchor.style.boxShadow = '0 2px 6px rgba(0,0,0,0.3)';

  wrapper.appendChild(pill);
  wrapper.appendChild(stem);
  wrapper.appendChild(anchor);
  return wrapper;
}

/**
 * Creates a custom DOM pin for the Drop-off location (indigo pill + flag anchor).
 */
export function createDropoffMarkerElement(label: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.style.display = 'flex';
  wrapper.style.flexDirection = 'column';
  wrapper.style.alignItems = 'center';
  wrapper.style.cursor = 'pointer';
  wrapper.style.transform = 'translateY(4px)';

  const pill = document.createElement('div');
  pill.style.display = 'flex';
  pill.style.alignItems = 'center';
  pill.style.gap = '6px';
  pill.style.padding = '5px 10px';
  pill.style.borderRadius = '9999px';
  pill.style.background = '#1e293b';
  pill.style.color = '#ffffff';
  pill.style.fontSize = '11px';
  pill.style.fontWeight = '700';
  pill.style.letterSpacing = '0.02em';
  pill.style.boxShadow = '0 6px 16px rgba(15, 23, 42, 0.35)';
  pill.style.border = '2px solid #ffffff';
  pill.style.whiteSpace = 'nowrap';

  const square = document.createElement('span');
  square.style.width = '7px';
  square.style.height = '7px';
  square.style.borderRadius = '2px';
  square.style.background = '#38bdf8';
  pill.appendChild(square);

  const text = document.createElement('span');
  text.textContent = `DROP-OFF · ${truncateLabel(label, 20)}`;
  pill.appendChild(text);

  const stem = document.createElement('div');
  stem.style.width = '3px';
  stem.style.height = '10px';
  stem.style.background = '#1e293b';

  const anchor = document.createElement('div');
  anchor.style.width = '10px';
  anchor.style.height = '10px';
  anchor.style.borderRadius = '3px';
  anchor.style.background = '#1e293b';
  anchor.style.border = '2px solid #ffffff';
  anchor.style.boxShadow = '0 2px 6px rgba(0,0,0,0.3)';

  wrapper.appendChild(pill);
  wrapper.appendChild(stem);
  wrapper.appendChild(anchor);
  return wrapper;
}

/**
 * Creates a compact idle candidate vehicle marker on the map.
 */
export function createCandidateVehicleElement(driver: CandidateDriver): HTMLElement {
  const badge = document.createElement('div');
  badge.style.display = 'flex';
  badge.style.alignItems = 'center';
  badge.style.gap = '4px';
  badge.style.padding = '3px 7px';
  badge.style.borderRadius = '9999px';
  badge.style.background = 'rgba(255, 255, 255, 0.94)';
  badge.style.color = '#334155';
  badge.style.border = '1.5px solid #94a3b8';
  badge.style.boxShadow = '0 3px 10px rgba(15, 23, 42, 0.18)';
  badge.style.fontSize = '10px';
  badge.style.fontWeight = '700';
  badge.style.cursor = 'pointer';

  const icon = createSvgIcon(
    '0 0 24 24',
    13,
    13,
    'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z',
    driver.emissionType === 'ELECTRIC' ? '#059669' : '#475569',
  );
  badge.appendChild(icon);

  const etaSpan = document.createElement('span');
  etaSpan.textContent =
    driver.etaToPickupSeconds != null
      ? `${Math.max(1, Math.round(driver.etaToPickupSeconds / 60))}m`
      : driver.name.split(' ')[0];
  badge.appendChild(etaSpan);

  return badge;
}

export interface LiveDriverMarkerHandle {
  root: HTMLElement;
  rotatableCar: HTMLElement;
  badgeText: HTMLElement;
}

/**
 * Creates the live animated driver AdvancedMarkerElement DOM handle,
 * exposing `rotatableCar` so heading updates smoothly at 60fps.
 */
export function createLiveDriverMarkerHandle(driverName: string): LiveDriverMarkerHandle {
  const root = document.createElement('div');
  root.style.position = 'relative';
  root.style.display = 'flex';
  root.style.flexDirection = 'column';
  root.style.alignItems = 'center';
  root.style.pointerEvents = 'auto';

  const label = document.createElement('div');
  label.style.marginBottom = '4px';
  label.style.padding = '2px 8px';
  label.style.borderRadius = '9999px';
  label.style.background = '#0f172a';
  label.style.color = '#f8fafc';
  label.style.fontSize = '10px';
  label.style.fontWeight = '700';
  label.style.whiteSpace = 'nowrap';
  label.style.boxShadow = '0 4px 10px rgba(15, 23, 42, 0.32)';
  label.style.border = '1.5px solid #38bdf8';
  label.textContent = `Driver · ${driverName.split(' ')[0]}`;

  const puckContainer = document.createElement('div');
  puckContainer.style.position = 'relative';
  puckContainer.style.width = '38px';
  puckContainer.style.height = '38px';
  puckContainer.style.display = 'flex';
  puckContainer.style.alignItems = 'center';
  puckContainer.style.justifyContent = 'center';

  const pulseRing = document.createElement('div');
  pulseRing.className = 'gmp-driver-pulse-ring';
  pulseRing.style.position = 'absolute';
  pulseRing.style.inset = '0';
  pulseRing.style.borderRadius = '50%';
  pulseRing.style.background = 'rgba(14, 165, 233, 0.35)';

  const rotatableCar = document.createElement('div');
  rotatableCar.style.position = 'relative';
  rotatableCar.style.width = '32px';
  rotatableCar.style.height = '32px';
  rotatableCar.style.borderRadius = '50%';
  rotatableCar.style.background = '#0284c7';
  rotatableCar.style.border = '2.5px solid #ffffff';
  rotatableCar.style.boxShadow = '0 4px 14px rgba(2, 132, 199, 0.55)';
  rotatableCar.style.display = 'flex';
  rotatableCar.style.alignItems = 'center';
  rotatableCar.style.justifyContent = 'center';
  rotatableCar.style.transition = 'transform 80ms linear';

  // Directional navigation arrow pointing up (0 deg = North)
  const navIcon = createSvgIcon(
    '0 0 24 24',
    18,
    18,
    'M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z',
    '#ffffff',
  );
  rotatableCar.appendChild(navIcon);

  puckContainer.appendChild(pulseRing);
  puckContainer.appendChild(rotatableCar);

  root.appendChild(label);
  root.appendChild(puckContainer);

  return {
    root,
    rotatableCar,
    badgeText: label,
  };
}

function truncateLabel(value: string, maxLen: number): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, maxLen - 1)}…`;
}
