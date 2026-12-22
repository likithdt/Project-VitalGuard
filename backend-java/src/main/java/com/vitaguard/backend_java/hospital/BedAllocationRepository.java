package com.vitaguard.backend_java.hospital;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BedAllocationRepository extends JpaRepository<BedAllocation, Long> {
    List<BedAllocation> findByEmergencyId(Long emergencyId);
    List<BedAllocation> findByEmergencyIdAndStatusIn(Long emergencyId, List<String> statuses);
    List<BedAllocation> findByHospitalIdAndStatusIn(Long hospitalId, List<String> statuses);
}
