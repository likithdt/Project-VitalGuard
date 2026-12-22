package com.vitaguard.backend_java.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PatientFriendRelationshipRepository extends JpaRepository<PatientFriendRelationship, Long> {
    List<PatientFriendRelationship> findByPatientIdAndActiveTrue(Long patientId);
    boolean existsByPatientIdAndFriendIdAndActiveTrue(Long patientId, Long friendId);
}
