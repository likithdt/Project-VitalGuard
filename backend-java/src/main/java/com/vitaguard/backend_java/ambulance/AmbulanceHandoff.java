package com.vitaguard.backend_java.ambulance;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ambulance_handoffs")
public class AmbulanceHandoff {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private Long emergencyId;

    @Column(nullable = false)
    private Long ambulanceId;

    private Long driverId;
    private Long receivingDoctorId;

    @Column(columnDefinition = "TEXT")
    private String prehospitalVitals;

    @Column(columnDefinition = "TEXT")
    private String interventions;

    @Column(columnDefinition = "TEXT")
    private String handoverNotes;

    private LocalDateTime pickedUpAt;
    private LocalDateTime arrivedHospitalAt;
    private LocalDateTime handedOverAt;
    private LocalDateTime updatedAt;

    public AmbulanceHandoff() {}

    public AmbulanceHandoff(Long emergencyId, Long ambulanceId) {
        this.emergencyId = emergencyId;
        this.ambulanceId = ambulanceId;
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getEmergencyId() { return emergencyId; }
    public void setEmergencyId(Long emergencyId) { this.emergencyId = emergencyId; }

    public Long getAmbulanceId() { return ambulanceId; }
    public void setAmbulanceId(Long ambulanceId) { this.ambulanceId = ambulanceId; }

    public Long getDriverId() { return driverId; }
    public void setDriverId(Long driverId) { this.driverId = driverId; }

    public Long getReceivingDoctorId() { return receivingDoctorId; }
    public void setReceivingDoctorId(Long receivingDoctorId) { this.receivingDoctorId = receivingDoctorId; }

    public String getPrehospitalVitals() { return prehospitalVitals; }
    public void setPrehospitalVitals(String prehospitalVitals) { this.prehospitalVitals = prehospitalVitals; }

    public String getInterventions() { return interventions; }
    public void setInterventions(String interventions) { this.interventions = interventions; }

    public String getHandoverNotes() { return handoverNotes; }
    public void setHandoverNotes(String handoverNotes) { this.handoverNotes = handoverNotes; }

    public LocalDateTime getPickedUpAt() { return pickedUpAt; }
    public void setPickedUpAt(LocalDateTime pickedUpAt) { this.pickedUpAt = pickedUpAt; }

    public LocalDateTime getArrivedHospitalAt() { return arrivedHospitalAt; }
    public void setArrivedHospitalAt(LocalDateTime arrivedHospitalAt) { this.arrivedHospitalAt = arrivedHospitalAt; }

    public LocalDateTime getHandedOverAt() { return handedOverAt; }
    public void setHandedOverAt(LocalDateTime handedOverAt) { this.handedOverAt = handedOverAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
