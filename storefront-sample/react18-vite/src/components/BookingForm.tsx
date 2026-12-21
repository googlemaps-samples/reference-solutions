import React, { useMemo, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import type { BookingFormData, LatLngPoint, OriginLocation } from '../types/storefront';

interface BookingFormProps {
  clinicName: string;
  clinicLocation: LatLngPoint;
  origin: OriginLocation;
}

const SPECIALTIES = [
  'General & Preventive Dentistry',
  'Cosmetic & Teeth Whitening',
  'Orthodontics & Clear Aligners',
  'Dental Implants & Oral Surgery',
  'Periodontics & Gum Care',
  'Urgent Dental Consultation',
];

const TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '01:00 PM',
  '02:30 PM',
  '04:00 PM',
];

function getDefaultDate(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toISOString().slice(0, 10);
}

export const BookingForm: React.FC<BookingFormProps> = ({
  clinicName,
  clinicLocation,
  origin,
}) => {
  const geometryLibrary = useMapsLibrary('geometry');

  const [formData, setFormData] = useState<BookingFormData>({
    patientName: '',
    email: '',
    phone: '',
    specialty: SPECIALTIES[0],
    visitType: 'in-clinic',
    preferredDate: getDefaultDate(),
    preferredTime: TIME_SLOTS[1],
    notes: '',
  });
  const [confirmedBooking, setConfirmedBooking] = useState<BookingFormData | null>(null);

  const originDistanceKm = useMemo(() => {
    if (!geometryLibrary) {
      return null;
    }
    const meters = geometryLibrary.spherical.computeDistanceBetween(
      origin.location,
      clinicLocation
    );
    return meters / 1000;
  }, [geometryLibrary, origin.location, clinicLocation]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setConfirmedBooking({ ...formData });
  };

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <CalendarCheck size={16} color="#0f766e" />
          <span>Book an Appointment</span>
        </h2>
      </div>

      {confirmedBooking ? (
        <div className="booking-confirmation" data-testid="booking-confirmation">
          <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={17} />
            <span>Appointment Request Received</span>
          </h4>
          <p>
            Thank you, <strong>{confirmedBooking.patientName || 'Guest'}</strong>. Your{' '}
            <strong>
              {confirmedBooking.visitType === 'home-visit'
                ? 'San Francisco Home Visit'
                : 'In-Clinic Visit'}
            </strong>{' '}
            request for <strong>{confirmedBooking.specialty}</strong> at{' '}
            <strong>{clinicName}</strong> is scheduled for{' '}
            <strong>
              {confirmedBooking.preferredDate} at {confirmedBooking.preferredTime}
            </strong>
            .
          </p>
          <button
            type="button"
            className="header-btn"
            onClick={() => setConfirmedBooking(null)}
          >
            Book Another Appointment
          </button>
        </div>
      ) : (
        <form data-testid="booking-form" onSubmit={handleSubmit}>
          <div className="visit-type-row">
            <label
              className={`radio-card ${
                formData.visitType === 'in-clinic' ? 'radio-card--active' : ''
              }`}
            >
              <input
                type="radio"
                name="visitType"
                value="in-clinic"
                checked={formData.visitType === 'in-clinic'}
                onChange={() =>
                  setFormData((prev) => ({ ...prev, visitType: 'in-clinic' }))
                }
              />
              <div>
                <strong>In-Clinic Visit</strong>
                <div style={{ color: '#647982', marginTop: 2 }}>450 Sutter St Suite</div>
              </div>
            </label>

            <label
              className={`radio-card ${
                formData.visitType === 'home-visit' ? 'radio-card--active' : ''
              }`}
            >
              <input
                type="radio"
                name="visitType"
                value="home-visit"
                checked={formData.visitType === 'home-visit'}
                onChange={() =>
                  setFormData((prev) => ({ ...prev, visitType: 'home-visit' }))
                }
              />
              <div>
                <strong>Local Home Visit</strong>
                <div style={{ color: '#647982', marginTop: 2 }}>Within 3.5 km radius</div>
              </div>
            </label>
          </div>

          {formData.visitType === 'home-visit' && originDistanceKm != null ? (
            <p className="coverage-hint">
              Your origin (<strong>{origin.label}</strong>) is{' '}
              <strong>{originDistanceKm.toFixed(1)} km</strong> from {clinicName} —{' '}
              {originDistanceKm <= 3.5
                ? 'eligible for local San Francisco home visits.'
                : 'outside the standard 3.5 km home-visit radius.'}
            </p>
          ) : null}

          <div className="form-field">
            <label className="field-label" htmlFor="booking-specialty">
              Dental Specialty
            </label>
            <select
              id="booking-specialty"
              className="form-select"
              value={formData.specialty}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, specialty: e.target.value }))
              }
            >
              {SPECIALTIES.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label className="field-label" htmlFor="booking-date">
                Preferred Date
              </label>
              <input
                id="booking-date"
                type="date"
                className="form-input"
                required
                value={formData.preferredDate}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, preferredDate: e.target.value }))
                }
              />
            </div>

            <div className="form-field">
              <label className="field-label" htmlFor="booking-time">
                Time Slot
              </label>
              <select
                id="booking-time"
                className="form-select"
                value={formData.preferredTime}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, preferredTime: e.target.value }))
                }
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-field">
            <label className="field-label" htmlFor="booking-name">
              Full Name
            </label>
            <input
              id="booking-name"
              type="text"
              className="form-input"
              placeholder="Alex Rivera"
              required
              value={formData.patientName}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, patientName: e.target.value }))
              }
            />
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label className="field-label" htmlFor="booking-email">
                Email
              </label>
              <input
                id="booking-email"
                type="email"
                className="form-input"
                placeholder="alex@example.com"
                required
                value={formData.email}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, email: e.target.value }))
                }
              />
            </div>

            <div className="form-field">
              <label className="field-label" htmlFor="booking-phone">
                Phone
              </label>
              <input
                id="booking-phone"
                type="tel"
                className="form-input"
                placeholder="(415) 555-0148"
                required
                value={formData.phone}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, phone: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="form-field">
            <label className="field-label" htmlFor="booking-notes">
              Scheduling Preferences (optional)
            </label>
            <textarea
              id="booking-notes"
              rows={2}
              className="form-textarea"
              placeholder="Preferred language, accessibility needs, or parking questions..."
              value={formData.notes}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, notes: e.target.value }))
              }
            />
          </div>

          <button type="submit" className="submit-btn">
            Request Appointment
          </button>

          <p className="privacy-note">
            Appointment scheduling inquiry only. Do not enter protected health information
            (PHI) or medical records; booking details are not transmitted to Google Maps
            Platform APIs.
          </p>
        </form>
      )}
    </section>
  );
};
