import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Eye } from 'lucide-react';

interface StreetViewPreviewProps {
  address: string;
  lat: number;
  lng: number;
}

export function StreetViewPreview({
  address,
  lat,
  lng,
}: StreetViewPreviewProps) {
  const { StreetViewPanorama, StreetViewService, StreetViewStatus } =
    useMapsLibrary('streetView');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const serviceRef = useRef<google.maps.StreetViewService | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || panoramaRef.current) return;

    const pano = new StreetViewPanorama(container, {
      position: { lat, lng },
      pov: { heading: 25, pitch: 4 },
      zoom: 1,
      addressControl: false,
      linksControl: true,
      panControl: true,
      enableCloseButton: false,
      motionTracking: false,
      motionTrackingControl: false,
    });

    panoramaRef.current = pano;
    serviceRef.current = new StreetViewService();

    return () => {
      panoramaRef.current = null;
      serviceRef.current = null;
      container.replaceChildren();
    };
  }, [StreetViewPanorama, StreetViewService]);

  useEffect(() => {
    const pano = panoramaRef.current;
    const service = serviceRef.current;
    if (!pano || !service) return;

    let cancelled = false;
    setStatusMessage(null);

    service.getPanorama(
      { location: { lat, lng }, radius: 120 },
      (data, status) => {
        if (cancelled) return;
        if (
          status === StreetViewStatus.OK &&
          data?.location?.latLng
        ) {
          pano.setPosition(data.location.latLng);
          pano.setVisible(true);
          setStatusMessage(null);
        } else {
          pano.setPosition({ lat, lng });
          setStatusMessage(
            `Street View imagery unavailable near ${address}.`,
          );
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [StreetViewStatus, address, lat, lng]);

  return (
    <section className="detail-section">
      <div className="detail-section-head">
        <h4>
          <Eye size={14} /> Street View Neighborhood Preview
        </h4>
        <span className="section-meta">{address}</span>
      </div>
      <div
        ref={containerRef}
        data-testid="street-view-container"
        className="street-view-container"
      />
      {statusMessage && (
        <p className="street-view-status" role="status">
          {statusMessage}
        </p>
      )}
    </section>
  );
}
