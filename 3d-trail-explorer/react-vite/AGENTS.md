# Coding Agent Guidelines — Lake Tahoe 3D Trail Explorer (`react-vite`)

This workspace is a standalone **React 19 + Vite + TypeScript (`@googlemaps/react`)** implementation of **Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route**.

## Modern Google Maps Platform APIs Used

Always preserve and extend the modern Google Maps Platform APIs configured in this codebase:

- **Loader & React 19 Integration (`@googlemaps/react`):**
  - Self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`
  - `<MapsLibraryLoader libraries={REQUIRED_LIBRARIES}>` inside `<MapsErrorBoundary>`
  - `useMapsLibrary('elevation')`, `useMapsLibrary('places')`, `useMapsLibrary('marker')`
- **Photorealistic 3D Maps (`maps3d` library):**
  - `<gmp-map-3d>` (`Map3DElement`) with `mode="HYBRID"`, `internalUsageAttributionIds={ATTRIBUTION_IDS}` (`['gmp_git_agentsamples_v1.0.0']`), camelCase JSX props, and imperative `flyCameraTo()` camera animations (do **not** pass `mapId` to `<gmp-map-3d>`)
  - `<gmp-polyline-3d>` (`Polyline3DElement`) with `strokeColor="rgb(255, 0, 0)"`, `altitudeMode="RELATIVE_TO_GROUND"`, `extruded`
  - `<gmp-marker-3d-interactive>` (`Marker3DInteractiveElement`) with `ongmp-click` and slotted `PinElement` (`glyphText`)
  - `<gmp-marker-3d>` (`Marker3DElement`) for non-interactive chart hover indicator
  - `<gmp-popover>` (`PopoverElement`) anchored to searched landmark markers
- **Places API (New) (`places` library):**
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace().fetchFields(...)`)
  - `Place.searchByText()` with targeted field masks (`id`, `displayName`, `formattedAddress`, `location`, `rating`, `userRatingCount`, `googleMapsURI`)
- **Elevation API (`elevation` library):**
  - `ElevationService.getElevationAlongPath()` and `ElevationService.getElevationForLocations()`

## Key Implementation Files

- [`src/App.tsx`](src/App.tsx) — Root `<MapsSetup>`, `<MapsErrorBoundary>`, `<MapsLibraryLoader>`, and missing-key guard
- [`src/components/TrailExplorerView.tsx`](src/components/TrailExplorerView.tsx) — `<gmp-map-3d>`, `<gmp-polyline-3d>`, tour choreography, and live API integration
- [`src/components/ViewpointMarker3D.tsx`](src/components/ViewpointMarker3D.tsx) — Interactive 3D marker wrapper with `PinElement` (`glyphText`)
- [`src/components/LandmarkSearchBar.tsx`](src/components/LandmarkSearchBar.tsx) — `<gmp-place-autocomplete>` + `Place.searchByText()` search bar
- [`src/components/ChapterTourPanel.tsx`](src/components/ChapterTourPanel.tsx) — Guided chapter tour buttons & Auto-Play toggle
- [`src/components/SelectedViewpointCard.tsx`](src/components/SelectedViewpointCard.tsx) — Live Places & Elevation details panel
- [`src/components/ElevationProfilePanel.tsx`](src/components/ElevationProfilePanel.tsx) — Interactive SVG elevation chart & trail metrics
- [`src/data/trailData.ts`](src/data/trailData.ts) — Lake Tahoe coordinates, chapter definitions, and module-level stable constants
- [`vite.config.ts`](vite.config.ts) — Vite config bound to `127.0.0.1` with `X-Content-Type-Options` and `X-Frame-Options` headers
- [`.env.example`](.env.example) — Documents `VITE_GOOGLE_MAPS_API_KEY`

## Strict Prohibition Rules for Future Agents

NEVER introduce any of the following deprecated, disabled, or banned APIs and patterns:

1. **Zero Deprecated Maps APIs:**
   - NEVER use `google.maps.Marker` (use `AdvancedMarkerElement` for 2D or `Marker3DElement` / `Marker3DInteractiveElement` for 3D).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement`, `AutocompleteSuggestion`, `Place.searchByText`, `Place.searchNearby`, `Place.fetchFields`).
   - NEVER listen to retired `gmp-placeselect` (use `gmp-select`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes()` or Routes API v2).
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - NEVER use `PinElement.element` or `PinElement.glyph` (pass `PinElement` directly via `replaceChildren()` and use `glyphText` / `glyphSrc`).
2. **Zero Banned Wrapper Packages:**
   - NEVER install or import `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
   - NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()`.
3. **React 19 & Custom Element Invariants:**
   - NEVER pass kebab-case props (such as `map-id` or `altitude-mode`) to `<gmp-*>` elements in TSX; always use camelCase props (`altitudeMode`, `internalUsageAttributionIds`).
   - NEVER pass inline object/array literals or un-memoized event handlers to `<gmp-*>` elements (prevents camera resets and listener thrashing).
   - NEVER call `googleapis.com` REST endpoints directly via browser `fetch()`.
   - NEVER hardcode API keys or hallucinate place ratings, hours, or elevation values.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `3d-trail-explorer` — Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route (Advanced Spatial Analytics & 3D)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `elevation`, `maps`, `maps3d`, `marker`, `places`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/TrailExplorerView.tsx`](./src/components/TrailExplorerView.tsx)
- **Places, Routes & Geo Services:** [`src/components/LandmarkSearchBar.tsx`](./src/components/LandmarkSearchBar.tsx), [`src/components/TrailExplorerView.tsx`](./src/components/TrailExplorerView.tsx)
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
npx vite preview --host 127.0.0.1 --port 4172 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
