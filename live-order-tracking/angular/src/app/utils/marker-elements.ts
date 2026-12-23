const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgIcon(pathData: string, viewBox = '0 0 24 24'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', pathData);
  svg.appendChild(path);
  return svg;
}

export function createKitchenMarkerContent(): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'gmp-pin gmp-pin-kitchen';

  const iconBox = document.createElement('span');
  iconBox.className = 'gmp-pin-icon';
  iconBox.appendChild(
    createSvgIcon('M3 9l9-6 9 6v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'),
  );

  const label = document.createElement('span');
  label.className = 'gmp-pin-label';
  label.textContent = 'Kitchen Hub';

  wrapper.append(iconBox, label);
  return wrapper;
}

export function createCustomerMarkerContent(eligible: boolean): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = eligible
    ? 'gmp-pin gmp-pin-customer'
    : 'gmp-pin gmp-pin-customer gmp-pin-ineligible';

  const iconBox = document.createElement('span');
  iconBox.className = 'gmp-pin-icon';
  iconBox.appendChild(
    createSvgIcon('M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z'),
  );

  const label = document.createElement('span');
  label.className = 'gmp-pin-label';
  label.textContent = eligible ? 'Drop-off' : 'Out of Zone';

  wrapper.append(iconBox, label);
  return wrapper;
}

export function createCourierMarkerContent(): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'gmp-pin gmp-pin-courier';

  const pulse = document.createElement('span');
  pulse.className = 'gmp-pin-pulse';

  const badge = document.createElement('span');
  badge.className = 'gmp-pin-courier-core';
  badge.appendChild(
    createSvgIcon('M5 17H3V6a1 1 0 0 1 1-1h9v12m-4 0h6m4 0h2v-6l-3-4h-5v10'),
  );

  const label = document.createElement('span');
  label.className = 'gmp-pin-label';
  label.textContent = 'Courier';

  wrapper.append(pulse, badge, label);
  return wrapper;
}
