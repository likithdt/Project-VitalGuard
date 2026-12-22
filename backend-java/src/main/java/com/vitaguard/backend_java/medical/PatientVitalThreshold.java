package com.vitaguard.backend_java.medical;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "patient_vital_thresholds")
public class PatientVitalThreshold {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private Long userId;

    @Column(nullable = false)
    private String patientUid;

    private Double minHr;
    private Double maxHr;
    private Double minSpo2;
    private Double maxTemp;
    private Double minSystolicBp;
    private Double maxSystolicBp;
    private Double maxGlucose;
    private Double minRespiratoryRate;
    private Double maxRespiratoryRate;
    private Long updatedByDoctorId;
    private LocalDateTime updatedAt;

    public PatientVitalThreshold() {}

    public PatientVitalThreshold(Long userId, String patientUid) {
        this.userId = userId;
        this.patientUid = patientUid;
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getPatientUid() { return patientUid; }
    public void setPatientUid(String patientUid) { this.patientUid = patientUid; }

    public Double getMinHr() { return minHr; }
    public void setMinHr(Double minHr) { this.minHr = minHr; }

    public Double getMaxHr() { return maxHr; }
    public void setMaxHr(Double maxHr) { this.maxHr = maxHr; }

    public Double getMinSpo2() { return minSpo2; }
    public void setMinSpo2(Double minSpo2) { this.minSpo2 = minSpo2; }

    public Double getMaxTemp() { return maxTemp; }
    public void setMaxTemp(Double maxTemp) { this.maxTemp = maxTemp; }

    public Double getMinSystolicBp() { return minSystolicBp; }
    public void setMinSystolicBp(Double minSystolicBp) { this.minSystolicBp = minSystolicBp; }

    public Double getMaxSystolicBp() { return maxSystolicBp; }
    public void setMaxSystolicBp(Double maxSystolicBp) { this.maxSystolicBp = maxSystolicBp; }

    public Double getMaxGlucose() { return maxGlucose; }
    public void setMaxGlucose(Double maxGlucose) { this.maxGlucose = maxGlucose; }

    public Double getMinRespiratoryRate() { return minRespiratoryRate; }
    public void setMinRespiratoryRate(Double minRespiratoryRate) { this.minRespiratoryRate = minRespiratoryRate; }

    public Double getMaxRespiratoryRate() { return maxRespiratoryRate; }
    public void setMaxRespiratoryRate(Double maxRespiratoryRate) { this.maxRespiratoryRate = maxRespiratoryRate; }

    public Long getUpdatedByDoctorId() { return updatedByDoctorId; }
    public void setUpdatedByDoctorId(Long updatedByDoctorId) { this.updatedByDoctorId = updatedByDoctorId; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
