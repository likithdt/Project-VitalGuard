package com.vitaguard.backend_java.emergency;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "emergency_events")
public class EmergencyEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long emergencyId;

    private String status;

    @Column(columnDefinition = "TEXT")
    private String description;

    private String actor;

    private LocalDateTime timestamp;

    public EmergencyEvent() {}

    public EmergencyEvent(Long emergencyId, String status, String description) {
        this(emergencyId, status, description, null);
    }

    public EmergencyEvent(Long emergencyId, String status, String description, String actor) {
        this.emergencyId = emergencyId;
        this.status = status;
        this.description = description;
        this.actor = actor;
        this.timestamp = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getEmergencyId() { return emergencyId; }
    public void setEmergencyId(Long emergencyId) { this.emergencyId = emergencyId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getActor() { return actor; }
    public void setActor(String actor) { this.actor = actor; }

    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }
}
