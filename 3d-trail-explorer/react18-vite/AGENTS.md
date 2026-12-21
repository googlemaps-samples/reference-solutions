# Agent Guidelines — `react18-vite` (Lake Tahoe 3D Trail Explorer)

This standalone workspace implements **Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route** using **React 18.3 + Vite + TypeScript + `@vis.gl/react-google-maps` (`@vis.gl/react-google-maps/3d`)**.

## Modern Google Maps Platform APIs in Use

- **3D Map & Terrain:** `Map3DElement` (`<Map3D>` / `<gmp-map-3d>`) with `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `mode: 'HYBRID' | 'SATELLITE'`, `flyCameraTo`, and `flyCameraAround`.
- **3D Route & Markers:** `Polyline3DElement` (`<Polyline3D>` using `path`, `strokeColor="rgb(255, 0, 0)"`, `altitudeMode="RELATIVE_TO_GROUND"`, `extruded={true}`), `Marker3DInteractiveElement` (`<Marker3D onClick={...}>`), `PinElement` (`<Pin glyphText={...} />`), and `PopoverElement` (`<Popover>`).
- **Elevation:** `ElevationService.getElevationAlongPath` and `ElevationService.getElevationForLocations` via `useMapsLibrary('elevation')`.
- **Places (New):** `PlaceAutocompleteElement` (imperatively mounted in `useEffect` listening to `gmp-select` + `event.placePrediction.toPlace()` + `place.fetchFields()`), and `Place.searchByText` via `useMapsLibrary('places')`.

## Key Implementation Files

- [src/App.tsx](./src/App.tsx) — `<APIProvider>`, Elevation API sampling, initial seed `Place.searchByText`, camera tour state, and viewport-locked layout.
- [src/components/TrailMap3D.tsx](./src/components/TrailMap3D.tsx) — `<Map3D>`, `<Polyline3D>`, interactive `<Marker3D>` + `<Pin>`, `<Popover>`, and `data-testid="gmp-map-3d"` bridge.
- [src/components/HeaderBar.tsx](./src/components/HeaderBar.tsx) — Landmark text search form, imperative `PlaceAutocompleteElement` host, and live camera telemetry badge.
- [src/components/ChapterTourPanel.tsx](./src/components/ChapterTourPanel.tsx) — 5 guided camera chapter presets, Auto-Play toggle, Orbit View, Reset, and Hybrid/Satellite mode toggle.
- [src/components/ElevationProfileChart.tsx](./src/components/ElevationProfileChart.tsx) — Interactive SVG elevation profile chart and trail distance/climb/descent summary.
- [src/components/SelectedViewpointCard.tsx](./src/components/SelectedViewpointCard.tsx) — Live Places API (New) and Elevation API viewpoint detail card.
- [src/data/tahoeTrail.ts](./src/data/tahoeTrail.ts) — Lake Tahoe Emerald Bay trail coordinates, chapter camera presets, and haversine/elevation metric helpers.
- [src/styles/app.css](./src/styles/app.css) — Viewport-locked dark-slate styling (`height: 100vh; overflow: hidden`) and responsive mobile layout.

## Strict Zero-Deprecation & Security Rules

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs:**
   - Do NOT use `google.maps.Marker`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `PinElement.element`, `PinElement.glyph`, `Polyline3DElement.coordinates`, or `gmp-placeselect`.
   - Do NOT pass `mapId="DEMO_MAP_ID"` to `<Map3D>` / `<gmp-map-3d>`.
   - Do NOT install `@googlemaps/react` (requires React 19+), `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library`.
2. **React 18 Pinning & Web Component Mounting:**
   - Keep `react` and `react-dom` pinned to `^18.3.1`.
   - Keep `PlaceAutocompleteElement` imperatively mounted via `useRef` + `useEffect` so complex object properties (`locationBias`, `internalUsageAttributionIds`) and `gmp-select` attach directly to the DOM node.
3. **Security & Compliance:**
   - Read the API key exclusively from `import.meta.env.VITE_GOOGLE_MAPS_API_KEY`; never hardcode keys or commit `.env.local`.
   - Never call `places.googleapis.com` or `maps.googleapis.com` REST endpoints directly from browser `fetch()`.
   - Preserve `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` and `127.0.0.1` server binding in `vite.config.ts`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `3d-trail-explorer` — Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route (Advanced Spatial Analytics & 3D)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `elevation`, `maps3d`, `marker`, `places`
- **Geo Libraries:** None

### Key Implementation Files

- **Places, Routes & Geo Services:** [`src/App.tsx`](./src/App.tsx), [`src/components/HeaderBar.tsx`](./src/components/HeaderBar.tsx)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx), [`vite.config.ts`](./vite.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx vite preview --host 127.0.0.1 --port 4179 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
