package com.vitaguard.backend_java.auth;

import com.vitaguard.backend_java.user.User;
import com.vitaguard.backend_java.user.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;
    private final PasswordSetupService passwordSetupService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.vitaguard.backend_java.security.JwtService jwtService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private AuthSessionRepository authSessionRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.vitaguard.backend_java.admin.AuditLogService auditLogService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.vitaguard.backend_java.medical.MedicalProfileRepository medicalProfileRepository;

    public AuthController(AuthService authService, UserRepository userRepository, PasswordSetupService passwordSetupService) {
        this.authService = authService;
        this.userRepository = userRepository;
        this.passwordSetupService = passwordSetupService;
    }

    @GetMapping("/bootstrap-status")
    public ResponseEntity<?> getBootstrapStatus() {
        long adminCount = userRepository.countByRole("SYSTEM_ADMIN") + userRepository.countByRole("ADMIN");
        return ResponseEntity.ok(Map.of("needsBootstrap", adminCount == 0));
    }

    @PostMapping("/bootstrap-admin")
    public ResponseEntity<?> bootstrapAdmin(@RequestBody Map<String, Object> body) {
        long adminCount = userRepository.countByRole("SYSTEM_ADMIN") + userRepository.countByRole("ADMIN");
        if (adminCount > 0) {
            return ResponseEntity.status(403).body(Map.of("error", "System Administrator already initialized. Sign in with existing admin credentials."));
        }
        String email = body.get("email") != null ? body.get("email").toString().trim().toLowerCase() : "";
        String fullName = body.get("fullName") != null ? body.get("fullName").toString().trim() : "";
        String password = body.get("password") != null ? body.get("password").toString() : "";
        if (email.isEmpty() || fullName.isEmpty() || password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("error", "Full name, email, and password (min 6 chars) are required."));
        }
        if (userRepository.existsByEmail(email)) {
            return ResponseEntity.status(409).body(Map.of("error", "An account with this email already exists."));
        }

        String uid = "SYS_" + java.util.UUID.randomUUID().toString().substring(0, 5).toUpperCase();
        String encoded = passwordEncoder != null ? passwordEncoder.encode(password) : password;
        User admin = new User(uid, email, encoded, "SYSTEM_ADMIN");
        admin.setStatus("ACTIVE");
        admin.setFullName(fullName);
        if (body.get("phone") != null) admin.setPhone(body.get("phone").toString().trim());
        if (body.get("address") != null) admin.setAddress(body.get("address").toString().trim());
        if (body.get("latitude") instanceof Number n) admin.setLatitude(n.doubleValue());
        if (body.get("longitude") instanceof Number n) admin.setLongitude(n.doubleValue());
        userRepository.save(admin);

        if (auditLogService != null) {
            auditLogService.logAction(admin.getUid(), admin.getFullName(), "SYSTEM_ADMIN_BOOTSTRAPPED",
                    admin.getId(), admin.getEmail(), admin.getRole(), null, admin.getStatus(),
                    "Initial System Administrator provisioned");
        }

        String token = jwtService != null ? jwtService.generateToken(admin) : "";
        return ResponseEntity.status(201).body(new AuthResponse(
                token, admin.getUid(), admin.getEmail(), admin.getRole(), admin.getFullName(),
                admin.getHospitalId(), admin.getAmbulanceId(), admin.getId(), admin.getDoctorId()
        ));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(@RequestHeader(value = "Authorization", required = false) String authHeader,
                                    jakarta.servlet.http.HttpServletRequest request) {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUid(uid).orElse(null);

        if (authHeader != null && authHeader.startsWith("Bearer ") && authSessionRepository != null && user != null) {
            String token = authHeader.substring(7).trim();
            String tokenHash = com.vitaguard.backend_java.security.JwtAuthenticationFilter.sha256Hex(token);
            AuthSession session = authSessionRepository.findByTokenHash(tokenHash)
                    .orElse(new AuthSession(user.getId(), tokenHash, java.time.LocalDateTime.now().plusDays(1)));
            session.setRevoked(true);
            session.setRevokedAt(java.time.LocalDateTime.now());
            session.setIpAddress(request != null ? request.getRemoteAddr() : null);
            session.setUserAgent(request != null ? request.getHeader("User-Agent") : null);
            authSessionRepository.save(session);
        }

        if (auditLogService != null && user != null) {
            auditLogService.logAction(user.getUid(), user.getFullName(), "USER_LOGOUT",
                    user.getId(), user.getEmail(), user.getRole(), null, null,
                    "Session revoked on sign out");
        }
        return ResponseEntity.ok(Map.of("success", true));
    }

    @GetMapping("/setup-password")
    public ResponseEntity<?> verifySetupToken(@RequestParam String token) {
        try {
            Map<String, Object> details = passwordSetupService.getTokenDetails(token);
            return ResponseEntity.ok(details);
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode()).body(Map.of("error", e.getReason()));
        }
    }

    @PostMapping("/setup-password")
    public ResponseEntity<?> completePasswordSetup(@RequestBody Map<String, String> body) {
        try {
            String token = body.get("token");
            String newPassword = body.get("newPassword") != null ? body.get("newPassword") : body.get("password");
            Map<String, Object> result = passwordSetupService.completePasswordSetup(token, newPassword);
            return ResponseEntity.ok(result);
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode()).body(Map.of("error", e.getReason()));
        }
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest request) {
        try {
            AuthResponse response = authService.register(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.badRequest().body(err);
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        try {
            AuthResponse response = authService.login(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.badRequest().body(err);
        }
    }

    @GetMapping("/profile")
    public ResponseEntity<?> getProfile() {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        return userRepository.findByUid(uid)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@RequestBody Map<String, Object> updates) {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        return userRepository.findByUid(uid)
                .map(user -> {
                    if (updates.containsKey("fullName")) user.setFullName((String) updates.get("fullName"));
                    if (updates.containsKey("age") && updates.get("age") != null && !updates.get("age").toString().isBlank()) {
                        user.setAge(Integer.valueOf(updates.get("age").toString()));
                    }
                    if (updates.containsKey("bloodGroup")) user.setBloodGroup((String) updates.get("bloodGroup"));
                    if (updates.containsKey("phone")) user.setPhone((String) updates.get("phone"));
                    if (updates.containsKey("address")) user.setAddress((String) updates.get("address"));
                    if (updates.containsKey("latitude") && updates.get("latitude") != null && !updates.get("latitude").toString().isBlank()) {
                        user.setLatitude(Double.valueOf(updates.get("latitude").toString()));
                    }
                    if (updates.containsKey("longitude") && updates.get("longitude") != null && !updates.get("longitude").toString().isBlank()) {
                        user.setLongitude(Double.valueOf(updates.get("longitude").toString()));
                    }
                    if (updates.containsKey("doctorName")) user.setDoctorName((String) updates.get("doctorName"));
                    if (updates.containsKey("doctorPhone")) user.setDoctorPhone((String) updates.get("doctorPhone"));
                    if (updates.containsKey("doctorHospital")) user.setDoctorHospital((String) updates.get("doctorHospital"));
                    if (updates.containsKey("fcmToken")) user.setFcmToken((String) updates.get("fcmToken"));
                    if (updates.containsKey("emergencyContactName")) user.setEmergencyContactName((String) updates.get("emergencyContactName"));
                    if (updates.containsKey("emergencyContactPhone")) user.setEmergencyContactPhone((String) updates.get("emergencyContactPhone"));
                    if (updates.containsKey("allergies")) user.setAllergies((String) updates.get("allergies"));
                    if (updates.containsKey("medicalConditions")) user.setMedicalConditions((String) updates.get("medicalConditions"));
                    if (updates.containsKey("medications")) user.setMedications((String) updates.get("medications"));

                    userRepository.save(user);
                    if (medicalProfileRepository != null && (updates.containsKey("allergies") || updates.containsKey("medicalConditions") || updates.containsKey("medications"))) {
                        com.vitaguard.backend_java.medical.MedicalProfile mp = medicalProfileRepository.findByUserUid(user.getUid())
                                .orElse(new com.vitaguard.backend_java.medical.MedicalProfile(user));
                        if (updates.containsKey("allergies")) mp.setAllergies((String) updates.get("allergies"));
                        if (updates.containsKey("medicalConditions")) mp.setExistingConditions((String) updates.get("medicalConditions"));
                        if (updates.containsKey("medications")) mp.setCurrentMedications((String) updates.get("medications"));
                        medicalProfileRepository.save(mp);
                    }
                    Map<String, Object> res = new HashMap<>();
                    res.put("message", "Profile updated");
                    res.put("user", user);
                    return ResponseEntity.ok(res);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // Alias path for compatibility with old portals calling GET /auth/profile
    @GetMapping("/auth/profile")
    public ResponseEntity<?> getProfileAlias() {
        return getProfile();
    }
}
