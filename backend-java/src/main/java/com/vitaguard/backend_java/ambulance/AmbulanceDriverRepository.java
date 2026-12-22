package com.vitaguard.backend_java.ambulance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AmbulanceDriverRepository extends JpaRepository<AmbulanceDriver, Long> {
    Optional<AmbulanceDriver> findByUserId(Long userId);
    Optional<AmbulanceDriver> findByUid(String uid);
}
