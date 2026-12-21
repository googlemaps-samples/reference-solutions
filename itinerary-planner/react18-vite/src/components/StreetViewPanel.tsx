import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Eye, MapPin, RotateCcw } from 'lucide-react';
import type { PlaceItem } from '../types/itinerary';

interface StreetViewPanelProps {
  inspectedPlace: PlaceItem | null;
  fallbackLocation: { lat: number; lng: number; name: string };
  hasApiKey: boolean;
  onFocusOnMap?: (place: PlaceItem) => void;
}

type StreetViewStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

export function StreetViewPanel({
  inspectedPlace,
  fallbackLocation,
  hasApiKey,
  onFocusOnMap
}: StreetViewPanelProps) {
  const streetViewLib = useMapsLibrary('streetView');
  const panoHostRef = useRef<HTMLDivElement | null>(null);
  const panoInstanceRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const svServiceRef = useRef<google.maps.StreetViewService | null>(null);

  const [status, setStatus] = useState<StreetViewStatus>('idle');
  const [panoDescription, setPanoDescription] = useState<string>('');
  const [reloadTick, setReloadTick] = useState<number>(0);

  const targetLocation = inspectedPlace?.location ?? {
    lat: fallbackLocation.lat,
    lng: fallbackLocation.lng
  };
  const targetTitle = inspectedPlace?.displayName ?? fallbackLocation.name;
  const targetAddress = inspectedPlace?.formattedAddress ?? '';
  const targetLat = targetLocation.lat;
  const targetLng = targetLocation.lng;

  useEffect(() => {
    if (!hasApiKey || !streetViewLib || !panoHostRef.current) {
      return;
    }

    if (!panoInstanceRef.current) {
      panoInstanceRef.current = new streetViewLib.StreetViewPanorama(
        panoHostRef.current,
        {
          addressControl: false,
          linksControl: true,
          panControl: true,
          zoomControl: true,
          enableCloseButton: false,
          fullscreenControl: true,
          motionTracking: false,
          motionTrackingControl: false,
          visible: false
        }
      );
    }

    if (!svServiceRef.current) {
      svServiceRef.current = new streetViewLib.StreetViewService();
    }
  }, [hasApiKey, streetViewLib]);

  useEffect(() => {
    if (!hasApiKey || !streetViewLib || !svServiceRef.current || !panoInstanceRef.current) {
      return;
    }

    let cancelled = false;
    setStatus('loading');
    setPanoDescription('');

    const service = svServiceRef.current;
    const panorama = panoInstanceRef.current;
    const location = { lat: targetLat, lng: targetLng };

    const applyPanorama = (data: google.maps.StreetViewPanoramaData) => {
      if (cancelled || !data.location?.pano) {
        return;
      }
      panorama.setPano(data.location.pano);
      panorama.setPov({ heading: 25, pitch: 4 });
      panorama.setVisible(true);
      setPanoDescription(data.location.description ?? '');
      setStatus('ready');
    };

    service
      .getPanorama({
        location,
        radius: 150,
        source: streetViewLib.StreetViewSource.OUTDOOR
      })
      .then(({ data }) => applyPanorama(data))
      .catch(() => {
        if (cancelled) return;
        // Retry with wider radius and default source if immediate outdoor pano not found
        service
          .getPanorama({
            location,
            radius: 650,
            source: streetViewLib.StreetViewSource.DEFAULT
          })
          .then(({ data }) => applyPanorama(data))
          .catch(() => {
            if (cancelled) return;
            panorama.setVisible(false);
            setStatus('unavailable');
          });
      });

    return () => {
      cancelled = true;
    };
  }, [hasApiKey, streetViewLib, targetLat, targetLng, reloadTick]);

  return (
    <section
      className="street-view-panel"
      data-testid="street-view-panel"
      aria-label="Street View Preview"
    >
      <div className="sv-header">
        <div className="sv-title-group">
          <span className="sv-badge">
            <Eye size={13} aria-hidden="true" />
            <span>Street View</span>
          </span>
          <strong className="sv-place-name">{targetTitle}</strong>
          {targetAddress && (
            <span className="sv-place-address">{targetAddress}</span>
          )}
        </div>

        <div className="sv-actions">
          {panoDescription && status === 'ready' && (
            <span className="sv-pano-label" title={panoDescription}>
              {panoDescription}
            </span>
          )}
          {inspectedPlace && onFocusOnMap && (
            <button
              type="button"
              className="sv-btn"
              onClick={() => onFocusOnMap(inspectedPlace)}
              title="Center map on this place"
            >
              <MapPin size={13} aria-hidden="true" />
              <span>Locate</span>
            </button>
          )}
          <button
            type="button"
            className="sv-btn"
            onClick={() => setReloadTick((t) => t + 1)}
            title="Reset Street View angle"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="sv-body">
        <div ref={panoHostRef} className="sv-canvas" />
        {!hasApiKey && (
          <div className="sv-overlay-msg">
            Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
            <code>.env.local</code> to load interactive Street View imagery.
          </div>
        )}
        {hasApiKey && status === 'loading' && (
          <div className="sv-overlay-msg sv-overlay-subtle">
            Finding nearest Street View panorama...
          </div>
        )}
        {hasApiKey && status === 'unavailable' && (
          <div className="sv-overlay-msg">
            No Street View panorama available near {targetTitle}. Try selecting
            another stop or landmark.
          </div>
        )}
      </div>
    </section>
  );
}
