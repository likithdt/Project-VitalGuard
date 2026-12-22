package com.vitaguard.backend_java.user;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationController(NotificationRepository notificationRepository, UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<?> listMyNotifications() {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUid(uid).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<Notification> list = notificationRepository.findTop50ByUserIdOrderByCreatedAtDescIdDesc(user.getId());
        return ResponseEntity.ok(list);
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<?> markRead(@PathVariable Long id) {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUid(uid).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return notificationRepository.findByIdAndUserId(id, user.getId())
                .<ResponseEntity<?>>map(n -> {
                    n.setIsRead(true);
                    notificationRepository.save(n);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Notification not found")));
    }

    @PostMapping("/read-all")
    @Transactional
    public ResponseEntity<?> markAllRead() {
        String uid = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUid(uid).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        int updated = notificationRepository.markAllReadByUserId(user.getId());
        return ResponseEntity.ok(Map.of("success", true, "updated", updated));
    }
}
