package com.vitaguard.backend_java.medical;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.vitaguard.backend_java.emergency.EmergencyRequest;
import com.vitaguard.backend_java.emergency.EmergencyRequestRepository;
import com.vitaguard.backend_java.hospital.Hospital;
import com.vitaguard.backend_java.hospital.HospitalRepository;
import com.vitaguard.backend_java.user.PatientFamilyRelationship;
import com.vitaguard.backend_java.user.PatientFamilyRelationshipRepository;
import com.vitaguard.backend_java.user.User;
import com.vitaguard.backend_java.user.UserRepository;
import com.vitaguard.backend_java.user.Vital;
import com.vitaguard.backend_java.user.VitalRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.function.Consumer;

@Service
public class GeminiChatService {

    private final ChatMessageRepository chatMessageRepository;
    private final UserRepository userRepository;
    private final VitalRepository vitalRepository;
    private final MedicalProfileRepository medicalProfileRepository;
    private final EmergencyRequestRepository emergencyRepository;
    private final HospitalRepository hospitalRepository;
    private final PatientFamilyRelationshipRepository relationshipRepository;
    private final RiskAnalysisService riskAnalysisService;
    private final PatientVitalThresholdRepository thresholdRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${vitaguard.gemini.api-key:}")
    private String configuredApiKey;

    @Value("${vitaguard.gemini.model:gemini-3.5-flash-lite}")
    private String geminiModel;

    public GeminiChatService(
            ChatMessageRepository chatMessageRepository,
            UserRepository userRepository,
            VitalRepository vitalRepository,
            MedicalProfileRepository medicalProfileRepository,
            EmergencyRequestRepository emergencyRepository,
            HospitalRepository hospitalRepository,
            PatientFamilyRelationshipRepository relationshipRepository,
            RiskAnalysisService riskAnalysisService,
            PatientVitalThresholdRepository thresholdRepository
    ) {
        this.chatMessageRepository = chatMessageRepository;
        this.userRepository = userRepository;
        this.vitalRepository = vitalRepository;
        this.medicalProfileRepository = medicalProfileRepository;
        this.emergencyRepository = emergencyRepository;
        this.hospitalRepository = hospitalRepository;
        this.relationshipRepository = relationshipRepository;
        this.riskAnalysisService = riskAnalysisService;
        this.thresholdRepository = thresholdRepository;
    }

    public String resolveApiKey() {
        String envKey = System.getenv("GEMINI_API_KEY");
        if (envKey != null && !envKey.trim().isEmpty() && !"MY_GEMINI_API_KEY".equals(envKey.trim())) {
            return envKey.trim();
        }
        if (configuredApiKey != null && !configuredApiKey.trim().isEmpty() && !"MY_GEMINI_API_KEY".equals(configuredApiKey.trim())) {
            return configuredApiKey.trim();
        }
        return null;
    }

    public List<ChatMessage> getHistory(String patientUid) {
        List<ChatMessage> all = chatMessageRepository.findByPatientUidOrderByCreatedAtAscIdAsc(patientUid);
        if (all.size() > 50) {
            return all.subList(all.size() - 50, all.size());
        }
        return all;
    }

    public long clearHistory(String patientUid) {
        return chatMessageRepository.deleteByPatientUid(patientUid);
    }

