package com.vitaguard.backend_java.user;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.vitaguard.backend_java.doctor.Doctor;
import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "patient_doctor_relationships")
public class PatientDoctorRelationship {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_id", nullable = false)
    @JsonBackReference("patient-doctor-relationships")
    private User patient;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_id", nullable = false)
    @JsonBackReference("doctor-patient-relationships")
    private Doctor doctor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_user_id")
    @JsonBackReference("doctor-user-relationships")
    private User doctorUser;

    private String relationship = "Primary Physician";
    private Boolean primaryDoctor = false;
    private Boolean active = true;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public PatientDoctorRelationship() {}

    public PatientDoctorRelationship(User patient, Doctor doctor, User doctorUser, String relationship, Boolean primaryDoctor) {
        this.patient = patient;
        this.doctor = doctor;
        this.doctorUser = doctorUser;
        this.relationship = relationship;
        this.primaryDoctor = primaryDoctor;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getPatient() { return patient; }
    public void setPatient(User patient) { this.patient = patient; }

    public Doctor getDoctor() { return doctor; }
    public void setDoctor(Doctor doctor) { this.doctor = doctor; }

    public User getDoctorUser() { return doctorUser; }
    public void setDoctorUser(User doctorUser) { this.doctorUser = doctorUser; }

    public String getRelationship() { return relationship; }
    public void setRelationship(String relationship) { this.relationship = relationship; }

    public Boolean getPrimaryDoctor() { return primaryDoctor; }
    public void setPrimaryDoctor(Boolean primaryDoctor) { this.primaryDoctor = primaryDoctor; }

    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
