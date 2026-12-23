<script lang="ts">
	import type { BookingConfirmationData, OriginSelection, VisitType } from '../types';

	interface Props {
		clinicName: string;
		origin: OriginSelection;
		distanceFromClinicMeters: number | null;
		serviceRadiusMeters: number;
		onEnsureCoverageVisible: () => void;
	}

	let {
		clinicName,
		origin,
		distanceFromClinicMeters,
		serviceRadiusMeters,
		onEnsureCoverageVisible
	}: Props = $props();

	const specialties = [
		'General & Preventive Dentistry',
		'Cosmetic Dentistry & Veneers',
		'Orthodontics & Invisalign',
		'Periodontics & Implants',
		'Same-Day Dental Consultation'
	];

	const timeSlots = ['09:00 AM', '11:30 AM', '02:00 PM', '04:30 PM'];

	function getDefaultDate(): string {
		const tomorrow = new Date(Date.now() + 86_400_000);
		return tomorrow.toISOString().split('T')[0];
	}

	let patientName = $state('');
	let contact = $state('');
	let specialty = $state(specialties[0]);
	let visitType = $state<VisitType>('in-clinic');
	let preferredDate = $state(getDefaultDate());
	let timeSlot = $state(timeSlots[1]);
	let confirmation = $state<BookingConfirmationData | null>(null);

	let withinHomeVisitRadius = $derived(
		distanceFromClinicMeters === null || distanceFromClinicMeters <= serviceRadiusMeters
	);

	function handleVisitTypeChange(nextType: VisitType) {
		visitType = nextType;
		if (nextType === 'home-visit') {
			onEnsureCoverageVisible();
		}
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const trimmedName = patientName.trim() || 'Guest Visitor';
		const trimmedContact = contact.trim() || 'frontdesk@450sutterdental.example';
		const code = `SF-${Math.floor(100000 + Math.random() * 900000)}`;

		confirmation = {
			referenceCode: code,
			patientName: trimmedName,
			contact: trimmedContact,
			specialty,
			visitType,
			preferredDate,
			timeSlot,
			originLabel: origin.label
		};
	}

	function resetBooking() {
		confirmation = null;
		patientName = '';
		contact = '';
	}
</script>