    public Map<String, Object> sendMessage(User currentUser, String targetUid, String promptText, Map<String, Object> clientVitals) throws Exception {
        String apiKey = resolveApiKey();
        if (apiKey == null) {
            throw new IllegalStateException("Gemini API key is not configured. Set GEMINI_API_KEY environment variable or vitaguard.gemini.api-key.");
        }

        ChatContext ctx = buildChatContext(currentUser, targetUid, clientVitals);
        Map<String, Object> payload = buildGeminiPayload(targetUid, promptText, ctx.systemInstruction());

        String model = (geminiModel == null || geminiModel.isBlank()) ? "gemini-3.5-flash-lite" : geminiModel.trim();
        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + apiKey;

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload), StandardCharsets.UTF_8))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new GeminiApiException(response.statusCode(), extractGeminiErrorMessage(response.body(), response.statusCode()));
        }

        String reply = extractTextFromCandidate(objectMapper.readTree(response.body())).trim();
        if (reply.isEmpty()) {
            throw new GeminiApiException(502, "Gemini returned an empty response. Please try again.");
        }

        chatMessageRepository.save(new ChatMessage(
                currentUser.getId(), targetUid, "USER", promptText,
                ctx.risk() != null ? ctx.risk().getSeverity() : null,
                ctx.risk() != null ? ctx.risk().getRiskScore() : null
        ));
        ChatMessage assistantMsg = chatMessageRepository.save(new ChatMessage(
                currentUser.getId(), targetUid, "ASSISTANT", reply,
                ctx.risk() != null ? ctx.risk().getSeverity() : null,
                ctx.risk() != null ? ctx.risk().getRiskScore() : null
        ));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", assistantMsg.getId());
        out.put("reply", reply);
        out.put("risk", ctx.risk());
        out.put("messages", getHistory(targetUid));
        return out;
    }

    public Map<String, Object> streamMessage(
            User currentUser,
            String targetUid,
            String promptText,
            Map<String, Object> clientVitals,
            Consumer<String> onDelta
    ) throws Exception {
        String apiKey = resolveApiKey();
        if (apiKey == null) {
            throw new IllegalStateException("Gemini API key is not configured. Set GEMINI_API_KEY environment variable or vitaguard.gemini.api-key.");
        }

        ChatContext ctx = buildChatContext(currentUser, targetUid, clientVitals);
        Map<String, Object> payload = buildGeminiPayload(targetUid, promptText, ctx.systemInstruction());

        String model = (geminiModel == null || geminiModel.isBlank()) ? "gemini-3.5-flash-lite" : geminiModel.trim();
        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":streamGenerateContent?alt=sse&key=" + apiKey;

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(45))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload), StandardCharsets.UTF_8))
                .build();

        HttpResponse<java.io.InputStream> response = httpClient.send(request, HttpResponse.BodyHandlers.ofInputStream());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            String errBody = new String(response.body().readAllBytes(), StandardCharsets.UTF_8);
            throw new GeminiApiException(response.statusCode(), extractGeminiErrorMessage(errBody, response.statusCode()));
        }

        StringBuilder fullReply = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.startsWith("data:")) {
                    String json = line.substring(5).trim();
                    if (json.isEmpty() || "[DONE]".equals(json)) continue;
                    try {
                        JsonNode root = objectMapper.readTree(json);
                        String chunk = extractTextFromCandidate(root);
                        if (!chunk.isEmpty()) {
                            fullReply.append(chunk);
                            onDelta.accept(chunk);
                        }
                    } catch (Exception ignored) {
                    }
                }
            }
        }

        String trimmed = fullReply.toString().trim();
        if (trimmed.isEmpty()) {
            throw new GeminiApiException(502, "Gemini returned an empty response. Please try again.");
        }

        chatMessageRepository.save(new ChatMessage(
                currentUser.getId(), targetUid, "USER", promptText,
                ctx.risk() != null ? ctx.risk().getSeverity() : null,
                ctx.risk() != null ? ctx.risk().getRiskScore() : null
        ));
        ChatMessage assistantMsg = chatMessageRepository.save(new ChatMessage(
                currentUser.getId(), targetUid, "ASSISTANT", trimmed,
                ctx.risk() != null ? ctx.risk().getSeverity() : null,
                ctx.risk() != null ? ctx.risk().getRiskScore() : null
        ));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", assistantMsg.getId());
        out.put("reply", trimmed);
        out.put("risk", ctx.risk());
        out.put("messages", getHistory(targetUid));
        return out;
    }

    private Map<String, Object> buildGeminiPayload(String targetUid, String promptText, String systemInstruction) {
        List<ChatMessage> history = getHistory(targetUid);
        if (history.size() > 20) {
            history = history.subList(history.size() - 20, history.size());
        }

        List<Map<String, Object>> contents = new ArrayList<>();
        for (ChatMessage m : history) {
            String role = "USER".equalsIgnoreCase(m.getSender()) ? "user" : "model";
            contents.add(Map.of(
                    "role", role,
                    "parts", List.of(Map.of("text", m.getMessage()))
            ));
        }
        contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", promptText))
        ));

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("system_instruction", Map.of("parts", List.of(Map.of("text", systemInstruction))));
        payload.put("contents", contents);
        return payload;
    }

    private String extractTextFromCandidate(JsonNode root) {
        StringBuilder sb = new StringBuilder();
        JsonNode candidates = root.path("candidates");
        if (candidates.isArray() && !candidates.isEmpty()) {
            JsonNode parts = candidates.get(0).path("content").path("parts");
            if (parts.isArray()) {
                for (JsonNode p : parts) {
                    if (p.has("text")) {
                        sb.append(p.get("text").asText(""));
                    }
                }
            }
        }
        return sb.toString();
    }

    private String extractGeminiErrorMessage(String body, int status) {
        try {
            JsonNode err = objectMapper.readTree(body).path("error");
            String msg = err.path("message").asText("");
            if (status == 400 || status == 403 || msg.matches("(?i).*(API_KEY_INVALID|PERMISSION_DENIED).*")) {
                return "Gemini API authentication failed. Please verify GEMINI_API_KEY configuration.";
            }
            if (status == 429 || msg.matches("(?i).*RESOURCE_EXHAUSTED.*")) {
                return "Gemini API rate limit or quota exceeded. Please try again shortly.";
            }
            if (!msg.isEmpty()) return msg;
        } catch (Exception ignored) {
        }
        return "Gemini service request failed (HTTP " + status + ").";
    }

    private ChatContext buildChatContext(User user, String targetUid, Map<String, Object> clientVitals) {
        User targetPatient = userRepository.findByUid(targetUid).orElse(user);
        Vital latestVital = null;
        if (clientVitals != null && clientVitals.get("heartRate") != null) {
            latestVital = new Vital(
                    targetPatient.getUid(),
                    toDouble(clientVitals.get("heartRate"), 75.0),
                    toDouble(clientVitals.get("spo2"), 98.0),
                    toDouble(clientVitals.get("bpSystolic"), 120.0),
                    toDouble(clientVitals.get("bpDiastolic"), 80.0),
                    toDouble(clientVitals.get("glucose"), 100.0),
                    toDouble(clientVitals.get("temperature"), 36.6),
                    toDouble(clientVitals.get("respiratoryRate"), 16.0)
            );
        } else {
            latestVital = vitalRepository.findFirstByPatientUidOrderByRecordedAtDesc(targetPatient.getUid()).orElse(null);
        }

        PatientVitalThreshold thresholds = thresholdRepository.findByUserId(targetPatient.getId()).orElse(null);
        RiskResult risk = latestVital != null
                ? riskAnalysisService.analyzeRisk(latestVital, vitalRepository.findByPatientUidOrderByRecordedAtDesc(targetPatient.getUid()), thresholds)
                : null;

        MedicalProfile medicalProfile = medicalProfileRepository.findByUserUid(targetPatient.getUid()).orElse(null);
        List<String> profileFlags = new ArrayList<>();
        if (medicalProfile != null) {
            if (Boolean.TRUE.equals(medicalProfile.getHypertension())) profileFlags.add("Hypertension");
            if (Boolean.TRUE.equals(medicalProfile.getDiabetes())) profileFlags.add("Diabetes");
            if (Boolean.TRUE.equals(medicalProfile.getAsthma())) profileFlags.add("Asthma");
            if (Boolean.TRUE.equals(medicalProfile.getChestPain())) profileFlags.add("History of chest pain");
            if (Boolean.TRUE.equals(medicalProfile.getShortnessOfBreath())) profileFlags.add("Shortness of breath");
            if (Boolean.TRUE.equals(medicalProfile.getPalpitations())) profileFlags.add("Palpitations");
            if (Boolean.TRUE.equals(medicalProfile.getDizziness())) profileFlags.add("Dizziness");
            if (Boolean.TRUE.equals(medicalProfile.getFainting())) profileFlags.add("Fainting");
            if (Boolean.TRUE.equals(medicalProfile.getSeizures())) profileFlags.add("Seizures");
        }

        List<EmergencyRequest> activePatientEmergencies = emergencyRepository.findByPatientUid(targetPatient.getUid()).stream()
                .filter(e -> !Boolean.TRUE.equals(e.getCancelled()) && !"RESOLVED".equalsIgnoreCase(e.getStatus()) && !"COMPLETED".equalsIgnoreCase(e.getStatus()) && !"CANCELLED".equalsIgnoreCase(e.getStatus()))
                .toList();

        List<String> contextLines = new ArrayList<>();
        contextLines.add(String.format("Signed-in user: %s (Role: %s, UID: %s).",
                user.getFullName(), user.getRole().replace("_", " "), user.getUid()));

        if ("PATIENT".equalsIgnoreCase(targetPatient.getRole()) || !targetPatient.getUid().equals(user.getUid())) {
            contextLines.add(String.format("Patient record: %s (UID: %s, Blood Group: %s).",
                    targetPatient.getFullName(), targetPatient.getUid(),
                    targetPatient.getBloodGroup() != null ? targetPatient.getBloodGroup() : "Unset"));
            if (latestVital != null && risk != null) {
                contextLines.add(String.format(Locale.US,
                        "Latest vital telemetry: Heart Rate %.0f bpm, SpO2 %.0f%%, Temperature %.1f °C, Triage Risk: %s (%d/100) — %s",
                        latestVital.getHeartRate(), latestVital.getSpo2(), latestVital.getTemperature(),
                        risk.getSeverity(), risk.getRiskScore(), risk.getExplanation()));
            } else {
                contextLines.add("Latest vital telemetry: No vital readings recorded yet.");
            }
            if (medicalProfile != null) {
                contextLines.add(String.format("Medical profile: Conditions=[%s], Allergies=%s, Medications=%s, Existing Conditions=%s.",
                        profileFlags.isEmpty() ? "None flagged" : String.join(", ", profileFlags),
                        medicalProfile.getAllergies() != null ? medicalProfile.getAllergies() : "None recorded",
                        medicalProfile.getCurrentMedications() != null ? medicalProfile.getCurrentMedications() : "None recorded",
                        medicalProfile.getExistingConditions() != null ? medicalProfile.getExistingConditions() : "None recorded"));
            }
            if (!activePatientEmergencies.isEmpty()) {
                EmergencyRequest em = activePatientEmergencies.get(0);
                String hospName = em.getHospitalId() != null
                        ? hospitalRepository.findById(em.getHospitalId()).map(Hospital::getName).orElse("Matching")
                        : "Matching";
                contextLines.add(String.format("Active SOS Case #%d: Status=%s, Severity=%s, Hospital=%s.",
                        em.getId(), em.getStatus(), em.getSeverity(), hospName));
            } else {
                contextLines.add("Active SOS Case: None currently active.");
            }
        }

        if ("FAMILY_MEMBER".equalsIgnoreCase(user.getRole())) {
            List<PatientFamilyRelationship> rels = relationshipRepository.findByFamilyUserIdAndActiveTrue(user.getId());
            if (!rels.isEmpty()) {
                List<String> linkedSummaries = new ArrayList<>();
                for (PatientFamilyRelationship rel : rels) {
                    User p = rel.getPatient();
                    if (p != null) {
                        Vital v = vitalRepository.findFirstByPatientUidOrderByRecordedAtDesc(p.getUid()).orElse(null);
                        linkedSummaries.add(v != null
                                ? String.format(Locale.US, "%s (%s: HR %.0f, SpO2 %.0f%%, Temp %.1f°C)", p.getFullName(), p.getUid(), v.getHeartRate(), v.getSpo2(), v.getTemperature())
                                : String.format("%s (%s: no vitals)", p.getFullName(), p.getUid()));
                    }
                }
                contextLines.add("Linked family patients: " + String.join("; ", linkedSummaries) + ".");
            }
        }

        if (List.of("DOCTOR", "HOSPITAL_ADMIN", "AMBULANCE_DRIVER", "SYSTEM_ADMIN", "ADMIN").contains(user.getRole())) {
            List<EmergencyRequest> allActive = emergencyRepository.findAll().stream()
                    .filter(e -> !Boolean.TRUE.equals(e.getCancelled()) && !"RESOLVED".equalsIgnoreCase(e.getStatus()) && !"COMPLETED".equalsIgnoreCase(e.getStatus()) && !"CANCELLED".equalsIgnoreCase(e.getStatus()))
                    .limit(6)
                    .toList();
            if (!allActive.isEmpty()) {
                List<String> summaries = new ArrayList<>();
                for (EmergencyRequest e : allActive) {
                    summaries.add(String.format("Case #%d (%s, %s, %s)", e.getId(), e.getPatientUid(), e.getSeverity(), e.getStatus()));
                }
                contextLines.add("Active emergency queue (" + allActive.size() + " shown): " + String.join(" | ", summaries) + ".");
            } else {
                contextLines.add("Active emergency queue: 0 active cases.");
            }
        }

        String systemInstruction = String.join("\n",
                "You are VitalGuard Med-AI, an intelligent clinical triage and emergency response assistant integrated into the VitalGuard platform.",
                "Provide clear, empathetic, accurate, non-diagnostic medical guidance and operational assistance tailored to the user's role and real VitalGuard telemetry.",
                "Keep responses well-structured and concise (typically 2-5 sentences or short bullet points).",
                "If the user reports red-flag emergency symptoms (e.g., chest pain, severe shortness of breath, fainting, severe bleeding, stroke signs) or CRITICAL vitals, immediately advise using the VitalGuard Trigger SOS button or contacting emergency services.",
                "Do not invent vital readings or patient records that are not present in the context below.",
                "",
                "LIVE VITALGUARD CONTEXT:"
        ) + "\n" + String.join("\n", contextLines);

        return new ChatContext(risk, systemInstruction);
    }

    private double toDouble(Object val, double fallback) {
        if (val == null) return fallback;
        try {
            return Double.parseDouble(val.toString());
        } catch (Exception e) {
            return fallback;
        }
    }

    private record ChatContext(RiskResult risk, String systemInstruction) {}

    public static class GeminiApiException extends RuntimeException {
        private final int status;

        public GeminiApiException(int status, String message) {
            super(message);
            this.status = status;
        }

        public int getStatus() { return status; }
    }
}
