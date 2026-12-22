package com.vitaguard.backend_java.medical;

import com.vitaguard.backend_java.user.User;
import com.vitaguard.backend_java.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/patients")
public class MedicalController {

    private final MedicalProfileRepository medicalProfileRepository;
    private final UserRepository userRepository;
    private final MedicalHistoryRepository medicalHistoryRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private PatientVitalThresholdRepository thresholdRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.vitaguard.backend_java.user.PatientFamilyRelationshipRepository relationshipRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.vitaguard.backend_java.admin.AuditLogService auditLogService;

    public MedicalController(
            MedicalProfileRepository medicalProfileRepository,
            UserRepository userRepository,
            MedicalHistoryRepository medicalHistoryRepository
    ) {
        this.medicalProfileRepository = medicalProfileRepository;
        this.userRepository = userRepository;
        this.medicalHistoryRepository = medicalHistoryRepository;
    }

    @GetMapping("/me/medical-profile")
    public ResponseEntity<?> getMyMedicalProfile() {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        return getMedicalProfileByUid(uid);
    }

    @PutMapping("/me/medical-profile")
    public ResponseEntity<?> updateMyMedicalProfile(@RequestBody MedicalProfile profileUpdates) {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        return updateMedicalProfileByUid(uid, profileUpdates);
    }

    @GetMapping("/me/medical-history")
    public ResponseEntity<?> getMyMedicalHistory() {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        return ResponseEntity.ok(medicalHistoryRepository.findByPatientUid(uid));
    }

