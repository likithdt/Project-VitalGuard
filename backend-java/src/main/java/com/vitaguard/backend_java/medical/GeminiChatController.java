package com.vitaguard.backend_java.medical;

import com.vitaguard.backend_java.user.PatientFamilyRelationshipRepository;
import com.vitaguard.backend_java.user.User;
import com.vitaguard.backend_java.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

@RestController
@RequestMapping("/api/ai/chat")
public class GeminiChatController {

    private final GeminiChatService geminiChatService;
    private final UserRepository userRepository;
    private final PatientFamilyRelationshipRepository relationshipRepository;

    public GeminiChatController(
            GeminiChatService geminiChatService,
            UserRepository userRepository,
            PatientFamilyRelationshipRepository relationshipRepository
    ) {
        this.geminiChatService = geminiChatService;
        this.userRepository = userRepository;
        this.relationshipRepository = relationshipRepository;
    }

    private boolean canAccessPatientData(User requester, String targetUid) {
        if (requester == null) return false;
        if (requester.getUid().equals(targetUid)) return true;
        String role = requester.getRole() != null ? requester.getRole().toUpperCase() : "";
        if (List.of("DOCTOR", "HOSPITAL_ADMIN", "AMBULANCE_DRIVER", "SYSTEM_ADMIN", "ADMIN").contains(role)) {
            return true;
        }
        if ("FAMILY_MEMBER".equals(role)) {
            User targetPatient = userRepository.findByUid(targetUid).orElse(null);
            if (targetPatient != null) {
                return relationshipRepository.existsByPatientIdAndFamilyUserIdAndActiveTrue(
                        targetPatient.getId(), requester.getId());
            }
        }
        return false;
    }

    @GetMapping("/history")
    public ResponseEntity<?> getHistory(@RequestParam(required = false) String patientUid) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUid(requesterUid).orElse(null);
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        String targetUid = (patientUid != null && !patientUid.isBlank()) ? patientUid : user.getUid();
        if (!canAccessPatientData(user, targetUid)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied."));
        }
        return ResponseEntity.ok(geminiChatService.getHistory(targetUid));
    }

    @DeleteMapping("/history")
    @Transactional
    public ResponseEntity<?> clearHistory(@RequestParam(required = false) String patientUid) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUid(requesterUid).orElse(null);
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        String targetUid = (patientUid != null && !patientUid.isBlank()) ? patientUid : user.getUid();
        if (!canAccessPatientData(user, targetUid)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied."));
        }
        long deleted = geminiChatService.clearHistory(targetUid);
        return ResponseEntity.ok(Map.of("deleted", deleted, "messages", List.of()));
    }

    @PostMapping
    public ResponseEntity<?> chat(@RequestBody Map<String, Object> body) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUid(requesterUid).orElse(null);
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        String patientUid = body.get("patientUid") != null ? body.get("patientUid").toString() : user.getUid();
        String targetUid = !patientUid.isBlank() ? patientUid : user.getUid();
        if (!canAccessPatientData(user, targetUid)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied."));
        }

        String promptText = body.get("message") != null ? body.get("message").toString().trim() : "";
        if (promptText.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Message is required."));
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> vitals = body.get("vitals") instanceof Map<?, ?> ? (Map<String, Object>) body.get("vitals") : null;

        try {
            return ResponseEntity.ok(geminiChatService.sendMessage(user, targetUid, promptText, vitals));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", e.getMessage()));
        } catch (GeminiChatService.GeminiApiException e) {
            int status = e.getStatus() >= 400 && e.getStatus() < 600 ? e.getStatus() : 502;
            return ResponseEntity.status(status).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("error", e.getMessage() != null ? e.getMessage() : "Gemini request failed."));
        }
    }

    @PostMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Object streamChat(@RequestBody Map<String, Object> body) {
        String requesterUid = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUid(requesterUid).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("error", "Authentication required."));
        }

        String patientUid = body.get("patientUid") != null ? body.get("patientUid").toString() : user.getUid();
        String targetUid = !patientUid.isBlank() ? patientUid : user.getUid();
        if (!canAccessPatientData(user, targetUid)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("error", "Access denied."));
        }

        String promptText = body.get("message") != null ? body.get("message").toString().trim() : "";
        if (promptText.isEmpty()) {
            return ResponseEntity.badRequest().contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("error", "Message is required."));
        }

        if (geminiChatService.resolveApiKey() == null) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("error", "Gemini API key is not configured. Set GEMINI_API_KEY in environment or backend application.properties."));
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> vitals = body.get("vitals") instanceof Map<?, ?> ? (Map<String, Object>) body.get("vitals") : null;

        SseEmitter emitter = new SseEmitter(60_000L);
        CompletableFuture.runAsync(() -> {
            try {
                Map<String, Object> result = geminiChatService.streamMessage(user, targetUid, promptText, vitals, chunk -> {
                    try {
                        emitter.send(SseEmitter.event().name("delta").data(Map.of("text", chunk)));
                    } catch (Exception ignored) {
                    }
                });
                emitter.send(SseEmitter.event().name("done").data(result));
                emitter.complete();
            } catch (GeminiChatService.GeminiApiException e) {
                try {
                    emitter.send(SseEmitter.event().name("error").data(Map.of("error", e.getMessage(), "status", e.getStatus())));
                } catch (Exception ignored) {
                }
                emitter.complete();
            } catch (Exception e) {
                try {
                    emitter.send(SseEmitter.event().name("error").data(Map.of("error", e.getMessage() != null ? e.getMessage() : "Gemini stream failed.")));
                } catch (Exception ignored) {
                }
                emitter.complete();
            }
        });

        return emitter;
    }
}
