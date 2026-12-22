package com.vitaguard.backend_java.medical;

import com.vitaguard.backend_java.user.Vital;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class DeterministicRiskAnalysisService implements RiskAnalysisService {

    @Override
    public RiskResult analyzeRisk(Vital current, List<Vital> history) {
        return analyzeRisk(current, history, null);
    }

    @Override
    public RiskResult analyzeRisk(Vital current, List<Vital> history, PatientVitalThreshold thresholds) {
        int score = 0;
        List<String> anomalies = new ArrayList<>();
        List<String> explanations = new ArrayList<>();

        double hr = current.getHeartRate() != null ? current.getHeartRate() : 75.0;
        double spo2 = current.getSpo2() != null ? current.getSpo2() : 98.0;
        double temp = current.getTemperature() != null ? current.getTemperature() : 36.6;

        double maxHr = thresholds != null && thresholds.getMaxHr() != null ? thresholds.getMaxHr() : 100.0;
        double minHr = thresholds != null && thresholds.getMinHr() != null ? thresholds.getMinHr() : 50.0;
        double extremeMaxHr = thresholds != null && thresholds.getMaxHr() != null ? Math.max(140.0, thresholds.getMaxHr() + 20.0) : 140.0;
        double extremeMinHr = thresholds != null && thresholds.getMinHr() != null ? Math.min(40.0, thresholds.getMinHr() - 8.0) : 40.0;

        double minSpo2 = thresholds != null && thresholds.getMinSpo2() != null ? thresholds.getMinSpo2() : 92.0;
        double criticalSpo2 = thresholds != null && thresholds.getMinSpo2() != null ? Math.min(85.0, thresholds.getMinSpo2() - 4.0) : 85.0;
        double maxTemp = thresholds != null && thresholds.getMaxTemp() != null ? thresholds.getMaxTemp() : 38.0;
        double extremeMaxTemp = thresholds != null && thresholds.getMaxTemp() != null ? Math.max(39.5, thresholds.getMaxTemp() + 1.4) : 39.5;

        // 1. Heart Rate Analysis
        if (hr > extremeMaxHr || hr < extremeMinHr) {
            score += 40;
            anomalies.add("Extreme Heart Rate: " + hr + " BPM");
            explanations.add("Critical heart rate deviation detected.");
        } else if (hr > maxHr || hr < minHr) {
            score += 15;
            anomalies.add("Abnormal Heart Rate: " + hr + " BPM");
            explanations.add("Moderate heart rate deviation detected.");
        }

        // 2. SpO2 Analysis
        if (spo2 < criticalSpo2) {
            score += 40;
            anomalies.add("Critical SpO2: " + spo2 + "%");
            explanations.add("Severe oxygen desaturation detected.");
        } else if (spo2 < minSpo2) {
            score += 20;
            anomalies.add("Low SpO2: " + spo2 + "%");
            explanations.add("Sub-optimal oxygen saturation levels.");
        } else if (thresholds == null && spo2 < 95) {
            score += 10;
            anomalies.add("Borderline SpO2: " + spo2 + "%");
            explanations.add("Oxygen levels are slightly below normal.");
        }

        // 3. Temperature Analysis
        if (temp > extremeMaxTemp || temp < 35.0) {
            score += 20;
            anomalies.add("Extreme Temperature: " + temp + " °C");
            explanations.add("Severe body temperature anomaly.");
        } else if (temp > maxTemp) {
            score += 10;
            anomalies.add("Elevated Temperature: " + temp + " °C");
            explanations.add("Fever detected.");
        }

        // 4. Optional Expanded Vitals (BP, Respiratory Rate, Glucose) with custom thresholds
        double maxSbp = thresholds != null && thresholds.getMaxSystolicBp() != null ? thresholds.getMaxSystolicBp() : 150.0;
        double minSbp = thresholds != null && thresholds.getMinSystolicBp() != null ? thresholds.getMinSystolicBp() : 90.0;
        if (current.getBpSystolic() != null) {
            double sbp = current.getBpSystolic();
            if (sbp >= Math.max(180.0, maxSbp + 25.0) || sbp <= Math.min(82.0, minSbp - 8.0)) {
                score += 28;
                anomalies.add(sbp >= 180.0 ? "Hypertensive crisis (" + sbp + " mmHg)" : "Hypotensive shock risk (" + sbp + " mmHg)");
                explanations.add("Critical blood pressure deviation detected.");
            } else if (sbp > maxSbp || sbp < minSbp) {
                score += 12;
                anomalies.add("Blood pressure deviation (" + sbp + " mmHg)");
                explanations.add("Abnormal systolic blood pressure detected.");
            }
        }

        double maxRr = thresholds != null && thresholds.getMaxRespiratoryRate() != null ? thresholds.getMaxRespiratoryRate() : 24.0;
        double minRr = thresholds != null && thresholds.getMinRespiratoryRate() != null ? thresholds.getMinRespiratoryRate() : 10.0;
        if (current.getRespiratoryRate() != null) {
            double rr = current.getRespiratoryRate();
            if (rr >= Math.max(30.0, maxRr + 6.0) || rr <= Math.min(8.0, minRr - 2.0)) {
                score += 26;
                anomalies.add(rr >= 30.0 ? "Severe tachypnea (" + rr + " breaths/min)" : "Severe bradypnea (" + rr + " breaths/min)");
                explanations.add("Critical respiratory rate anomaly detected.");
            } else if (rr > maxRr || rr < minRr) {
                score += 14;
                anomalies.add("Respiratory rate deviation (" + rr + " breaths/min)");
                explanations.add("Abnormal respiratory rate detected.");
            }
        }

        double maxGlu = thresholds != null && thresholds.getMaxGlucose() != null ? thresholds.getMaxGlucose() : 220.0;
        if (current.getGlucose() != null) {
            double glu = current.getGlucose();
            if (glu <= 54.0 || glu >= Math.max(320.0, maxGlu + 80.0)) {
                score += 26;
                anomalies.add(glu <= 54.0 ? "Severe hypoglycemia (" + glu + " mg/dL)" : "Critical hyperglycemia (" + glu + " mg/dL)");
                explanations.add("Critical blood glucose anomaly detected.");
            } else if (glu <= 70.0 || glu > maxGlu) {
                score += 14;
                anomalies.add("Glycemic deviation (" + glu + " mg/dL)");
                explanations.add("Abnormal blood glucose level detected.");
            }
        }

        // 5. Rate of Change / Trend Analysis
        if (history != null && !history.isEmpty()) {
            Vital last = history.get(0); // Assuming sorted desc (latest first)
            double prevSpo2 = last.getSpo2() != null ? last.getSpo2() : 98.0;
            double prevHr = last.getHeartRate() != null ? last.getHeartRate() : 75.0;
            double prevTemp = last.getTemperature() != null ? last.getTemperature() : 36.6;

            double spo2Diff = prevSpo2 - spo2; // positive means dropping
            double hrDiff = Math.abs(hr - prevHr);
            double tempDiff = Math.abs(temp - prevTemp);

            if (spo2Diff >= 3.0) {
                score += 15;
                anomalies.add("Rapid SpO2 drop: -" + spo2Diff + "%");
                explanations.add("Oxygen levels are falling rapidly.");
            }
            if (hrDiff >= 20.0) {
                score += 15;
                anomalies.add("Sudden heart rate change: " + (hr > prevHr ? "+" : "-") + hrDiff + " BPM");
                explanations.add("Significant pulse instability detected.");
            }
            if (tempDiff >= 1.0) {
                score += 10;
                anomalies.add("Sudden temperature change: " + (temp > prevTemp ? "+" : "-") + tempDiff + " °C");
                explanations.add("Rapid thermal fluctuation detected.");
            }
        }

        // Cap score at 100
        int finalScore = Math.min(100, score);

        // Determine Severity
        String severity = "LOW";
        if (finalScore >= 80) {
            severity = "CRITICAL";
        } else if (finalScore >= 50) {
            severity = "HIGH";
        } else if (finalScore >= 25) {
            severity = "MODERATE";
        }

        String explanationSummary = explanations.isEmpty() ? "Vitals are within stable ranges." : String.join(" ", explanations);

        return new RiskResult(finalScore, severity, anomalies, explanationSummary);
    }
}
