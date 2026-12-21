'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { ServiceProvider } from '@/lib/types';

interface ProviderMarkerItemProps {
  provider: ServiceProvider;
  index: number;
  isSelected: boolean;
  onSelect: (provider: ServiceProvider) => void;
  registerMarkerRef: (
    id: string,
    el: google.maps.marker.AdvancedMarkerElement | null,
  ) => void;
}

export function ProviderMarkerItem({
  provider,
  index,
  isSelected,
  onSelect,
  registerMarkerRef,
}: ProviderMarkerItemProps) {
  const markerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);

  useEffect(() => {
    registerMarkerRef(provider.id, markerRef.current);
    return () => {
      registerMarkerRef(provider.id, null);
    };
  }, [provider.id, registerMarkerRef]);

  const handleMarkerClick = useCallback(() => {
    onSelect(provider);
  }, [onSelect, provider]);

  const isEv = provider.category === 'ev';
  const zIndex = isSelected ? 180 : 40 + Math.max(0, 25 - index);
  const titleText = `${provider.name}${provider.etaText ? ` • ${provider.etaText}` : ''}`;

  return (
    <gmp-advanced-marker
      ref={markerRef}
      position={provider.location}
      title={titleText}
      gmpClickable
      zIndex={zIndex}
      ongmp-click={handleMarkerClick}
      data-provider-id={provider.id}
      data-category={provider.category}
    >
      <div
        className={`map-pin ${isEv ? 'map-pin-ev' : 'map-pin-repair'} ${
          isSelected ? 'map-pin-selected' : ''
        }`}
      >
        <span className="map-pin-icon" aria-hidden="true">
          {isEv ? '⚡' : '🔧'}
        </span>
        {provider.etaText ? (
          <span className="map-pin-eta">{provider.etaText}</span>
        ) : (
          <span className="map-pin-eta">#{index + 1}</span>
        )}
      </div>
    </gmp-advanced-marker>
  );
}
