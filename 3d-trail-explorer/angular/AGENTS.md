# Coding Agent Guidelines — Angular 3D Trail Explorer

## Modern Google Maps Platform APIs Used

This standalone Angular 22 application uses strictly modern, non-deprecated Google Maps Platform APIs:

- **Maps JS Loader (`@googlemaps/js-api-loader` v2.1.3+):** `setOptions()` + `importLibrary('maps3d' | 'maps' | 'marker' | 'places' | 'elevation')`.
- **Photorealistic 3D Maps (`maps3d` library):**
  - `Map3DElement` (`<gmp-map-3d>`) with `mode="HYBRID"` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']` (`internal-usage-attribution-ids="gmp_git_agentsamples_v1.0.0"`).
  - `Polyline3DElement` using `path` (NEVER deprecated `coordinates`), `strokeColor: 'rgb(255, 0, 0)'`, `altitudeMode: 'RELATIVE_TO_GROUND'`, and `extruded: true`.
  - `Marker3DInteractiveElement` and `PopoverElement` listening to `gmp-click`.
  - Smooth camera flight via `map3d.flyCameraTo({ endCamera, durationMillis })`.
- **2D Map Mode (`@angular/google-maps` v22+):** `GoogleMap`, `MapAdvancedMarker` (using `AdvancedMarkerElement` with `mapId: 'DEMO_MAP_ID'`), and `MapPolyline`.
- **Marker Library:** `PinElement` configured directly with `glyphText`, `background`, `borderColor`, and `glyphColor`.
- **Places API (New):** `PlaceAutocompleteElement` listening to `gmp-select` (`event.placePrediction.toPlace()` -> `place.fetchFields()`), plus `Place.searchByText()` with explicit `fields` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Elevation API:** `ElevationService.getElevationAlongPath()` and `ElevationService.getElevationForLocations()`.

## Key Implementation Files

- [`package.json`](package.json) — Dependencies (`@angular/*` `^22.3.4`, `@googlemaps/js-api-loader` `^2.1.3`, `@types/google.maps` `^3.67.1`)
- [`serve-dist.mjs`](serve-dist.mjs) — Local static server (`127.0.0.1`) serving Angular `dist/` and runtime `/env-config.js` from `.env`
- [`src/app/trail-data.ts`](src/app/trail-data.ts) — Lake Tahoe coordinates, tour chapters, and `ATTRIBUTION_ID`
- [`src/app/services/maps-loader.service.ts`](src/app/services/maps-loader.service.ts) — Maps JS API loader, Elevation API, and Places API (New) service
- [`src/app/components/elevation-profile/elevation-profile.component.ts`](src/app/components/elevation-profile/elevation-profile.component.ts) — Interactive SVG elevation chart component
- [`src/app/app.component.ts`](src/app/app.component.ts) — Standalone root component orchestrating `<gmp-map-3d>`, markers, camera flights, and Places search
- [`src/app/app.component.html`](src/app/app.component.html) — Viewport-locked UI shell and map stage
- [`src/app/app.component.css`](src/app/app.component.css) — Dark-slate split-screen styles

## Mandatory Rules for Future Agents

1. **NEVER** reintroduce deprecated Google Maps Platform APIs:
   - No `google.maps.Marker` or `<map-marker>` — use `Marker3DInteractiveElement` (3D) or `MapAdvancedMarker` / `AdvancedMarkerElement` (2D).
   - No `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or `gmp-placeselect` — use `PlaceAutocompleteElement` (`gmp-select`), `Place.searchByText`, `Place.searchNearby`, or `AutocompleteSuggestion`.
   - No `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — use `Route.computeRoutes` or Routes API v2.
   - No `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - No `@googlemaps/js-api-loader` v1 `new Loader(...).load()` — always use `setOptions()` + `importLibrary()`.
   - No `PinElement.element`, `PinElement.glyph`, or `Polyline3DElement.coordinates`.
   - No banned wrapper packages (`@react-google-maps/api`, `google-map-react`, `@googlemaps/extended-component-library`).
2. **NEVER** hardcode API keys in source files or `.env.example`. Always load `GOOGLE_MAPS_API_KEY` at runtime via `/env-config.js`.
3. **NEVER** hallucinate or hardcode place ratings, reviews, or opening hours—always fetch live data via Places API (New).
4. **ALWAYS** preserve `gmp_git_agentsamples_v1.0.0` attribution IDs and `127.0.0.1` loopback binding in `serve-dist.mjs`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `3d-trail-explorer` — Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route (Advanced Spatial Analytics & 3D)
- **Framework:** `angular` (Angular Standalone Components + TypeScript (@angular/google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `elevation`, `maps`, `maps3d`, `marker`, `places`
- **Geo Libraries:** None
- **Run Note:** Run `npm run build && node serve-dist.mjs --host 127.0.0.1 --port 4176` (`serve-dist.mjs` injects `/env-config.js` from `.env`; plain `ng serve` uses an empty stub).

### Key Implementation Files

- **Map & Markers:** [`src/app/app.component.html`](./src/app/app.component.html), [`src/app/app.component.ts`](./src/app/app.component.ts)
- **Places, Routes & Geo Services:** [`src/app/app.component.ts`](./src/app/app.component.ts), [`src/app/services/maps-loader.service.ts`](./src/app/services/maps-loader.service.ts)
- **App Entry & Config:** [`serve-dist.mjs`](./serve-dist.mjs), [`src/app/app.component.ts`](./src/app/app.component.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit && node --check serve-dist.mjs
# Build
npm run build
# Serve (loopback 127.0.0.1)
node serve-dist.mjs --host 127.0.0.1 --port 4176
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
