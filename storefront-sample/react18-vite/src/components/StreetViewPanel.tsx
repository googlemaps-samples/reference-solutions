import React, { useEffect, useRef, useState } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Compass } from 'lucide-react';
import type { LatLngPoint } from '../types/storefront';

interface StreetViewPanelProps {
  clinicLocation: LatLngPoint;
  clinicName: string;
}

export const StreetViewPanel: React.FC<StreetViewPanelProps> = ({
  clinicLocation,
  clinicName,
}) => {
  const map = useMap();
  const streetViewLibrary = useMapsLibrary('streetView');
  const geometryLibrary = useMapsLibrary('geometry');

  const panoHostRef = useRef<HTMLDivElement | null>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Locating Street View panorama at clinic entrance...'
  );

  const clinicLat = clinicLocation.lat;
  const clinicLng = clinicLocation.lng;

  useEffect(() => {
    if (!streetViewLibrary || !geometryLibrary || !panoHostRef.current) {
      return;
    }

    let cancelled = false;
    const host = panoHostRef.current;
    const service = new streetViewLibrary.StreetViewService();
    const targetLocation = { lat: clinicLat, lng: clinicLng };

    setStatusMessage('Locating Street View panorama at clinic entrance...');

    const loadPanorama = async () => {
      try {
        let response: google.maps.StreetViewResponse;
        try {
          response = await service.getPanorama({
            location: targetLocation,
            radius: 75,
            source: streetViewLibrary.StreetViewSource.OUTDOOR,
          });
        } catch {
          response = await service.getPanorama({
            location: targetLocation,
            radius: 120,
          });
        }

        if (cancelled || !response.data.location?.pano) {
          return;
        }

        const panoLocation = response.data.location.latLng;
        const heading = panoLocation
          ? geometryLibrary.spherical.computeHeading(panoLocation, targetLocation)
          : 0;

        if (!panoramaRef.current) {
          panoramaRef.current = new streetViewLibrary.StreetViewPanorama(host, {
            pano: response.data.location.pano,
            pov: { heading, pitch: 8 },
            zoom: 1,
            addressControl: true,
            linksControl: true,
            panControl: true,
            enableCloseButton: false,
            visible: true,
          });
        } else {
          panoramaRef.current.setPano(response.data.location.pano);
          panoramaRef.current.setPov({ heading, pitch: 8 });
          panoramaRef.current.setVisible(true);
        }

        if (map && panoramaRef.current) {
          map.setStreetView(panoramaRef.current);
        }

        setStatusMessage(null);
      } catch {
        if (!cancelled) {
          setStatusMessage(
            'Street View imagery is unavailable for this exact entrance coordinate.'
          );
        }
      }
    };

    void loadPanorama();

    return () => {
      cancelled = true;
      if (map) {
        map.setStreetView(null);
      }
      if (panoramaRef.current) {
        panoramaRef.current.setVisible(false);
        panoramaRef.current = null;
      }
    };
  }, [map, streetViewLibrary, geometryLibrary, clinicLat, clinicLng]);

  return (
    <div className="street-view-pane" data-testid="street-view-container">
      <div className="street-view-badge">
        <Compass size={14} />
        <span>Street View Entrance · {clinicName}</span>
      </div>
      <div ref={panoHostRef} className="street-view-canvas" />
      {statusMessage ? (
        <div className="street-view-status">
          <span>{statusMessage}</span>
        </div>
      ) : null}
    </div>
  );
};
