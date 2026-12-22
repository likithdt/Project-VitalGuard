package com.vitaguard.backend_java.user;

import com.vitaguard.backend_java.emergency.EmergencyRequest;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final PatientFamilyRelationshipRepository relationshipRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            UserRepository userRepository,
            PatientFamilyRelationshipRepository relationshipRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.relationshipRepository = relationshipRepository;
    }

    public Notification createForUser(Long userId, Long emergencyId, String severity, String title, String message) {
        if (userId == null) return null;
        Notification n = new Notification(userId, emergencyId, severity, title, message);
        return notificationRepository.save(n);
    }

    public boolean notifyPatientAndFamily(EmergencyRequest emergency, String severity, String title, String message) {
        if (emergency == null || emergency.getPatientUid() == null) return false;
        User patient = userRepository.findByUid(emergency.getPatientUid()).orElse(null);
        if (patient == null) return false;

        createForUser(patient.getId(), emergency.getId(), severity, title, message);
        List<PatientFamilyRelationship> rels = relationshipRepository.findByPatientIdAndActiveTrue(patient.getId());
        for (PatientFamilyRelationship rel : rels) {
            if (rel.getFamilyUser() != null) {
                createForUser(rel.getFamilyUser().getId(), emergency.getId(), severity, title, message);
            }
        }
        return true;
    }
}
