package com.vitaguard.backend_java.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PatientDoctorRelationshipRepository extends JpaRepository<PatientDoctorRelationship, Long> {
    List<PatientDoctorRelationship> findByPatientIdAndActiveTrue(Long patientId);
    List<PatientDoctorRelationship> findByDoctorIdAndActiveTrue(Long doctorId);
    boolean existsByPatientIdAndDoctorIdAndActiveTrue(Long patientId, Long doctorId);
}
