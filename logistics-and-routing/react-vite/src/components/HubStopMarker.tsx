import { useCallback, useMemo } from 'react';
import { Warehouse } from 'lucide-react';
import type { LogisticsHub } from '../types/telematics';

interface HubStopMarkerProps {
  hub: LogisticsHub;
  sequenceLabel: string;
  isDepot?: boolean;
  onSelectHub?: (hub: LogisticsHub) => void;
}

export function HubStopMarker({
  hub,
  sequenceLabel,
  isDepot = false,
  onSelectHub,
}: HubStopMarkerProps) {
  const position = useMemo(
    () => ({ lat: hub.position.lat, lng: hub.position.lng }),
    [hub.position.lat, hub.position.lng],
  );

  const handleClick = useCallback(() => {
    onSelectHub?.(hub);
  }, [onSelectHub, hub]);

  return (
    <gmp-advanced-marker
      position={position}
      title={`${isDepot ? 'Depot' : `Stop ${sequenceLabel}`}: ${hub.name}`}
      zIndex={isDepot ? 35 : 15}
      gmpClickable
      ongmp-click={handleClick}
    >
      <div className={`hub-marker ${isDepot ? 'hub-marker--depot' : 'hub-marker--stop'}`}>
        {isDepot ? (
          <Warehouse size={13} strokeWidth={2.3} aria-hidden="true" />
        ) : (
          <span className="hub-marker-seq">{sequenceLabel}</span>
        )}
        <span className="hub-marker-label">
          {isDepot ? 'DEPOT' : hub.name.slice(0, 18)}
        </span>
      </div>
    </gmp-advanced-marker>
  );
}