<section class="card">
	<div class="card-header">
		<span class="eyebrow">Appointment Scheduling</span>
		<span class="non-phi-tag">Scheduling Inquiry Only</span>
	</div>

	{#if confirmation}
		<div class="confirmation-banner" data-testid="booking-confirmation" role="status">
			<div class="confirm-title-row">
				<span class="confirm-icon" aria-hidden="true">✓</span>
				<div>
					<h3>Appointment Request Received</h3>
					<p class="ref-code">Reference: <strong>{confirmation.referenceCode}</strong></p>
				</div>
			</div>
			<dl class="confirm-grid">
				<div>
					<dt>Patient</dt>
					<dd>{confirmation.patientName}</dd>
				</div>
				<div>
					<dt>Specialty</dt>
					<dd>{confirmation.specialty}</dd>
				</div>
				<div>
					<dt>Visit Format</dt>
					<dd>
						{confirmation.visitType === 'home-visit'
							? `Mobile Home Visit (${confirmation.originLabel})`
							: `In-Clinic (${clinicName})`}
					</dd>
				</div>
				<div>
					<dt>Preferred Slot</dt>
					<dd>{confirmation.preferredDate} · {confirmation.timeSlot}</dd>
				</div>
			</dl>
			<button type="button" class="secondary-btn" onclick={resetBooking}>
				Book Another Appointment
			</button>
		</div>
	{:else}
		<form class="booking-form" data-testid="booking-form" onsubmit={handleSubmit}>
			<div class="form-row">
				<label for="booking-name">Visitor Name</label>
				<input
					id="booking-name"
					type="text"
					placeholder="Alex Rivera"
					bind:value={patientName}
					required
				/>
			</div>

			<div class="form-row">
				<label for="booking-contact">Email or Phone</label>
				<input
					id="booking-contact"
					type="text"
					placeholder="alex@example.com or (415) 555-0142"
					bind:value={contact}
					required
				/>
			</div>

			<div class="form-row">
				<label for="booking-specialty">Dental Specialty</label>
				<select id="booking-specialty" bind:value={specialty}>
					{#each specialties as item}
						<option value={item}>{item}</option>
					{/each}
				</select>
			</div>

			<fieldset class="visit-fieldset">
				<legend>Visit Format</legend>
				<div class="radio-grid">
					<label class={['radio-card', visitType === 'in-clinic' && 'selected']}>
						<input
							type="radio"
							name="visitType"
							value="in-clinic"
							checked={visitType === 'in-clinic'}
							onchange={() => handleVisitTypeChange('in-clinic')}
						/>
						<span>In-Clinic Visit</span>
						<small>450 Sutter St</small>
					</label>
					<label class={['radio-card', visitType === 'home-visit' && 'selected']}>
						<input
							type="radio"
							name="visitType"
							value="home-visit"
							checked={visitType === 'home-visit'}
							onchange={() => handleVisitTypeChange('home-visit')}
						/>
						<span>Home Visit</span>
						<small>3.5 km SF Zone</small>
					</label>
				</div>
				{#if visitType === 'home-visit' && !withinHomeVisitRadius}
					<p class="zone-warning">
						Selected origin is outside the 3.5 km home-visit radius. Choose an address closer to Union
						Square or switch to In-Clinic.
					</p>
				{/if}
			</fieldset>

			<div class="two-col">
				<div class="form-row">
					<label for="booking-date">Preferred Date</label>
					<input id="booking-date" type="date" bind:value={preferredDate} required />
				</div>
				<div class="form-row">
					<label for="booking-slot">Time Window</label>
					<select id="booking-slot" bind:value={timeSlot}>
						{#each timeSlots as slot}
							<option value={slot}>{slot}</option>
						{/each}
					</select>
				</div>
			</div>

			<p class="privacy-note">
				Non-PHI scheduling request only — do not include medical history or protected health
				information.
			</p>

			<button type="submit" class="submit-btn">Request Appointment</button>
		</form>
	{/if}
</section>

<style>
	.card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 14px;
		padding: 16px;
		box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
	}

	.card-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 12px;
	}

	.eyebrow {
		font-size: 11px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #0f766e;
	}

	.non-phi-tag {
		font-size: 10px;
		font-weight: 600;
		color: #475569;
		background: #f1f5f9;
		padding: 2px 7px;
		border-radius: 9999px;
	}

	.booking-form {
		display: grid;
		gap: 10px;
	}

	.form-row {
		display: grid;
		gap: 4px;
	}

	.form-row label {
		font-size: 12px;
		font-weight: 600;
		color: #334155;
	}

	.form-row input,
	.form-row select {
		width: 100%;
		padding: 8px 10px;
		border-radius: 8px;
		border: 1px solid #cbd5e1;
		font-size: 13px;
		color: #0f172a;
		background: #ffffff;
		box-sizing: border-box;
	}

	.form-row input:focus,
	.form-row select:focus {
		outline: 2px solid rgba(15, 118, 110, 0.25);
		border-color: #0f766e;
	}

	.visit-fieldset {
		border: none;
		margin: 0;
		padding: 0;
	}

	.visit-fieldset legend {
		font-size: 12px;
		font-weight: 600;
		color: #334155;
		margin-bottom: 6px;
	}

	.radio-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 8px;
	}

	.radio-card {
		position: relative;
		overflow: hidden;
		display: grid;
		gap: 2px;
		padding: 8px 10px;
		border-radius: 9px;
		border: 1px solid #cbd5e1;
		background: #f8fafc;
		cursor: pointer;
		font-size: 12px;
		font-weight: 600;
		color: #0f172a;
	}

	.radio-card input {
		position: absolute;
		top: 0;
		left: 0;
		width: 1px;
		height: 1px;
		margin: 0;
		opacity: 0;
		pointer-events: none;
	}

	.radio-card small {
		font-size: 11px;
		font-weight: 400;
		color: #64748b;
	}

	.radio-card.selected {
		background: #f0fdfa;
		border-color: #0f766e;
		color: #0f766e;
	}

	.zone-warning {
		margin: 6px 0 0;
		font-size: 11px;
		color: #b45309;
		background: #fffbeb;
		border: 1px solid #fde68a;
		padding: 6px 8px;
		border-radius: 8px;
	}

	.two-col {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}

	.privacy-note {
		margin: 2px 0 0;
		font-size: 11px;
		color: #64748b;
		line-height: 1.4;
	}

	.submit-btn {
		margin-top: 4px;
		width: 100%;
		padding: 10px 14px;
		border-radius: 10px;
		border: none;
		background: #0f766e;
		color: #ffffff;
		font-size: 13px;
		font-weight: 700;
		cursor: pointer;
		transition: background 0.15s ease;
	}

	.submit-btn:hover {
		background: #0d9488;
	}

	.confirmation-banner {
		background: #f0fdfa;
		border: 1px solid #99f6e4;
		border-radius: 12px;
		padding: 14px;
		display: grid;
		gap: 12px;
	}

	.confirm-title-row {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.confirm-icon {
		width: 28px;
		height: 28px;
		border-radius: 9999px;
		background: #0f766e;
		color: #ffffff;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-weight: 700;
		flex-shrink: 0;
	}

	.confirmation-banner h3 {
		margin: 0;
		font-size: 14px;
		color: #0f172a;
	}

	.ref-code {
		margin: 2px 0 0;
		font-size: 12px;
		color: #0f766e;
	}

	.confirm-grid {
		margin: 0;
		display: grid;
		gap: 6px;
		font-size: 12px;
	}

	.confirm-grid dt {
		font-size: 10px;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #64748b;
	}

	.confirm-grid dd {
		margin: 1px 0 0;
		font-weight: 600;
		color: #0f172a;
	}

	.secondary-btn {
		padding: 8px 12px;
		border-radius: 8px;
		border: 1px solid #0f766e;
		background: #ffffff;
		color: #0f766e;
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
	}
</style>