    @PostMapping("/me/medical-history")
    public ResponseEntity<?> addMyMedicalHistory(@RequestBody MedicalHistory entry) {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        entry.setPatientUid(uid);
        if (entry.getDate() == null || entry.getDate().isEmpty()) {
            entry.setDate(new java.text.SimpleDateFormat("yyyy-MM-dd").format(new java.util.Date()));
        }
        MedicalHistory saved = medicalHistoryRepository.save(entry);
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/{uid}/medical-history")
    public ResponseEntity<?> getPatientMedicalHistory(@PathVariable String uid) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User requester = userRepository.findByUid(requesterUid).orElse(null);

        if (requester == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        boolean authorized = requesterUid.equals(uid)
                || "DOCTOR".equals(requester.getRole())
                || "HOSPITAL_ADMIN".equals(requester.getRole())
                || "SYSTEM_ADMIN".equals(requester.getRole())
                || "ADMIN".equals(requester.getRole())
                || isLinkedFamilyMember(requester, uid);

        if (!authorized) {
            Map<String, String> err = new HashMap<>();
            err.put("error", "Access denied: Unauthorized to view this patient's medical history");
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(err);
        }

        return ResponseEntity.ok(medicalHistoryRepository.findByPatientUid(uid));
    }

    @PostMapping("/{uid}/medical-history")
    public ResponseEntity<?> addPatientMedicalHistory(@PathVariable String uid, @RequestBody MedicalHistory entry) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User requester = userRepository.findByUid(requesterUid).orElse(null);

        if (requester == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        boolean authorized = "DOCTOR".equals(requester.getRole())
                || "HOSPITAL_ADMIN".equals(requester.getRole())
                || "SYSTEM_ADMIN".equals(requester.getRole())
                || "ADMIN".equals(requester.getRole());

        if (!authorized) {
            Map<String, String> err = new HashMap<>();
            err.put("error", "Access denied: Unauthorized to add medical history for this patient");
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(err);
        }

        entry.setPatientUid(uid);
        if (entry.getDate() == null || entry.getDate().isEmpty()) {
            entry.setDate(new java.text.SimpleDateFormat("yyyy-MM-dd").format(new java.util.Date()));
        }
        MedicalHistory saved = medicalHistoryRepository.save(entry);
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/{uid}/medical-profile")
    public ResponseEntity<?> getPatientMedicalProfile(@PathVariable String uid) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User requester = userRepository.findByUid(requesterUid).orElse(null);
        
        if (requester == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        // Authorization checks:
        // 1. Patient querying their own profile
        // 2. Family member querying linked patient profile
        // 3. Doctor querying patient profile
        // 4. Hospital Admin querying patient profile
        boolean authorized = requesterUid.equals(uid)
                || "DOCTOR".equals(requester.getRole())
                || "HOSPITAL_ADMIN".equals(requester.getRole())
                || "SYSTEM_ADMIN".equals(requester.getRole())
                || "ADMIN".equals(requester.getRole())
                || isLinkedFamilyMember(requester, uid);

        if (!authorized) {
            Map<String, String> err = new HashMap<>();
            err.put("error", "Access denied: Unauthorized to view this patient's medical profile");
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(err);
        }

        return getMedicalProfileByUid(uid);
    }

    @PutMapping("/{uid}/medical-profile")
    public ResponseEntity<?> updatePatientMedicalProfile(@PathVariable String uid, @RequestBody MedicalProfile profileUpdates) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User requester = userRepository.findByUid(requesterUid).orElse(null);

        if (requester == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        boolean authorized = requesterUid.equals(uid)
                || "DOCTOR".equals(requester.getRole())
                || "HOSPITAL_ADMIN".equals(requester.getRole())
                || "SYSTEM_ADMIN".equals(requester.getRole())
                || "ADMIN".equals(requester.getRole());

        if (!authorized) {
            Map<String, String> err = new HashMap<>();
            err.put("error", "Access denied: Unauthorized to update this patient's medical profile");
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(err);
        }

        return updateMedicalProfileByUid(uid, profileUpdates);
    }

    private ResponseEntity<?> getMedicalProfileByUid(String uid) {
        return medicalProfileRepository.findByUserUid(uid)
                .map(ResponseEntity::ok)
                .orElseGet(() -> {
                    // Create a blank profile if none exists
                    User user = userRepository.findByUid(uid).orElse(null);
                    if (user == null) {
                        return ResponseEntity.notFound().build();
                    }
                    MedicalProfile profile = new MedicalProfile(user);
                    medicalProfileRepository.save(profile);
                    return ResponseEntity.ok(profile);
                });
    }

    private ResponseEntity<?> updateMedicalProfileByUid(String uid, MedicalProfile updates) {
        User user = userRepository.findByUid(uid).orElse(null);
        if (user == null) {
            return ResponseEntity.notFound().build();
        }

        MedicalProfile profile = medicalProfileRepository.findByUserUid(uid)
                .orElse(new MedicalProfile(user));

        profile.setExistingConditions(updates.getExistingConditions());
        profile.setPreviousHeartProblems(updates.getPreviousHeartProblems());
        profile.setDiabetes(updates.getDiabetes());
        profile.setHypertension(updates.getHypertension());
        profile.setAsthma(updates.getAsthma());
        profile.setPreviousSurgeries(updates.getPreviousSurgeries());
        profile.setPreviousHospitalizations(updates.getPreviousHospitalizations());
        profile.setAllergies(updates.getAllergies());
        profile.setCurrentMedications(updates.getCurrentMedications());
        profile.setChestPain(updates.getChestPain());
        profile.setShortnessOfBreath(updates.getShortnessOfBreath());
        profile.setPalpitations(updates.getPalpitations());
        profile.setDizziness(updates.getDizziness());
        profile.setFainting(updates.getFainting());
        profile.setHeadache(updates.getHeadache());
        profile.setSeizures(updates.getSeizures());
        profile.setAbdominalPain(updates.getAbdominalPain());
        profile.setCustomSymptoms(updates.getCustomSymptoms());

        medicalProfileRepository.save(profile);
        return ResponseEntity.ok(profile);
    }

    @GetMapping({"/me/thresholds", "/{uid}/thresholds"})
    public ResponseEntity<?> getPatientThresholds(@PathVariable(required = false) String uid) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User requester = userRepository.findByUid(requesterUid).orElse(null);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        String targetUid = (uid != null && !uid.isBlank()) ? uid : requesterUid;
        User target = userRepository.findByUid(targetUid).orElse(null);
        if (target == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Patient not found"));

        boolean authorized = requesterUid.equals(targetUid)
                || "DOCTOR".equals(requester.getRole())
                || "HOSPITAL_ADMIN".equals(requester.getRole())
                || "SYSTEM_ADMIN".equals(requester.getRole())
                || "ADMIN".equals(requester.getRole())
                || isLinkedFamilyMember(requester, targetUid);
        if (!authorized) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied."));
        }

        if (thresholdRepository == null) {
            return ResponseEntity.ok(Map.of("userId", target.getId(), "patientUid", target.getUid()));
        }
        return ResponseEntity.ok(thresholdRepository.findByUserId(target.getId())
                .<Object>map(t -> t)
                .orElse(Map.of("userId", target.getId(), "patientUid", target.getUid())));
    }

    @PutMapping({"/me/thresholds", "/{uid}/thresholds"})
    public ResponseEntity<?> updatePatientThresholds(@PathVariable(required = false) String uid,
                                                     @RequestBody Map<String, Object> body) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User requester = userRepository.findByUid(requesterUid).orElse(null);
        if (requester == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        boolean isClinicalOrAdmin = "DOCTOR".equals(requester.getRole())
                || "HOSPITAL_ADMIN".equals(requester.getRole())
                || "SYSTEM_ADMIN".equals(requester.getRole())
                || "ADMIN".equals(requester.getRole());
        if (!isClinicalOrAdmin) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Only clinical staff or administrators can configure thresholds."));
        }

        String targetUid = (uid != null && !uid.isBlank()) ? uid : requesterUid;
        User target = userRepository.findByUid(targetUid).orElse(null);
        if (target == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Patient not found"));

        PatientVitalThreshold threshold = thresholdRepository.findByUserId(target.getId())
                .orElse(new PatientVitalThreshold(target.getId(), target.getUid()));

        if (body.containsKey("minHr")) threshold.setMinHr(toDoubleOrNull(body.get("minHr")));
        if (body.containsKey("maxHr")) threshold.setMaxHr(toDoubleOrNull(body.get("maxHr")));
        if (body.containsKey("minSpo2")) threshold.setMinSpo2(toDoubleOrNull(body.get("minSpo2")));
        if (body.containsKey("maxTemp")) threshold.setMaxTemp(toDoubleOrNull(body.get("maxTemp")));
        if (body.containsKey("minSystolicBp")) threshold.setMinSystolicBp(toDoubleOrNull(body.get("minSystolicBp")));
        if (body.containsKey("maxSystolicBp")) threshold.setMaxSystolicBp(toDoubleOrNull(body.get("maxSystolicBp")));
        if (body.containsKey("maxGlucose")) threshold.setMaxGlucose(toDoubleOrNull(body.get("maxGlucose")));
        if (body.containsKey("minRespiratoryRate")) threshold.setMinRespiratoryRate(toDoubleOrNull(body.get("minRespiratoryRate")));
        if (body.containsKey("maxRespiratoryRate")) threshold.setMaxRespiratoryRate(toDoubleOrNull(body.get("maxRespiratoryRate")));
        threshold.setUpdatedByDoctorId(requester.getDoctorId());
        threshold.setUpdatedAt(java.time.LocalDateTime.now());
        thresholdRepository.save(threshold);

        if (auditLogService != null) {
            auditLogService.logAction(requester.getUid(), requester.getFullName(), "PATIENT_THRESHOLDS_UPDATED",
                    target.getId(), target.getUid(), target.getRole(), null, null,
                    "Updated clinical telemetry thresholds for " + target.getFullName());
        }
        return ResponseEntity.ok(threshold);
    }

    private Double toDoubleOrNull(Object val) {
        if (val == null || val.toString().isBlank()) return null;
        return Double.valueOf(val.toString());
    }

    private boolean isLinkedFamilyMember(User requester, String patientUid) {
        if (!"FAMILY_MEMBER".equals(requester.getRole())) {
            return false;
        }
        User patient = userRepository.findByUid(patientUid).orElse(null);
        if (patient == null) {
            return false;
        }
        if (relationshipRepository != null && relationshipRepository.existsByPatientIdAndFamilyUserIdAndActiveTrue(patient.getId(), requester.getId())) {
            return true;
        }
        return patient.getFamilyMembers().stream()
                .anyMatch(member -> (member.getPhone() != null && member.getPhone().equals(requester.getFcmToken()))
                        || (member.getName() != null && member.getName().equals(requester.getFullName())));
    }
}
