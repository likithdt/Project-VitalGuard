package com.vitaguard.backend_java.auth;

import com.vitaguard.backend_java.ambulance.AmbulanceRepository;
import com.vitaguard.backend_java.hospital.HospitalRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public")
public class PublicLookupController {

    private final HospitalRepository hospitalRepository;
    private final AmbulanceRepository ambulanceRepository;

    public PublicLookupController(HospitalRepository hospitalRepository, AmbulanceRepository ambulanceRepository) {
        this.hospitalRepository = hospitalRepository;
        this.ambulanceRepository = ambulanceRepository;
    }

    @GetMapping("/hospitals")
    public ResponseEntity<List<Map<String, Object>>> listPublicHospitals() {
        List<Map<String, Object>> result = hospitalRepository.findAll().stream().map(h -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", h.getId());
            m.put("name", h.getName());
            m.put("address", h.getAddress());
            m.put("latitude", h.getLat());
            m.put("longitude", h.getLng());
            return m;
        }).toList();
        return ResponseEntity.ok(result);
    }

    @GetMapping("/ambulances")
    public ResponseEntity<List<Map<String, Object>>> listPublicAmbulances() {
        List<Map<String, Object>> result = ambulanceRepository.findAll().stream().map(a -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.getId());
            m.put("unitId", a.getUnitId());
            m.put("hospitalId", a.getHospitalId());
            m.put("hospitalName", a.getHospitalName());
            m.put("vehicleType", a.getVehicleType() != null ? a.getVehicleType() : "Type-D ACLS");
            m.put("driverId", a.getDriver() != null ? a.getDriver().getId() : null);
            return m;
        }).toList();
        return ResponseEntity.ok(result);
    }
}
