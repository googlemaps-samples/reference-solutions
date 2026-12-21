import { HazardMapCanvas } from './HazardMapCanvas';
import { HeaderBar } from './HeaderBar';
import { IncidentReportCard } from './IncidentReportCard';
import { RouteSummaryCard } from './RouteSummaryCard';
import { ShelterListCard } from './ShelterListCard';
import type {
  DraftIncidentEnrichment,
  EmergencyShelter,
  EvacuationRouteState,
  FloodHazardZone,
  HazardIncident,
  HazardIncidentType,
  InfoWindowTarget,
  WeatherSnapshot,
} from '../types/hazard';

interface DashboardLayoutProps {
  hasMapsKey: boolean;
  miamiWeather: WeatherSnapshot | null;
  incidents: HazardIncident[];
  floodZones: FloodHazardZone[];
  shelters: EmergencyShelter[];
  selectedShelterId: string | null;
  draftIncident: DraftIncidentEnrichment | null;
  selectedIncidentType: HazardIncidentType;
  lastSubmittedLabel: string | null;
  activeRoute: EvacuationRouteState | null;
  showHeatmap: boolean;
  showPolygons: boolean;
  avoidFlood: boolean;
  searchQuery: string;
  loadingShelters: boolean;
  placesError: string | null;
  findingShelter: boolean;
  mobileSidebarOpen: boolean;
  polygonLookupRef: React.MutableRefObject<Record<string, google.maps.Polygon>>;
  infoTarget: InfoWindowTarget | null;
  onToggleHeatmap: () => void;
  onTogglePolygons: () => void;
  onToggleAvoidFlood: () => void;
  onToggleMobileSidebar: () => void;
  onSelectIncidentType: (type: HazardIncidentType) => void;
  onSubmitIncidentReport: () => void;
  onSearchQueryChange: (val: string) => void;
  onSearchShelters: () => void;
  onFindSafeShelter: () => void;
  onSelectShelterAndRoute: (shelter: EmergencyShelter) => void;
  onAutocompletePlaceSelected: (shelter: EmergencyShelter) => void;
  onMapPointClick: (latLng: google.maps.LatLngLiteral) => void;
  onPolygonClick: (zone: FloodHazardZone, position: google.maps.LatLngLiteral) => void;
  onSetInfoTarget: (target: InfoWindowTarget | null) => void;
}

export function DashboardLayout({
  hasMapsKey,
  miamiWeather,
  incidents,
  floodZones,
  shelters,
  selectedShelterId,
  draftIncident,
  selectedIncidentType,
  lastSubmittedLabel,
  activeRoute,
  showHeatmap,
  showPolygons,
  avoidFlood,
  searchQuery,
  loadingShelters,
  placesError,
  findingShelter,
  mobileSidebarOpen,
  polygonLookupRef,
  infoTarget,
  onToggleHeatmap,
  onTogglePolygons,
  onToggleAvoidFlood,
  onToggleMobileSidebar,
  onSelectIncidentType,
  onSubmitIncidentReport,
  onSearchQueryChange,
  onSearchShelters,
  onFindSafeShelter,
  onSelectShelterAndRoute,
  onAutocompletePlaceSelected,
  onMapPointClick,
  onPolygonClick,
  onSetInfoTarget,
}: DashboardLayoutProps) {
  const userReportCount = incidents.filter((inc) => inc.isUserSubmitted).length;

  return (
    <div className="app-shell">
      <HeaderBar
        miamiWeather={miamiWeather}
        showHeatmap={showHeatmap}
        showPolygons={showPolygons}
        onToggleHeatmap={onToggleHeatmap}
        onTogglePolygons={onTogglePolygons}
        onFindSafeShelter={onFindSafeShelter}
        findingShelter={findingShelter}
        mobileSidebarOpen={mobileSidebarOpen}
        onToggleMobileSidebar={onToggleMobileSidebar}
      />

      <div className="split-workspace">
        <aside
          className={`control-sidebar ${mobileSidebarOpen ? 'is-mobile-open' : ''}`}
          aria-label="Civic Hazard & Shelter Controls"
        >
          <IncidentReportCard
            draft={draftIncident}
            selectedType={selectedIncidentType}
            onSelectType={onSelectIncidentType}
            onSubmitReport={onSubmitIncidentReport}
            userReportCount={userReportCount}
            lastSubmittedLabel={lastSubmittedLabel}
          />

          <RouteSummaryCard
            route={activeRoute}
            avoidFlood={avoidFlood}
            onToggleAvoidFlood={onToggleAvoidFlood}
          />

          <ShelterListCard
            shelters={shelters}
            selectedShelterId={selectedShelterId}
            searchQuery={searchQuery}
            onSearchQueryChange={onSearchQueryChange}
            onSearchSubmit={onSearchShelters}
            onSelectShelterAndRoute={onSelectShelterAndRoute}
            onAutocompletePlaceSelected={onAutocompletePlaceSelected}
            loadingShelters={loadingShelters}
            placesError={placesError}
            hasMapsKey={hasMapsKey}
          />
        </aside>

        <HazardMapCanvas
          hasMapsKey={hasMapsKey}
          incidents={incidents}
          floodZones={floodZones}
          shelters={shelters}
          selectedShelterId={selectedShelterId}
          draftIncident={draftIncident}
          activeRoute={activeRoute}
          showHeatmap={showHeatmap}
          showPolygons={showPolygons}
          polygonLookupRef={polygonLookupRef}
          infoTarget={infoTarget}
          onSetInfoTarget={onSetInfoTarget}
          onMapPointClick={onMapPointClick}
          onPolygonClick={onPolygonClick}
          onSelectShelter={onSelectShelterAndRoute}
        />
      </div>
    </div>
  );
}
