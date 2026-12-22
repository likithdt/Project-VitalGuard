package com.vitaguard.backend_java.hospital;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "bed_allocations")
public class BedAllocation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long hospitalId;

    private Long departmentId;

    @Column(nullable = false)
    private Long emergencyId;

    @Column(nullable = false, length = 32)
    private String bedType = "GENERAL"; // GENERAL or ICU

    @Column(nullable = false, length = 32)
    private String status = "RESERVED"; // RESERVED, OCCUPIED, RELEASED, CANCELLED

    private LocalDateTime reservedAt;
    private LocalDateTime releasedAt;

    public BedAllocation() {}

    public BedAllocation(Long hospitalId, Long departmentId, Long emergencyId, String bedType) {
        this.hospitalId = hospitalId;
        this.departmentId = departmentId;
        this.emergencyId = emergencyId;
        this.bedType = bedType != null ? bedType : "GENERAL";
        this.status = "RESERVED";
        this.reservedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getHospitalId() { return hospitalId; }
    public void setHospitalId(Long hospitalId) { this.hospitalId = hospitalId; }

    public Long getDepartmentId() { return departmentId; }
    public void setDepartmentId(Long departmentId) { this.departmentId = departmentId; }

    public Long getEmergencyId() { return emergencyId; }
    public void setEmergencyId(Long emergencyId) { this.emergencyId = emergencyId; }

    public String getBedType() { return bedType; }
    public void setBedType(String bedType) { this.bedType = bedType; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getReservedAt() { return reservedAt; }
    public void setReservedAt(LocalDateTime reservedAt) { this.reservedAt = reservedAt; }

    public LocalDateTime getReleasedAt() { return releasedAt; }
    public void setReleasedAt(LocalDateTime releasedAt) { this.releasedAt = releasedAt; }
}
