import { RecordedFields, VitalsSummary, AssessmentSummary, MedicalRecords } from './ClinicalSummary';
import StatusBadge from './StatusBadge';
import { displayDate, displayValue, isActiveEmergency, useApiResource } from '../services/api';

export function TimelineView({ events }) {
  if (!Array.isArray(events)) {
    return <p className="text-xs text-slate-500">Timeline unavailable.</p>;
  }
  if (events.length === 0) {
    return <p className="text-xs text-slate-500">No timeline events recorded.</p>;
  }
  return (
    <ol className="relative border-l border-slate-200 ml-2.5 space-y-3 py-1">
      {events.map((event, index) => (
        <li key={event.id ?? index} className="pl-5 relative">
          <span className="absolute -left-1.5 top-1 w-3 h-3 rounded-full bg-teal-600 ring-4 ring-white" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900">
              {displayValue(event.status)}
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {displayDate(event.timestamp)}
            </span>
          </div>
          {event.description && (
            <p className="mt-0.5 text-xs text-slate-600">{event.description}</p>
          )}
        </li>
      ))}
    </ol>
  );
}

export function AssignmentSummary({ emergency }) {
  const active = isActiveEmergency(emergency);
  const assignment = (name, id, type) =>
    name ||
    (id != null
      ? `${type} assigned (name unavailable)`
      : active
      ? 'Pending assignment'
      : 'Not recorded');
  const ambText = emergency.ambulanceUnitId
    ? `Unit ${emergency.ambulanceUnitId}${
        emergency.driverName ? ` (Driver: ${emergency.driverName})` : ''
      }`
    : emergency.requiresAmbulance
    ? 'Requested / Searching nearest unit'
    : 'Not required';
  const ambStatusText = emergency.ambulanceStatus
    ? emergency.ambulanceStatus.replace(/_/g, ' ')
    : emergency.requiresAmbulance
    ? 'DISPATCH PENDING'
    : 'STANDBY';

  return (
    <RecordedFields
      fields={[
        ['Hospital', assignment(emergency.hospitalName, emergency.hospitalId, 'Hospital')],
        ['Doctor', assignment(emergency.doctorName, emergency.doctorId, 'Doctor')],
        ['Ambulance unit', ambText],
        ['Ambulance status', ambStatusText],
        [
          'Hospital distance',
          emergency.hospitalDistance != null ? emergency.hospitalDistance : '—',
          emergency.hospitalDistance != null ? ' km' : '',
        ],
        [
          'Estimated arrival',
          emergency.hospitalEta != null ? emergency.hospitalEta : '—',
          typeof emergency.hospitalEta === 'number' ? ' min' : '',
        ],
      ]}
    />
  );
}

