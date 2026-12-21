import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Camera, ExternalLink, MapPin } from 'lucide-react';
import type { PlaceCardItem } from '../types/itinerary';

interface StreetViewPanelProps {
  selectedPlace: PlaceCardItem | null;
  innerMap: google.maps.Map | null;
}

type StreetViewStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

export function StreetViewPanel({ selectedPlace, innerMap }: StreetViewPanelProps) {
  const panoContainerRef = useRef<HTMLDivElement>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const serviceRef = useRef<google.maps.StreetViewService | null>(null);

  const [status, setStatus] = useState<StreetViewStatus>('idle');
  const [panoDescription, setPanoDescription] = useState<string>('');

  const { StreetViewPanorama, StreetViewService } = useMapsLibrary('streetView');
  const { spherical } = useMapsLibrary('geometry');

  // Initialize StreetViewPanorama once container and library are available
  useEffect(() => {
    const container = panoContainerRef.current;
    if (!container) return;

    if (!panoramaRef.current) {
      panoramaRef.current = new StreetViewPanorama(container, {
        addressControl: false,
        fullscreenControl: true,
        linksControl: true,
        panControl: true,
        enableCloseButton: false,
        motionTracking: false,
        visible: false,
      });
    }

    if (!serviceRef.current) {
      serviceRef.current = new StreetViewService();
    }

    if (innerMap && panoramaRef.current) {
      innerMap.setStreetView(panoramaRef.current);
    }
  }, [StreetViewPanorama, StreetViewService, innerMap]);

  const placeKey = selectedPlace
    ? `${selectedPlace.id}:${selectedPlace.location.lat}:${selectedPlace.location.lng}`
    : '';

  useEffect(() => {
    if (!selectedPlace || !serviceRef.current || !panoramaRef.current) {
      setStatus('idle');
      return;
    }

    let cancelled = false;
    setStatus('loading');
    setPanoDescription('');

    const targetLoc = selectedPlace.location;
    const svService = serviceRef.current;
    const pano = panoramaRef.current;

    const applyPanoData = (data: google.maps.StreetViewPanoramaData) => {
      if (cancelled) return;
      const panoId = data.location?.pano;
      if (!panoId) {
        pano.setVisible(false);
        setStatus('unavailable');
        return;
      }

      let heading = 0;
      if (data.location?.latLng) {
        heading = spherical.computeHeading(data.location.latLng, targetLoc);
      }

      pano.setPano(panoId);
      pano.setPov({ heading, pitch: 5 });
      pano.setVisible(true);
      setPanoDescription(data.location?.description ?? '');
      setStatus('ready');
    };

    svService
      .getPanorama({
        location: targetLoc,
        radius: 150,
        preference: google.maps.StreetViewPreference.NEAREST,
        source: google.maps.StreetViewSource.OUTDOOR,
      })
      .then((res) => applyPanoData(res.data))
      .catch(() => {
        if (cancelled) return;
        // Retry with DEFAULT source if outdoor imagery was not found within 150m
        svService
          .getPanorama({
            location: targetLoc,
            radius: 250,
            preference: google.maps.StreetViewPreference.NEAREST,
            source: google.maps.StreetViewSource.DEFAULT,
          })
          .then((res) => applyPanoData(res.data))
          .catch(() => {
            if (cancelled) return;
            pano.setVisible(false);
            setStatus('unavailable');
          });
      });

    return () => {
      cancelled = true;
    };
  }, [placeKey, selectedPlace, spherical]);

  return (
    <section
      className="street-view-panel"
      data-testid="street-view-panel"
      aria-label="Street View Preview"
    >
      <div className="sv-header">
        <div className="sv-title-group">
          <Camera size={15} className="sv-icon" />
          <span className="sv-label">Street View Preview</span>
          {selectedPlace && (
            <strong className="sv-place-name">· {selectedPlace.displayName}</strong>
          )}
        </div>
        <div className="sv-status-group">
          {status === 'ready' && (
            <span className="sv-status-badge is-ready">
              {panoDescription ? `360° · ${panoDescription}` : '360° Panorama Ready'}
            </span>
          )}
          {status === 'loading' && (
            <span className="sv-status-badge">Locating panorama...</span>
          )}
          {status === 'unavailable' && (
            <span className="sv-status-badge is-muted">
              No Street View within 250m
            </span>
          )}
          {selectedPlace?.googleMapsURI && (
            <a
              href={selectedPlace.googleMapsURI}
              target="_blank"
              rel="noopener noreferrer"
              className="sv-external-link"
            >
              <span>Maps</span>
              <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>

      <div className="sv-body">
        <div
          ref={panoContainerRef}
          className={`sv-pano-canvas ${status === 'ready' ? 'is-visible' : 'is-hidden'}`}
        />

        {status !== 'ready' && (
          <div className="sv-fallback">
            {selectedPlace ? (
              <div className="sv-fallback-content">
                {selectedPlace.photoUri && (
                  <img
                    src={selectedPlace.photoUri}
                    alt={selectedPlace.displayName}
                    className="sv-fallback-photo"
                  />
                )}
                <div className="sv-fallback-meta">
                  <strong>{selectedPlace.displayName}</strong>
                  <span>{selectedPlace.formattedAddress}</span>
                  <small>
                    <MapPin size={12} />
                    {selectedPlace.location.lat.toFixed(4)},{' '}
                    {selectedPlace.location.lng.toFixed(4)}
                  </small>
                </div>
              </div>
            ) : (
              <p className="sv-empty-copy">
                Select any itinerary stop, attraction, or hotel to preview its 360° Street View.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
