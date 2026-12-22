package com.vitaguard.backend_java.medical;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    List<ChatMessage> findByPatientUidOrderByCreatedAtAscIdAsc(String patientUid);
    long deleteByPatientUid(String patientUid);
}
