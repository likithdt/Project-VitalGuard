package com.vitaguard.backend_java.medical;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PatientVitalThresholdRepository extends JpaRepository<PatientVitalThreshold, Long> {
    Optional<PatientVitalThreshold> findByUserId(Long userId);
    Optional<PatientVitalThreshold> findByPatientUid(String patientUid);
}
