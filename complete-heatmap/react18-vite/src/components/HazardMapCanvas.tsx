import { useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { DeckHeatmapOverlay } from './DeckHeatmapOverlay';
import { EvacuationRouteLayer } from './EvacuationRouteLayer';
import { FloodZonePolygons } from './FloodZonePolygons';
import { MIAMI_CENTER, MIAMI_DEFAULT_ZOOM } from '../data/miamiHazards';
import type {
  DraftIncidentEnrichment,
  EmergencyShelter,
  EvacuationRouteState,
  FloodHazardZone,
  HazardIncident,
  InfoWindowTarget,
} from '../types/hazard';

interface HazardMapCanvasProps {
  hasMapsKey: boolean;
  incidents: HazardIncident[];
  floodZones: FloodHazardZone[];
  shelters: EmergencyShelter[];
  selectedShelterId: string | null;
  draftIncident: DraftIncidentEnrichment | null;
  activeRoute: EvacuationRouteState | null;
  showHeatmap: boolean;
  showPolygons: boolean;
  polygonLookupRef: React.MutableRefObject<Record<string, google.maps.Polygon>>;
  infoTarget: InfoWindowTarget | null;
  onSetInfoTarget: (target: InfoWindowTarget | null) => void;
  onMapPointClick: (latLng: google.maps.LatLngLiteral) => void;
  onPolygonClick: (zone: FloodHazardZone, position: google.maps.LatLngLiteral) => void;
  onSelectShelter: (shelter: EmergencyShelter) => void;
}

export function HazardMapCanvas({
  hasMapsKey,
  incidents,
  floodZones,
  shelters,
  selectedShelterId,
  draftIncident,
  activeRoute,
  showHeatmap,
  showPolygons,
  polygonLookupRef,
  infoTarget,
  onSetInfoTarget,
  onMapPointClick,
  onPolygonClick,
  onSelectShelter,
}: HazardMapCanvasProps) {
  const [heatmapMode, setHeatmapMode] = useState<'webgl2' | 'fallback'>('webgl2');

  const handleMapClick = (event: MapMouseEvent) => {
    const latLng = event.detail.latLng;
    if (!latLng) return;
    onMapPointClick({ lat: latLng.lat, lng: latLng.lng });
  };

  const userSubmittedIncidents = incidents.filter((inc) => inc.isUserSubmitted);

  const infoPosition =
    infoTarget?.kind === 'shelter'
      ? infoTarget.shelter.location
      : infoTarget?.kind === 'incident'
        ? { lat: infoTarget.incident.lat, lng: infoTarget.incident.lng }
        : infoTarget?.kind === 'zone'
          ? infoTarget.position
          : null;

  return (
    <main id="map-container" data-testid="map-container" className="map-pane">
      {!hasMapsKey ? (
        <div className="missing-key-overlay">
          <div className="missing-key-card">
            <h2>Google Maps API Key Required</h2>
            <p>
              Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> to load the
              interactive Miami map, deck.gl HeatmapLayer, Places API (New), Routes API, Geocoding,
              Elevation, and Weather services.
            </p>
            <a
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noreferrer"
              className="primary-cta-btn"
            >
              Get Free Maps Demo Key
            </a>
          </div>
        </div>
      ) : (
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
          defaultCenter={MIAMI_CENTER}
          defaultZoom={MIAMI_DEFAULT_ZOOM}
          gestureHandling="greedy"
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={false}
          clickableIcons={false}
          onClick={handleMapClick}
          className="google-map-fill"
        >
          <DeckHeatmapOverlay
            incidents={incidents}
            visible={showHeatmap}
            onRenderModeChange={setHeatmapMode}
          />

          <FloodZonePolygons
            zones={floodZones}
            visible={showPolygons}
            polygonLookupRef={polygonLookupRef}
            onPolygonClick={onPolygonClick}
          />

          <EvacuationRouteLayer route={activeRoute} />

          {/* Nearby Emergency Shelters (Hospitals & Community Centers) */}
          {shelters.map((shelter) => {
            const isSelected = shelter.id === selectedShelterId;
            const isHospital = shelter.category === 'Hospital';
            return (
              <AdvancedMarker
                key={shelter.id}
                position={shelter.location}
                title={shelter.name}
                zIndex={isSelected ? 30 : 20}
                onClick={() => {
                  onSetInfoTarget({ kind: 'shelter', shelter });
                  onSelectShelter(shelter);
                }}
              >
                <Pin
                  background={isSelected ? '#0f766e' : isHospital ? '#0284c7' : '#2563eb'}
                  borderColor="#ffffff"
                  glyphColor="#ffffff"
                  glyphText={isHospital ? 'H' : 'S'}
                  scale={isSelected ? 1.25 : 1.05}
                />
              </AdvancedMarker>
            );
          })}

          {/* User-submitted civic hazard incidents */}
          {userSubmittedIncidents.map((inc) => (
            <AdvancedMarker
              key={inc.id}
              position={{ lat: inc.lat, lng: inc.lng }}
              title={inc.label}
              zIndex={24}
              onClick={() => onSetInfoTarget({ kind: 'incident', incident: inc })}
            >
              <Pin
                background="#ea580c"
                borderColor="#ffffff"
                glyphColor="#ffffff"
                glyphText="R"
                scale={1.0}
              />
            </AdvancedMarker>
          ))}

          {/* Active clicked draft pin */}
          {draftIncident && (
            <AdvancedMarker
              position={{ lat: draftIncident.lat, lng: draftIncident.lng }}
              title="Selected Incident Location"
              zIndex={35}
            >
              <Pin
                background="#dc2626"
                borderColor="#fef2f2"
                glyphColor="#ffffff"
                glyphText="!"
                scale={1.2}
              />
            </AdvancedMarker>
          )}

          {/* Safe perimeter bypass via-waypoint marker */}
          {activeRoute?.bypassWaypointUsed && activeRoute.avoidedFloodZones && (
            <AdvancedMarker
              position={activeRoute.bypassWaypointUsed}
              title="Safe Flood-Bypass Perimeter Waypoint"
              zIndex={25}
            >
              <Pin
                background="#0d9488"
                borderColor="#ffffff"
                glyphColor="#ffffff"
                glyphText="B"
                scale={0.9}
              />
            </AdvancedMarker>
          )}

          {/* Active InfoWindow */}
          {infoTarget && infoPosition && (
            <InfoWindow
              position={infoPosition}
              onCloseClick={() => onSetInfoTarget(null)}
            >
              <div className="map-infowindow">
                {infoTarget.kind === 'shelter' && (
                  <>
                    <span className="iw-badge is-shelter">{infoTarget.shelter.category}</span>
                    <h3>{infoTarget.shelter.name}</h3>
                    <p>{infoTarget.shelter.formattedAddress}</p>
                    {infoTarget.shelter.rating !== null && (
                      <p className="iw-meta">
                        Rating: {infoTarget.shelter.rating.toFixed(1)} ★ (
                        {infoTarget.shelter.userRatingCount ?? 0} reviews)
                      </p>
                    )}
                  </>
                )}

                {infoTarget.kind === 'incident' && (
                  <>
                    <span className="iw-badge is-incident">Citizen Report</span>
                    <h3>{infoTarget.incident.label}</h3>
                    {infoTarget.incident.address && <p>{infoTarget.incident.address}</p>}
                    <p className="iw-meta">
                      {infoTarget.incident.elevationMeters !== null &&
                      infoTarget.incident.elevationMeters !== undefined
                        ? `Elevation: ${infoTarget.incident.elevationMeters.toFixed(2)} m · `
                        : ''}
                      {infoTarget.incident.weatherSummary ?? infoTarget.incident.reportedAt}
                    </p>
                  </>
                )}

                {infoTarget.kind === 'zone' && (
                  <>
                    <span className="iw-badge is-zone">{infoTarget.zone.severity} FLOOD ZONE</span>
                    <h3>{infoTarget.zone.name}</h3>
                    <p>{infoTarget.zone.advisory}</p>
                    <p className="iw-meta">Est. Depth: {infoTarget.zone.surgeDepthEstimate}</p>
                  </>
                )}
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      )}

      {/* Compact Bottom-Left Map Legend & Civic Planning Disclaimer */}
      <div className="map-legend-card" aria-label="Map Legend">
        <div className="legend-header">
          <strong>Hazard &amp; Shelter Legend</strong>
          <span className="engine-pill">
            {heatmapMode === 'webgl2' ? 'deck.gl WebGL2' : 'Heatmap Fallback'}
          </span>
        </div>

        <div className="legend-items">
          <div className="legend-item">
            <span className="swatch swatch-heat" />
            <span>Incident Density (HeatmapLayer)</span>
          </div>
          <div className="legend-item">
            <span className="swatch swatch-flood" />
            <span>Active Flood-Hazard Polygons</span>
          </div>
          <div className="legend-item">
            <span className="swatch swatch-shelter" />
            <span>Hospitals (H) &amp; Shelters (S)</span>
          </div>
          <div className="legend-item">
            <span className="swatch swatch-route" />
            <span>Safe Evacuation Bypass Route</span>
          </div>
        </div>

        <p className="civic-disclaimer">
          Civic planning tool only. During active emergencies, follow official Miami-Dade Emergency
          Management evacuation orders.
        </p>
      </div>
    </main>
  );
}
