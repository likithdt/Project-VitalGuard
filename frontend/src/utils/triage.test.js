import { describe, expect, it } from 'vitest';
import { assessVitalsRisk } from './triage';

describe('assessVitalsRisk', () => {
  it('evaluates nominal vitals as LOW risk', () => {
    const res = assessVitalsRisk({ heartRate: 74, spo2: 98, temperature: 36.7 });
    expect(res.riskLevel).toBe('LOW');
    expect(res.shouldTriggerSos).toBe(false);
    expect(res.anomalies).toHaveLength(0);
  });

  it('escalates to CRITICAL and recommends Pulmonology on severe hypoxemia', () => {
    const res = assessVitalsRisk({ heartRate: 150, spo2: 84, temperature: 39.2 });
    expect(res.riskLevel).toBe('CRITICAL');
    expect(res.shouldTriggerSos).toBe(true);
    expect(res.recommendedDepartment).toBe('Pulmonology');
  });

  it('respects custom patient threshold overrides and optional BP/glucose/respiratory rate', () => {
    const res = assessVitalsRisk(
      { heartRate: 110, spo2: 93, temperature: 37.9, systolicBp: 185, respiratoryRate: 32, glucose: 340 },
      { maxHr: 105, minSpo2: 94, maxSystolicBp: 140, maxRespiratoryRate: 22, maxGlucose: 200 }
    );
    expect(res.riskLevel).toBe('CRITICAL');
    expect(res.anomalies.some((a) => a.includes('Hypertensive crisis'))).toBe(true);
    expect(res.anomalies.some((a) => a.includes('tachypnea'))).toBe(true);
    expect(res.anomalies.some((a) => a.includes('hyperglycemia'))).toBe(true);
  });
});
