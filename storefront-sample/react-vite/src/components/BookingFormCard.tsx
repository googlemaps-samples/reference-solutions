import { useState, type FormEvent } from 'react';
import { CalendarCheck2, CheckCircle, Home, Hospital, ShieldCheck } from 'lucide-react';
import { APPOINTMENT_TIME_SLOTS, DENTAL_SPECIALTIES } from '../constants';
import type { BookingConfirmation } from '../types';

interface BookingFormCardProps {
  clinicName: string;
  clinicAddress: string;
  withinHomeVisitZone: boolean | null;
}

function getDefaultDateString(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const day = String(tomorrow.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function BookingFormCard({
  clinicName,
  clinicAddress,
  withinHomeVisitZone,
}: BookingFormCardProps) {
  const [patientName, setPatientName] = useState('');
  const [contact, setContact] = useState('');
  const [specialty, setSpecialty] = useState<string>(DENTAL_SPECIALTIES[0]);
  const [visitType, setVisitType] = useState<'in-clinic' | 'home-visit'>('in-clinic');
  const [date, setDate] = useState<string>(getDefaultDateString);
  const [timeSlot, setTimeSlot] = useState<string>(APPOINTMENT_TIME_SLOTS[1]);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!patientName.trim() || !contact.trim()) return;

    const code = `SF-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    setConfirmation({
      patientName: patientName.trim(),
      contact: contact.trim(),
      specialty,
      visitType,
      date,
      timeSlot,
      clinicName,
      clinicAddress,
      confirmationCode: code,
    });
  };

  const handleReset = () => {
    setConfirmation(null);
    setPatientName('');
    setContact('');
  };

  return (
    <section className="panel-card">
      <div className="panel-card-header">
        <div>
          <span className="eyebrow">Instant Scheduling</span>
          <h2 className="panel-title">Request an Appointment</h2>
        </div>
        <CalendarCheck2 size={18} className="header-accent-icon" />
      </div>

      {confirmation ? (
        <div
          className="booking-confirmation"
          data-testid="booking-confirmation"
          role="status"
        >
          <div className="confirmation-head">
            <CheckCircle size={20} className="confirmation-icon" />
            <div>
              <h3>Appointment Request Received</h3>
              <span className="confirmation-code">
                Ref #{confirmation.confirmationCode}
              </span>
            </div>
          </div>
          <dl className="confirmation-details">
            <div>
              <dt>Patient</dt>
              <dd>{confirmation.patientName}</dd>
            </div>
            <div>
              <dt>Specialty</dt>
              <dd>{confirmation.specialty}</dd>
            </div>
            <div>
              <dt>Format</dt>
              <dd>
                {confirmation.visitType === 'home-visit'
                  ? 'Local Home Visit (SF 3.5 km Zone)'
                  : `In-Clinic · ${confirmation.clinicAddress}`}
              </dd>
            </div>
            <div>
              <dt>Requested Slot</dt>
              <dd>
                {confirmation.date} at {confirmation.timeSlot}
              </dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>{confirmation.contact}</dd>
            </div>
          </dl>
          <button type="button" className="btn-secondary" onClick={handleReset}>
            Book another appointment
          </button>
        </div>
      ) : (
        <form
          className="booking-form"
          data-testid="booking-form"
          onSubmit={handleSubmit}
        >
          <div className="form-grid-2">
            <div className="form-field">
              <label className="field-label" htmlFor="booking-name">
                Full name
              </label>
              <input
                id="booking-name"
                type="text"
                required
                placeholder="Jordan Lee"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="field-label" htmlFor="booking-contact">
                Email or phone
              </label>
              <input
                id="booking-contact"
                type="text"
                required
                placeholder="jordan@example.com"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label className="field-label" htmlFor="booking-specialty">
              Dental specialty
            </label>
            <select
              id="booking-specialty"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
            >
              {DENTAL_SPECIALTIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="visit-type-fieldset">
            <legend className="field-label">Visit format</legend>
            <div className="visit-type-grid">
              <label
                className={`visit-option ${visitType === 'in-clinic' ? 'is-selected' : ''}`}
              >
                <input
                  type="radio"
                  name="visitType"
                  value="in-clinic"
                  checked={visitType === 'in-clinic'}
                  onChange={() => setVisitType('in-clinic')}
                />
                <Hospital size={15} />
                <div>
                  <strong>In-Clinic Visit</strong>
                  <span>450 Sutter Suite</span>
                </div>
              </label>

              <label
                className={`visit-option ${visitType === 'home-visit' ? 'is-selected' : ''}`}
              >
                <input
                  type="radio"
                  name="visitType"
                  value="home-visit"
                  checked={visitType === 'home-visit'}
                  onChange={() => setVisitType('home-visit')}
                />
                <Home size={15} />
                <div>
                  <strong>Home Visit</strong>
                  <span>
                    {withinHomeVisitZone === false
                      ? 'Outside 3.5 km zone'
                      : '3.5 km SF radius'}
                  </span>
                </div>
              </label>
            </div>
          </fieldset>

          <div className="form-grid-2">
            <div className="form-field">
              <label className="field-label" htmlFor="booking-date">
                Preferred date
              </label>
              <input
                id="booking-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="field-label" htmlFor="booking-slot">
                Time slot
              </label>
              <select
                id="booking-slot"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
              >
                {APPOINTMENT_TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="phi-notice">
            <ShieldCheck size={14} />
            <span>
              Scheduling request metadata only — please do not enter medical history or
              health records.
            </span>
          </p>

          <button type="submit" className="btn-primary btn-full">
            Request Appointment
          </button>
        </form>
      )}
    </section>
  );
}
