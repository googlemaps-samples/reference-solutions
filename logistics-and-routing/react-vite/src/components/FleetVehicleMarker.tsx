import { useCallback, useMemo } from 'react';
import { Truck } from 'lucide-react';
import type { FleetVehicle } from '../types/telematics';

interface FleetVehicleMarkerProps {
  vehicle: FleetVehicle;
  isSelected: boolean;
  onSelect: (vehicleId: string) => void;
}

const STATUS_LABEL: Record<FleetVehicle['status'], string> = {
  'en-route': 'En Route',
  delayed: 'Delayed',
  idle: 'Idle',
};

export function FleetVehicleMarker({
  vehicle,
  isSelected,
  onSelect,
}: FleetVehicleMarkerProps) {
  const position = useMemo(
    () => ({ lat: vehicle.position.lat, lng: vehicle.position.lng }),
    [vehicle.position.lat, vehicle.position.lng],
  );

  const handleClick = useCallback(() => {
    onSelect(vehicle.id);
  }, [onSelect, vehicle.id]);

  return (
    <gmp-advanced-marker
      position={position}
      title={`${vehicle.callsign} • ${STATUS_LABEL[vehicle.status]} (${vehicle.speedMph} mph)`}
      zIndex={isSelected ? 50 : 20}
      gmpClickable
      ongmp-click={handleClick}
    >
      <div
        className={`vehicle-marker vehicle-marker--${vehicle.status} ${
          isSelected ? 'vehicle-marker--selected' : ''
        }`}
      >
        <span className="vehicle-marker-dot" aria-hidden="true" />
        <Truck size={13} strokeWidth={2.3} aria-hidden="true" />
        <span className="vehicle-marker-code">{vehicle.callsign}</span>
        <span className="vehicle-marker-speed">{vehicle.speedMph}mph</span>
      </div>
    </gmp-advanced-marker>
  );
}
