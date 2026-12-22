package com.vitaguard.backend_java.medical;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "chat_messages")
public class ChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private String patientUid;

    @Column(nullable = false, length = 32)
    private String sender; // USER or ASSISTANT

    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    private String riskLevel;
    private Integer riskScore;
    private LocalDateTime createdAt;

    public ChatMessage() {}

    public ChatMessage(Long userId, String patientUid, String sender, String message, String riskLevel, Integer riskScore) {
        this.userId = userId;
        this.patientUid = patientUid;
        this.sender = sender;
        this.message = message;
        this.riskLevel = riskLevel;
        this.riskScore = riskScore;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getPatientUid() { return patientUid; }
    public void setPatientUid(String patientUid) { this.patientUid = patientUid; }

    public String getSender() { return sender; }
    public void setSender(String sender) { this.sender = sender; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getRiskLevel() { return riskLevel; }
    public void setRiskLevel(String riskLevel) { this.riskLevel = riskLevel; }

    public Integer getRiskScore() { return riskScore; }
    public void setRiskScore(Integer riskScore) { this.riskScore = riskScore; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
