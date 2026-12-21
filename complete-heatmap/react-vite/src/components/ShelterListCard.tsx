import { useState } from 'react';
import { Building2, Navigation, Search, ShieldAlert, ShieldCheck, Star } from 'lucide-react';
import type { ShelterPlace } from '../types/hazard';
import { formatDistance } from '../utils/geometry';

interface ShelterListCardProps {
  shelters: ShelterPlace[];
  sheltersLoading: boolean;
  sheltersError: string | null;
  selectedShelterId: string | null;
  onSearchShelters: (query: string) => void;
  onRouteToShelter: (shelter: ShelterPlace) => void;
}

export function ShelterListCard({
  shelters,
  sheltersLoading,
  sheltersError,
  selectedShelterId,
  onSearchShelters,
  onRouteToShelter,
}: ShelterListCardProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    onSearchShelters(trimmed || 'hospital and community center in Miami, FL');
  };

  return (
    <section
      id="shelter-list"
      data-testid="shelter-list"
      className="sidebar-card"
      aria-label="Live Nearby Emergency Shelters"
    >
      <div className="card-header">
        <div className="card-title-row">
          <Building2 size={16} className="card-icon accent-teal" />
          <h2>Nearby Emergency Shelters</h2>
        </div>
        <span className="count-chip">{shelters.length} found</span>
      </div>

      <form className="shelter-search-form" onSubmit={handleSearchSubmit}>
        <div className="search-input-wrap">
          <Search size={14} className="search-icon" />
          <input
            id="shelter-search-input"
            data-testid="shelter-search-input"
            type="text"
            className="text-input with-icon"
            placeholder="Search hospitals or community centers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-secondary" disabled={sheltersLoading}>
          Search
        </button>
      </form>

      {sheltersLoading ? (
        <div className="loading-inline">Fetching live Miami facilities via Places API (New)...</div>
      ) : sheltersError ? (
        <div className="error-inline" role="alert">
          {sheltersError}
        </div>
      ) : shelters.length === 0 ? (
        <div className="empty-state-box">No nearby shelters matched your query.</div>
      ) : (
        <ul className="shelter-items">
          {shelters.map((shelter) => {
            const isSelected = shelter.id === selectedShelterId;
            return (
              <li
                key={shelter.id}
                className={`shelter-item ${isSelected ? 'selected' : ''}`}
              >
                <div className="shelter-item-top">
                  <div>
                    <h3 className="shelter-name">{shelter.name}</h3>
                    <p className="shelter-address">{shelter.address}</p>
                  </div>
                  <span className="shelter-distance">{formatDistance(shelter.distanceMeters)}</span>
                </div>

                <div className="shelter-meta-row">
                  {shelter.rating !== null && (
                    <span className="meta-pill rating">
                      <Star size={11} />
                      {shelter.rating.toFixed(1)}
                      {shelter.userRatingCount ? ` (${shelter.userRatingCount})` : ''}
                    </span>
                  )}

                  {shelter.insideFloodZone ? (
                    <span className="meta-pill flood-risk">
                      <ShieldAlert size={11} />
                      In {shelter.insideFloodZone}
                    </span>
                  ) : (
                    <span className="meta-pill safe-zone">
                      <ShieldCheck size={11} />
                      Outside Flood Zones
                    </span>
                  )}

                  {shelter.businessStatus && (
                    <span className="meta-pill status">
                      {shelter.businessStatus.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>

                {shelter.hoursToday && (
                  <p className="shelter-hours">{shelter.hoursToday}</p>
                )}

                <div className="shelter-actions">
                  <button
                    type="button"
                    className={`btn-route ${isSelected ? 'active' : ''}`}
                    onClick={() => onRouteToShelter(shelter)}
                  >
                    <Navigation size={13} />
                    <span>{isSelected ? 'Active Evacuation Route' : 'Route Here'}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
