export function assessVitalsRisk(vitals, thresholds = null, previousRiskScore = null) {
  const hr = Number(vitals?.heartRate);
  const spo2 = Number(vitals?.spo2);
  const temp = Number(vitals?.temperature);
  const anomalies = [];
  let score = 8;

  const customMinHr = thresholds?.minHr ?? 48;
  const customMaxHr = thresholds?.maxHr ?? 120;
  const customMinSpo2 = thresholds?.minSpo2 ?? 91;
  const customMaxTemp = thresholds?.maxTemp ?? 38.4;
  const customMaxSbp = thresholds?.maxSystolicBp ?? 150;
  const customMinSbp = thresholds?.minSystolicBp ?? 90;
  const customMaxGlucose = thresholds?.maxGlucose ?? 220;
  const customMinRr = thresholds?.minRespiratoryRate ?? 10;
  const customMaxRr = thresholds?.maxRespiratoryRate ?? 24;

  if (Number.isFinite(hr)) {
    if (hr >= Math.max(145, customMaxHr + 20) || hr <= Math.min(40, customMinHr - 8)) {
      score += 48;
      anomalies.push(hr >= 145 ? `Severe tachycardia (${hr} bpm)` : `Severe bradycardia (${hr} bpm)`);
    } else if (hr >= customMaxHr || hr <= customMinHr) {
      score += 30;
      anomalies.push(hr >= customMaxHr ? `Elevated heart rate (${hr} bpm)` : `Low heart rate (${hr} bpm)`);
    } else if (!thresholds?.maxHr && (hr >= 102 || hr <= 55)) {
      score += 14;
      anomalies.push(`Mild heart rate deviation (${hr} bpm)`);
    }
  }

  if (Number.isFinite(spo2)) {
    if (spo2 <= Math.min(86, customMinSpo2 - 4)) {
      score += 52;
      anomalies.push(`Critical hypoxemia (SpO2 ${spo2}%)`);
    } else if (spo2 <= customMinSpo2) {
      score += 34;
      anomalies.push(`Desaturation alert (SpO2 ${spo2}%)`);
    } else if (!thresholds?.minSpo2 && spo2 <= 94) {
      score += 16;
      anomalies.push(`Borderline oxygen saturation (${spo2}%)`);
    }
  }

  if (Number.isFinite(temp)) {
    if (temp >= Math.max(40.0, customMaxTemp + 1.4) || temp <= 34.8) {
      score += 32;
      anomalies.push(temp >= 40.0 ? `Hyperpyrexia (${temp.toFixed(1)} °C)` : `Hypothermia (${temp.toFixed(1)} °C)`);
    } else if (temp >= customMaxTemp || temp <= 35.6) {
      score += 18;
      anomalies.push(`Pyrexia / thermal stress (${temp.toFixed(1)} °C)`);
    }
  }

  const sbpVal = vitals?.systolicBp ?? vitals?.bpSystolic;
  if (sbpVal != null && sbpVal !== '' && Number.isFinite(Number(sbpVal))) {
    const sbp = Number(sbpVal);
    if (sbp >= Math.max(180, customMaxSbp + 25) || sbp <= Math.min(82, customMinSbp - 8)) {
      score += 28;
      anomalies.push(sbp >= 180 ? `Hypertensive crisis (${sbp} mmHg)` : `Hypotensive shock risk (${sbp} mmHg)`);
    } else if (sbp >= customMaxSbp || sbp <= customMinSbp) {
      score += 12;
      anomalies.push(`Blood pressure deviation (${sbp} mmHg)`);
    }
  }

  const rrVal = vitals?.respiratoryRate;
  if (rrVal != null && rrVal !== '' && Number.isFinite(Number(rrVal))) {
    const rr = Number(rrVal);
    if (rr >= Math.max(30, customMaxRr + 6) || rr <= Math.min(8, customMinRr - 2)) {
      score += 26;
      anomalies.push(rr >= 30 ? `Severe tachypnea (${rr} breaths/min)` : `Severe bradypnea (${rr} breaths/min)`);
    } else if (rr >= customMaxRr || rr <= customMinRr) {
      score += 14;
      anomalies.push(`Respiratory rate deviation (${rr} breaths/min)`);
    }
  }

  const gluVal = vitals?.glucose;
  if (gluVal != null && gluVal !== '' && Number.isFinite(Number(gluVal))) {
    const glu = Number(gluVal);
    if (glu <= 54 || glu >= Math.max(320, customMaxGlucose + 80)) {
      score += 26;
      anomalies.push(glu <= 54 ? `Severe hypoglycemia (${glu} mg/dL)` : `Critical hyperglycemia (${glu} mg/dL)`);
    } else if (glu <= 70 || glu >= customMaxGlucose) {
      score += 14;
      anomalies.push(`Glycemic deviation (${glu} mg/dL)`);
    }
  }

  const riskScore = Math.max(0, Math.min(100, Math.round(score)));
  const anomalyScore = Number(Math.min(1, anomalies.length * 0.22 + riskScore / 140).toFixed(2));
  const deteriorationProbability = Number(Math.min(0.99, Math.max(0.03, (riskScore / 105) * 0.92)).toFixed(2));
  const predictionWindowMinutes = riskScore >= 75 ? 15 : riskScore >= 52 ? 30 : 60;

  let trend = 'STABLE';
  if (previousRiskScore != null && Number.isFinite(previousRiskScore)) {
    if (riskScore - previousRiskScore >= 10) trend = 'DETERIORATING';
    else if (previousRiskScore - riskScore >= 10) trend = 'IMPROVING';
  } else if (riskScore >= 52) {
    trend = 'DETERIORATING';
  }

  let riskLevel = 'LOW';
  if (riskScore >= 75) riskLevel = 'CRITICAL';
  else if (riskScore >= 52) riskLevel = 'HIGH';
  else if (riskScore >= 28) riskLevel = 'MODERATE';

  let recommendedDepartment = 'General Medicine';
  if ((Number.isFinite(spo2) && spo2 <= customMinSpo2) || (rrVal != null && Number(rrVal) >= customMaxRr)) {
    recommendedDepartment = 'Pulmonology';
  } else if (Number.isFinite(hr) && (hr >= 125 || hr <= 45)) {
    recommendedDepartment = 'Cardiology';
  } else if (riskLevel === 'CRITICAL' || riskLevel === 'HIGH') {
    recommendedDepartment = 'Emergency';
  }

  const shouldTriggerSos = riskLevel === 'CRITICAL';
  const summary =
    anomalies.length > 0
      ? `${riskLevel} clinical risk (${riskScore}/100): ${anomalies.join('; ')}.`
      : `Nominal physiological baseline (${riskScore}/100). All tracked telemetry within normal limits.`;

  return {
    riskScore,
    anomalyScore,
    deteriorationProbability,
    predictionWindowMinutes,
    trend,
    riskLevel,
    anomalies,
    recommendedDepartment,
    shouldTriggerSos,
    summary,
  };
}
