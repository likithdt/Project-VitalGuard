package com.vitaguard.backend_java.user;

import com.vitaguard.backend_java.medical.AIHealthAssessmentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Periodically purges stale sensor and simulated vitals/AI assessment readings
 * older than {@code vitaguard.vitals.ttl-minutes} (default 5 minutes) so dashboards
 * cleanly reset to "No data" when no recent readings have been received.
 */
@Service
public class VitalExpiryService {

    private static final Logger log = LoggerFactory.getLogger(VitalExpiryService.class);

    private final VitalRepository vitalRepository;
    private final AIHealthAssessmentRepository aiAssessmentRepository;

    @Value("${vitaguard.vitals.ttl-minutes:5}")
    private long vitalsTtlMinutes;

    public VitalExpiryService(
            VitalRepository vitalRepository,
            AIHealthAssessmentRepository aiAssessmentRepository
    ) {
        this.vitalRepository = vitalRepository;
        this.aiAssessmentRepository = aiAssessmentRepository;
    }

    @Scheduled(initialDelay = 1000, fixedRate = 30000)
    @Transactional
    public void purgeExpiredTelemetry() {
        long ttl = Math.max(1, vitalsTtlMinutes);
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(ttl);
        long deletedVitals = vitalRepository.deleteByRecordedAtBefore(cutoff) + vitalRepository.deleteByRecordedAtIsNull();
        long deletedAssessments = aiAssessmentRepository.deleteByRecordedAtBefore(cutoff) + aiAssessmentRepository.deleteByRecordedAtIsNull();
        if (deletedVitals > 0 || deletedAssessments > 0) {
            log.info("Purged expired telemetry older than {} min (vitals={}, aiAssessments={})",
                    ttl, deletedVitals, deletedAssessments);
        }
    }
}
