package com.vitaguard.backend_java.user;

import com.vitaguard.backend_java.emergency.EmergencyRequest;
import com.vitaguard.backend_java.emergency.EmergencyRequestRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/family")
public class FamilyController {

    private final UserRepository userRepository;
    private final PatientFamilyRelationshipRepository relationshipRepository;
    private final EmergencyRequestRepository emergencyRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private FamilyMemberRepository familyMemberRepository;

    public FamilyController(UserRepository userRepository,
                            PatientFamilyRelationshipRepository relationshipRepository,
                            EmergencyRequestRepository emergencyRepository) {
        this.userRepository = userRepository;
        this.relationshipRepository = relationshipRepository;
        this.emergencyRepository = emergencyRepository;
    }

    @PostMapping("/link")
    public ResponseEntity<?> linkFamilyMember(@RequestBody Map<String, Object> request) {
        String currentUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User currentUser = userRepository.findByUid(currentUid).orElse(null);

        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
        }

        // Flow A: FAMILY_MEMBER linking themselves to a patient by patientUid
        if ("FAMILY_MEMBER".equals(currentUser.getRole())) {
            String targetPatientUid = request.get("patientUid") != null ? request.get("patientUid").toString().trim() : "";
            String relationship = request.get("relationship") != null ? request.get("relationship").toString().trim() : "Family Member";
            if (targetPatientUid.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Patient UID is required"));
            }
            User patient = userRepository.findByUid(targetPatientUid).orElse(null);
            if (patient == null || !"PATIENT".equals(patient.getRole())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Patient UID not found"));
            }
            if (relationshipRepository.existsByPatientIdAndFamilyUserIdAndActiveTrue(patient.getId(), currentUser.getId())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Already linked to this patient"));
            }
            PatientFamilyRelationship rel = new PatientFamilyRelationship(
                    patient, currentUser, relationship,
                    currentUser.getPhone(),
                    Boolean.TRUE.equals(request.get("emergencyContact"))
            );
            relationshipRepository.save(rel);
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "message", "Patient linked successfully",
                    "relationshipId", rel.getId(),
                    "patientUid", patient.getUid(),
                    "relationship", rel.getRelationship()
            ));
        }

        if (!"PATIENT".equals(currentUser.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Only patients or family members can manage family links"));
        }

        String familyEmail = (String) request.get("email");
        String relationship = (String) request.get("relationship");
        String contactPhone = (String) request.get("contactPhone");
        Boolean emergencyContact = (Boolean) request.getOrDefault("emergencyContact", false);

        if (familyEmail == null || familyEmail.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Family member email is required"));
        }

        User familyUser = userRepository.findByEmail(familyEmail).orElse(null);
        if (familyUser == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Family member not found. They must register first."));
        }

        if (!"FAMILY_MEMBER".equals(familyUser.getRole())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "User must have FAMILY_MEMBER role"));
        }

        // Check if relationship already exists
        if (relationshipRepository.existsByPatientIdAndFamilyUserIdAndActiveTrue(currentUser.getId(), familyUser.getId())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Family member already linked to this patient"));
        }

        PatientFamilyRelationship rel = new PatientFamilyRelationship(currentUser, familyUser, relationship, contactPhone, emergencyContact);
        relationshipRepository.save(rel);

        return ResponseEntity.ok(Map.of("message", "Family member linked successfully", "relationshipId", rel.getId()));
    }

    @GetMapping("/patients")
    public ResponseEntity<?> getLinkedPatients() {
        String familyUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User familyUser = userRepository.findByUid(familyUid).orElse(null);

        if (familyUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        if (!"FAMILY_MEMBER".equals(familyUser.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Only family members can access this endpoint"));
        }

        List<PatientFamilyRelationship> relationships = relationshipRepository.findByFamilyUserIdAndActiveTrue(familyUser.getId());

        List<Map<String, Object>> patients = relationships.stream()
                .filter(r -> r.getPatient() != null)
                .map(r -> {
                    User p = r.getPatient();
                    Map<String, Object> map = new HashMap<>();
                    map.put("id", p.getId());
                    map.put("uid", p.getUid());
                    map.put("fullName", p.getFullName());
                    map.put("age", p.getAge());
                    map.put("bloodGroup", p.getBloodGroup());
                    map.put("relationship", r.getRelationship());
                    map.put("emergencyContact", r.getEmergencyContact());
                    map.put("contactPhone", r.getContactPhone());
                    return map;
                })
                .collect(Collectors.toList());

        return ResponseEntity.ok(patients);
    }

    @DeleteMapping("/link/{idOrUid}")
    public ResponseEntity<?> unlinkFamilyMember(@PathVariable String idOrUid) {
        String currentUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User currentUser = userRepository.findByUid(currentUid).orElse(null);

        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        // Support unlink by numeric relationshipId OR by patientUid string
        if (idOrUid.matches("\\d+")) {
            Long relationshipId = Long.valueOf(idOrUid);
            Optional<PatientFamilyRelationship> relOpt = relationshipRepository.findById(relationshipId);
            if (relOpt.isPresent()) {
                PatientFamilyRelationship rel = relOpt.get();
                boolean authorized = ("PATIENT".equals(currentUser.getRole()) && currentUser.getId().equals(rel.getPatient().getId()))
                        || ("FAMILY_MEMBER".equals(currentUser.getRole()) && currentUser.getId().equals(rel.getFamilyUser().getId()));
                if (!authorized) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Unauthorized to unlink this relationship"));
                }
                rel.setActive(false);
                relationshipRepository.save(rel);
                return ResponseEntity.ok(Map.of("success", true, "message", "Family member unlinked successfully"));
            }
        }

        User targetPatient = userRepository.findByUid(idOrUid).orElse(null);
        if (targetPatient == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Relationship not found"));
        }
        List<PatientFamilyRelationship> activeRels = relationshipRepository.findByFamilyUserIdAndActiveTrue(currentUser.getId())
                .stream()
                .filter(r -> r.getPatient() != null && targetPatient.getId().equals(r.getPatient().getId()))
                .toList();
        if (activeRels.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Relationship not found"));
        }
        for (PatientFamilyRelationship rel : activeRels) {
            rel.setActive(false);
            relationshipRepository.save(rel);
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Family member unlinked successfully"));
    }

    @GetMapping("/members")
    public ResponseEntity<?> listEmergencyContacts() {
        String currentUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User currentUser = userRepository.findByUid(currentUid).orElse(null);
        if (currentUser == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        if (familyMemberRepository == null) return ResponseEntity.ok(List.of());
        return ResponseEntity.ok(familyMemberRepository.findByUserIdOrderByIdDesc(currentUser.getId()));
    }

    @PostMapping("/members")
    public ResponseEntity<?> addEmergencyContact(@RequestBody Map<String, Object> body) {
        String currentUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User currentUser = userRepository.findByUid(currentUid).orElse(null);
        if (currentUser == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        String name = body.get("name") != null ? body.get("name").toString().trim() : "";
        String phone = body.get("phone") != null ? body.get("phone").toString().trim() : "";
        String relationship = body.get("relationship") != null ? body.get("relationship").toString().trim() : "Family";
        if (name.isEmpty() || phone.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Contact name and phone number are required."));
        }
        FamilyMember member = new FamilyMember(currentUser, name, phone, relationship);
        member.setIsPrimary(Boolean.TRUE.equals(body.get("isPrimary")));
        return ResponseEntity.status(HttpStatus.CREATED).body(familyMemberRepository.save(member));
    }

    @DeleteMapping("/members/{id}")
    public ResponseEntity<?> deleteEmergencyContact(@PathVariable Long id) {
        String currentUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User currentUser = userRepository.findByUid(currentUid).orElse(null);
        if (currentUser == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        return familyMemberRepository.findByIdAndUserId(id, currentUser.getId())
                .<ResponseEntity<?>>map(m -> {
                    familyMemberRepository.delete(m);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Contact not found")));
    }

    @GetMapping("/emergencies/{patientUid}")
    public ResponseEntity<?> getPatientEmergencies(@PathVariable String patientUid) {
        String familyUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User familyUser = userRepository.findByUid(familyUid).orElse(null);

        if (familyUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        if (!"FAMILY_MEMBER".equals(familyUser.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Only family members can access this endpoint"));
        }

        // Verify family member is linked to this patient
        User patient = userRepository.findByUid(patientUid).orElse(null);
        if (patient == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Patient not found"));
        }

        boolean linked = relationshipRepository.existsByPatientIdAndFamilyUserIdAndActiveTrue(patient.getId(), familyUser.getId());
        if (!linked) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Not authorized to view this patient's emergencies"));
        }

        List<EmergencyRequest> emergencies = emergencyRepository.findByPatientUid(patientUid);
        return ResponseEntity.ok(emergencies);
    }

    @GetMapping("/emergency/{emergencyId}")
    public ResponseEntity<?> getEmergencyDetails(@PathVariable Long emergencyId) {
        String familyUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User familyUser = userRepository.findByUid(familyUid).orElse(null);

        if (familyUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        if (!"FAMILY_MEMBER".equals(familyUser.getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Only family members can access this endpoint"));
        }

        Optional<EmergencyRequest> emergencyOpt = emergencyRepository.findById(emergencyId);
        if (emergencyOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Emergency not found"));
        }

        EmergencyRequest emergency = emergencyOpt.get();

        // Verify family member is linked to this patient
        User patient = userRepository.findByUid(emergency.getPatientUid()).orElse(null);
        if (patient == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Patient not found"));
        }

        boolean linked = relationshipRepository.existsByPatientIdAndFamilyUserIdAndActiveTrue(patient.getId(), familyUser.getId());
        if (!linked) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Not authorized to view this emergency"));
        }

        return ResponseEntity.ok(emergency);
    }
}