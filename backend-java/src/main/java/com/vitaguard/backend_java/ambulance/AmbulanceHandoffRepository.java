package com.vitaguard.backend_java.ambulance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AmbulanceHandoffRepository extends JpaRepository<AmbulanceHandoff, Long> {
    Optional<AmbulanceHandoff> findByEmergencyId(Long emergencyId);
}
