import React, { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { PropertyListing } from '../types/realEstate';

interface StreetViewPreviewProps {
  property: PropertyListing;
}

export const StreetViewPreview: React.FC<StreetViewPreviewProps> = ({ property }) => {
  const streetViewLib = useMapsLibrary('streetView');
  const containerRef = useRef<HTMLDivElement>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'unavailable'>('loading');

  useEffect(() => {
    const container = containerRef.current;
    if (!streetViewLib || !container) return;

    let cancelled = false;
    setStatus('loading');

    const position = { lat: property.lat, lng: property.lng };
    const pov = {
      heading: property.streetViewHeading,
      pitch: property.streetViewPitch,
    };

    const svService = new streetViewLib.StreetViewService();
    svService
      .getPanorama({ location: position, radius: 120 })
      .then(({ data }: google.maps.StreetViewResponse) => {
        if (cancelled) return;
        const panoPos = data.location?.latLng ?? position;

        if (!panoramaRef.current) {
          panoramaRef.current = new streetViewLib.StreetViewPanorama(container, {
            position: panoPos,
            pov,
            visible: true,
            addressControl: false,
            linksControl: true,
            panControl: true,
            zoomControl: true,
            enableCloseButton: false,
            motionTracking: false,
          });
        } else {
          panoramaRef.current.setPosition(panoPos);
          panoramaRef.current.setPov(pov);
          panoramaRef.current.setVisible(true);
        }
        setStatus('ok');
      })
      .catch(() => {
        if (cancelled) return;
        // Fallback: still bind StreetViewPanorama directly to coordinates
        if (!panoramaRef.current) {
          panoramaRef.current = new streetViewLib.StreetViewPanorama(container, {
            position,
            pov,
            visible: true,
            addressControl: false,
            enableCloseButton: false,
          });
        }
        setStatus('unavailable');
      });

    return () => {
      cancelled = true;
    };
  }, [
    streetViewLib,
    property.id,
    property.lat,
    property.lng,
    property.streetViewHeading,
    property.streetViewPitch,
  ]);

  useEffect(() => {
    return () => {
      if (panoramaRef.current) {
        panoramaRef.current.setVisible(false);
        panoramaRef.current = null;
      }
    };
  }, []);

  return (
    <div className="detail-card">
      <div className="detail-card-header">
        <div className="detail-card-title-row">
          <Eye size={15} />
          <h3>Street View Neighborhood Preview</h3>
        </div>
        <span className="detail-chip">Interactive 360°</span>
      </div>

      <div className="street-view-wrapper">
        <div
          id="street-view-container"
          data-testid="street-view-container"
          ref={containerRef}
          className="street-view-canvas"
          aria-label={`Street View panorama near ${property.address}`}
        />
        {status === 'loading' && (
          <div className="street-view-overlay">Loading Street View imagery…</div>
        )}
        {status === 'unavailable' && (
          <div className="street-view-overlay">
            Street View imagery is unavailable at this exact parcel coordinate.
          </div>
        )}
      </div>
    </div>
  );
};