export default function EmergencyDetails({ emergencyId, revision }) {
  const { data, loading, error, refresh } = useApiResource(
    emergencyId != null ? `/emergencies/${emergencyId}` : null,
    revision
  );
  const emergency = data?.id != null ? data : null;
  const { data: timeline, error: timelineError } = useApiResource(
    emergency ? `/emergencies/${emergencyId}/timeline` : null,
    revision
  );
  const { data: assignments } = useApiResource(
    emergency ? `/emergencies/${emergencyId}/assignments` : null,
    revision
  );
  const { data: handoff } = useApiResource(
    emergency ? `/emergencies/${emergencyId}/handoff` : null,
    revision
  );
  const previousEmergencies = emergency?.previousEmergencies;

  if (!emergencyId) {
    return <p className="text-xs text-slate-500">Select an emergency to view details.</p>;
  }
  if (loading && !emergency) {
    return (
      <p className="text-xs text-slate-500 py-4 text-center" role="status">
        Loading emergency details…
      </p>
    );
  }
  if (error) {
    return (
      <div
        role="alert"
        className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3"
      >
        <p className="text-xs text-red-700 font-medium">{error}</p>
        <button
          type="button"
          onClick={refresh}
          className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
        >
          Retry details
        </button>
      </div>
    );
  }
  if (!emergency) {
    return <p className="text-xs text-slate-500">Emergency not found or no longer available.</p>;
  }

  const patient = emergency.patient ?? {};
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-200">
        <h2 className="font-display text-base font-bold text-slate-900 font-mono">
          SOS-{emergency.id}
        </h2>
        <StatusBadge status={emergency.severity} size="sm" />
        {!isActiveEmergency(emergency) && <StatusBadge status={emergency.status} size="sm" />}
      </header>

      {timelineError ? <p className="text-xs text-slate-500">{timelineError}</p> : null}

      <section className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-4 space-y-4">
        <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
          Incident
        </h3>
        <RecordedFieldsWrapper emergency={emergency} />
        <div className="pt-3 border-t border-slate-100">
          <AssignmentSummary emergency={emergency} />
        </div>
      </section>

      <section className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-4 space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
          Patient
        </h3>
        <RecordedFields
          fields={[
            ['Name', patient.fullName || emergency.patientName || emergency.patientUid],
            ['Patient UID', patient.uid || emergency.patientUid],
            [
              'Age',
              patient.age != null
                ? patient.age
                : emergency.patientAge != null
                ? emergency.patientAge
                : '—',
            ],
            ['Blood group', patient.bloodGroup || emergency.patientBloodGroup || '—'],
            ['Contact', patient.phone || emergency.patientPhone || '—'],
            [
              'Emergency contact',
              patient.emergencyContact || emergency.patientEmergencyContact || '—',
            ],
            ['Address', patient.address || emergency.patientAddress || '—'],
          ]}
        />
      </section>

      <VitalsSummary vitals={emergency.currentVitals} />
      <AssessmentSummary assessment={emergency.aiAssessment} />
      <MedicalRecords profile={emergency.medicalProfile} history={emergency.medicalHistory} />

      <section className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-4 space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
          Previous emergencies
        </h3>
        {!Array.isArray(previousEmergencies) ? (
          <p className="text-xs text-slate-500">Previous emergencies unavailable.</p>
        ) : previousEmergencies.length === 0 ? (
          <p className="text-xs text-slate-500">No previous emergencies recorded.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-xs">
            {previousEmergencies.map((previous, index) => (
              <li
                key={previous.id ?? index}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <strong className="font-mono text-slate-900">
                  SOS-{displayValue(previous.id)}
                </strong>
                <span className="text-slate-500">
                  {displayDate(previous.createdAt)} · {displayValue(previous.status)}
                </span>
                <span className="text-slate-600">
                  {displayValue(previous.severity)} · {displayValue(previous.requiredDepartment)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-4 space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
          Timeline
        </h3>
        {timelineError ? (
          <p className="text-xs text-slate-500">Timeline unavailable.</p>
        ) : (
          <TimelineView events={timeline} />
        )}
      </section>

      {Array.isArray(assignments) && assignments.length > 0 && (
        <section className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-4 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
            Hospital Routing &amp; Assignments
          </h3>
          <ul className="divide-y divide-slate-100 text-xs">
            {assignments.map((a, idx) => (
              <li key={a.id ?? idx} className="py-2.5 flex flex-wrap items-center gap-3">
                <strong className="font-mono text-slate-900">Hospital #{a.hospitalId}</strong>
                <span className="text-slate-600">
                  {displayValue(a.status)} · {displayDate(a.requestedAt)}
                </span>
                {a.reason && <span className="text-slate-500">Reason: {a.reason}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {handoff && handoff.id != null && (
        <section className="bg-white/88 backdrop-blur-xl border border-white rounded-[24px] shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] p-4 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
            Ambulance Prehospital Handoff
          </h3>
          <RecordedFields
            fields={[
              ['Prehospital Vitals', handoff.prehospitalVitals],
              ['Interventions', handoff.interventions],
              ['Handover Notes', handoff.handoverNotes],
              ['Picked Up At', handoff.pickedUpAt ? displayDate(handoff.pickedUpAt) : null],
              [
                'Arrived Hospital At',
                handoff.arrivedHospitalAt ? displayDate(handoff.arrivedHospitalAt) : null,
              ],
              ['Handed Over At', handoff.handedOverAt ? displayDate(handoff.handedOverAt) : null],
            ]}
          />
        </section>
      )}
    </div>
  );
}

function RecordedFieldsWrapper({ emergency }) {
  return (
    <RecordedFields
      fields={[
        ['Symptoms', emergency.symptoms],
        ['Description', emergency.symptomDescription],
        ['Required department', emergency.requiredDepartment],
        ['Detected vitals', emergency.detectedVitals],
        ['Risk score', emergency.riskScore, '/100'],
        [
          'Location',
          emergency.latitude != null && emergency.longitude != null
            ? `${emergency.latitude.toFixed(4)}, ${emergency.longitude.toFixed(4)}`
            : 'Not recorded',
        ],
        ['Created', displayDate(emergency.createdAt)],
        ['Status', emergency.status],
      ]}
    />
  );
}
