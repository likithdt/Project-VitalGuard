import { displayDate, displayValue } from '../services/api';

export function RecordedFields({ fields }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-xs">
      {fields.map(([label, value, suffix]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </dt>
          <dd className="mt-0.5 font-medium text-slate-900 break-words">
            {displayValue(value, suffix)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function VitalsSummary({ vitals }) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <h3 className="font-display text-sm font-bold text-slate-900">Current vitals</h3>
        <span className="text-[11px] font-mono text-slate-500">
          Recorded: {displayDate(vitals?.recordedAt)}
        </span>
      </div>
      <RecordedFields
        fields={[
          ['Heart rate', vitals?.heartRate, ' BPM'],
          ['Oxygen saturation', vitals?.spo2, '%'],
          ['Temperature', vitals?.temperature, ' °C'],
          ['Systolic pressure', vitals?.bpSystolic, ' mmHg'],
          ['Diastolic pressure', vitals?.bpDiastolic, ' mmHg'],
          ['Glucose', vitals?.glucose, ' mg/dL'],
          ['Respiratory rate', vitals?.respiratoryRate, ' breaths/min'],
        ]}
      />
    </section>
  );
}

export function AssessmentSummary({ assessment }) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <h3 className="font-display text-sm font-bold text-slate-900">AI assessment</h3>
        {assessment && (
          <span className="text-[11px] font-mono text-slate-500">
            Recorded: {displayDate(assessment.recordedAt)}
          </span>
        )}
      </div>
      {assessment ? (
        <RecordedFields
          fields={[
            ['Risk score', assessment.riskScore, '/100'],
            ['Severity', assessment.severity],
            [
              'Deterioration probability',
              Number.isFinite(assessment.deteriorationProbability)
                ? (assessment.deteriorationProbability * 100).toFixed(1)
                : null,
              '%',
            ],
            ['Anomaly score', assessment.anomalyScore, '/100'],
            ['Prediction window', assessment.predictionWindowMinutes, ' minutes'],
            ['Trend', assessment.trend],
            ['Explanations', assessment.explanations],
          ]}
        />
      ) : (
        <p className="text-xs text-slate-500">No assessment available.</p>
      )}
      <p className="text-[11px] text-slate-400">
        AI-assisted prediction, not a medical diagnosis.
      </p>
    </section>
  );
}

export function MedicalRecords({ profile, history }) {
  return (
    <>
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
          Medical profile
        </h3>
        {profile ? (
          <RecordedFields
            fields={[
              ['Conditions', profile.existingConditions],
              ['Cardiac history', profile.previousHeartProblems],
              ['Diabetes', profile.diabetes],
              ['Hypertension', profile.hypertension],
              ['Asthma', profile.asthma],
              ['Allergies', profile.allergies],
              ['Medications', profile.currentMedications],
              ['Surgeries', profile.previousSurgeries],
              ['Hospitalizations', profile.previousHospitalizations],
              ['Other symptoms', profile.customSymptoms],
            ]}
          />
        ) : (
          <p className="text-xs text-slate-500">Medical profile not available.</p>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
          Medical history
        </h3>
        {!Array.isArray(history) ? (
          <p className="text-xs text-slate-500">Medical history not available.</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-slate-500">No medical history recorded.</p>
        ) : (
          <div className="space-y-3">
            {history.map((record, index) => (
              <article
                key={record.id ?? index}
                className="p-3.5 rounded-lg bg-slate-50 border border-slate-200"
              >
                <RecordedFields
                  fields={[
                    ['Date', record.date],
                    ['Diagnosis', record.diagnosis],
                    ['Symptoms', record.symptoms],
                    ['Treatment', record.treatment],
                    ['Medications', record.medications],
                    ['Notes', record.notes],
                    ['Hospital', record.hospital],
                    ['Doctor', record.doctor],
                    ['Department', record.department],
                    ['Recorded vitals', record.vitals],
                  ]}
                />
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
