package com.vitaguard.backend_java.config;

import com.vitaguard.backend_java.admin.SystemAdmin;
import com.vitaguard.backend_java.admin.SystemAdminRepository;
import com.vitaguard.backend_java.ambulance.Ambulance;
import com.vitaguard.backend_java.ambulance.AmbulanceDriver;
import com.vitaguard.backend_java.ambulance.AmbulanceDriverRepository;
import com.vitaguard.backend_java.ambulance.AmbulanceRepository;
import com.vitaguard.backend_java.doctor.Doctor;
import com.vitaguard.backend_java.doctor.DoctorRepository;
import com.vitaguard.backend_java.hospital.Hospital;
import com.vitaguard.backend_java.hospital.HospitalAdmin;
import com.vitaguard.backend_java.hospital.HospitalAdminRepository;
import com.vitaguard.backend_java.hospital.HospitalDepartment;
import com.vitaguard.backend_java.hospital.HospitalDepartmentRepository;
import com.vitaguard.backend_java.hospital.HospitalRepository;
import com.vitaguard.backend_java.user.FamilyMember;
import com.vitaguard.backend_java.user.FamilyMemberRepository;
import com.vitaguard.backend_java.user.Patient;
import com.vitaguard.backend_java.user.PatientDoctorRelationship;
import com.vitaguard.backend_java.user.PatientDoctorRelationshipRepository;
import com.vitaguard.backend_java.user.PatientFamilyRelationship;
import com.vitaguard.backend_java.user.PatientFamilyRelationshipRepository;
import com.vitaguard.backend_java.user.PatientRepository;
import com.vitaguard.backend_java.user.User;
import com.vitaguard.backend_java.user.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DatabaseSeeder implements CommandLineRunner {

    private final HospitalRepository hospitalRepository;
    private final HospitalDepartmentRepository hospitalDepartmentRepository;
    private final HospitalAdminRepository hospitalAdminRepository;
    private final DoctorRepository doctorRepository;
    private final AmbulanceRepository ambulanceRepository;
    private final AmbulanceDriverRepository ambulanceDriverRepository;
    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final FamilyMemberRepository familyMemberRepository;
    private final SystemAdminRepository systemAdminRepository;
    private final PatientFamilyRelationshipRepository relationshipRepository;
    private final PatientDoctorRelationshipRepository patientDoctorRelationshipRepository;
    private final PasswordEncoder passwordEncoder;

    public DatabaseSeeder(
            HospitalRepository hospitalRepository,
            HospitalDepartmentRepository hospitalDepartmentRepository,
            HospitalAdminRepository hospitalAdminRepository,
            DoctorRepository doctorRepository,
            AmbulanceRepository ambulanceRepository,
            AmbulanceDriverRepository ambulanceDriverRepository,
            UserRepository userRepository,
            PatientRepository patientRepository,
            FamilyMemberRepository familyMemberRepository,
            SystemAdminRepository systemAdminRepository,
            PatientFamilyRelationshipRepository relationshipRepository,
            PatientDoctorRelationshipRepository patientDoctorRelationshipRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.hospitalRepository = hospitalRepository;
        this.hospitalDepartmentRepository = hospitalDepartmentRepository;
        this.hospitalAdminRepository = hospitalAdminRepository;
        this.doctorRepository = doctorRepository;
        this.ambulanceRepository = ambulanceRepository;
        this.ambulanceDriverRepository = ambulanceDriverRepository;
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.familyMemberRepository = familyMemberRepository;
        this.systemAdminRepository = systemAdminRepository;
        this.relationshipRepository = relationshipRepository;
        this.patientDoctorRelationshipRepository = patientDoctorRelationshipRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) throws Exception {
        // Seed default patient user for testing
        User patient = null;
        if (!userRepository.existsByEmail("patient@vitaguard.com")) {
            patient = new User("USR01", "patient@vitaguard.com", passwordEncoder.encode("password"), "PATIENT");
            patient.setStatus("ACTIVE");
            patient.setFullName("USER01");
            patient.setAge(20);
            patient.setBloodGroup("O+");
            patient.setAddress("Bangalore City Center");
            patient.setLatitude(null);
            patient.setLongitude(null);
            userRepository.save(patient);
            System.out.println("[SEED] Test patient USR01 seeded successfully.");
        } else {
            patient = userRepository.findByEmail("patient@vitaguard.com").orElse(null);
            if (patient != null) {
                boolean changed = false;
                if (!"ACTIVE".equals(patient.getStatus())) {
                    patient.setStatus("ACTIVE");
                    changed = true;
                }
                if (!"USR01".equals(patient.getUid()) && !userRepository.existsByUid("USR01")) {
                    patient.setUid("USR01");
                    changed = true;
                }
                if (!"USER01".equals(patient.getFullName())) {
                    patient.setFullName("USER01");
                    changed = true;
                }
                if (patient.getAge() == null || patient.getAge() != 20) {
                    patient.setAge(20);
                    changed = true;
                }
                if (patient.getLatitude() != null || patient.getLongitude() != null) {
                    patient.setLatitude(null);
                    patient.setLongitude(null);
                    changed = true;
                }
                if (changed) {
                    userRepository.save(patient);
                }
            }
        }

        // Seed family member
        User familyMember = userRepository.findByEmail("family01@vitalguard.com").orElse(null);
        if (familyMember == null) {
            User legacyFamily = userRepository.findByEmail("family@vitaguard.com").orElse(null);
            if (legacyFamily != null) {
                legacyFamily.setEmail("family01@vitalguard.com");
                legacyFamily.setFullName("FAMILY MEMBER 01");
                legacyFamily.setStatus("ACTIVE");
                familyMember = userRepository.save(legacyFamily);
                System.out.println("[SEED] Migrated family member to family01@vitalguard.com / FAMILY MEMBER 01.");
            } else {
                familyMember = new User("FAM01", "family01@vitalguard.com", passwordEncoder.encode("password"), "FAMILY_MEMBER");
                familyMember.setStatus("ACTIVE");
                familyMember.setFullName("FAMILY MEMBER 01");
                familyMember.setAge(40);
                familyMember.setAddress("Bangalore City Center");
                userRepository.save(familyMember);
                System.out.println("[SEED] Test family member seeded successfully.");
            }
        } else {
            boolean changed = false;
            if (!"ACTIVE".equals(familyMember.getStatus())) {
                familyMember.setStatus("ACTIVE");
                changed = true;
            }
            if (!"FAMILY MEMBER 01".equals(familyMember.getFullName())) {
                familyMember.setFullName("FAMILY MEMBER 01");
                changed = true;
            }
            if (changed) {
                userRepository.save(familyMember);
            }
        }

        // Seed doctor user
        User doctorUser = null;
        if (!userRepository.existsByEmail("doctor@vitaguard.com")) {
            doctorUser = new User("DOC_01", "doctor@vitaguard.com", passwordEncoder.encode("password"), "DOCTOR");
            doctorUser.setStatus("ACTIVE");
            doctorUser.setFullName("DOCTOR 01");
            doctorUser.setAge(40);
            doctorUser.setPhone("9880123456");
            userRepository.save(doctorUser);
            System.out.println("[SEED] Test doctor user seeded successfully.");
        } else {
            doctorUser = userRepository.findByEmail("doctor@vitaguard.com").orElse(null);
            if (doctorUser != null) {
                boolean changed = false;
                if (!"ACTIVE".equals(doctorUser.getStatus())) {
                    doctorUser.setStatus("ACTIVE");
                    changed = true;
                }
                if (!"DOCTOR 01".equals(doctorUser.getFullName())) {
                    doctorUser.setFullName("DOCTOR 01");
                    changed = true;
                }
                if (changed) {
                    userRepository.save(doctorUser);
                }
            }
        }

        // Seed hospital admin user - DEMO ACCOUNT
        User hospitalAdmin = null;
        if (!userRepository.existsByEmail("hospital-admin@vitalguard.com")) {
            hospitalAdmin = new User("HSP_01", "hospital-admin@vitalguard.com", passwordEncoder.encode("password"), "HOSPITAL_ADMIN");
            hospitalAdmin.setStatus("ACTIVE");
            hospitalAdmin.setFullName("Hospital Admin (Apollo)");
            hospitalAdmin.setPhone("9880112233");
            userRepository.save(hospitalAdmin);
            System.out.println("[SEED] Demo hospital admin seeded successfully.");
        } else {
            hospitalAdmin = userRepository.findByEmail("hospital-admin@vitalguard.com").orElse(null);
            if (hospitalAdmin != null && !"ACTIVE".equals(hospitalAdmin.getStatus())) {
                hospitalAdmin.setStatus("ACTIVE");
                userRepository.save(hospitalAdmin);
            }
        }

        // Seed ambulance driver user - DEMO ACCOUNT
        User driverUser = null;
        if (!userRepository.existsByEmail("ambulance-driver@vitalguard.com")) {
            driverUser = new User("AMB_01", "ambulance-driver@vitalguard.com", passwordEncoder.encode("password"), "AMBULANCE_DRIVER");
            driverUser.setStatus("ACTIVE");
            driverUser.setFullName("Ambulance Driver (AMB-01)");
            driverUser.setPhone("9880998877");
            userRepository.save(driverUser);
            System.out.println("[SEED] Demo ambulance driver seeded successfully.");
        } else {
            driverUser = userRepository.findByEmail("ambulance-driver@vitalguard.com").orElse(null);
            if (driverUser != null && !"ACTIVE".equals(driverUser.getStatus())) {
                driverUser.setStatus("ACTIVE");
                userRepository.save(driverUser);
            }
        }

        // Seed system admin user
        User sysAdmin = null;
        if (!userRepository.existsByEmail("sysadmin@vitaguard.com")) {
            sysAdmin = new User("SYS_01", "sysadmin@vitaguard.com", passwordEncoder.encode("password"), "SYSTEM_ADMIN");
            sysAdmin.setStatus("ACTIVE");
            sysAdmin.setFullName("System Admin");
            sysAdmin.setPhone("9880001122");
            userRepository.save(sysAdmin);
            System.out.println("[SEED] Test system admin seeded successfully.");
        } else {
            sysAdmin = userRepository.findByEmail("sysadmin@vitaguard.com").orElse(null);
            if (sysAdmin != null && !"ACTIVE".equals(sysAdmin.getStatus())) {
                sysAdmin.setStatus("ACTIVE");
                userRepository.save(sysAdmin);
            }
        }

        // Seed hospitals if empty
        if (hospitalRepository.count() == 0) {
            // Seed Apollo Hospital
            Hospital apollo = new Hospital("Apollo Hospital", 12.9252, 77.6011, 100, 85, 30, 12, 4.8);
            hospitalRepository.save(apollo);
            seedDepartments(apollo, List.of("Cardiology", "Trauma", "General Medicine", "Emergency"));

            Doctor doc1 = seedDoctor(apollo, "DOCTOR 01", "9880123456", "Cardiology", "Cardiology");
            seedDoctor(apollo, "DOCTOR 02", "9880654321", "Trauma Care", "Trauma");
            seedDoctor(apollo, "DOCTOR 03", "9887766554", "Internal Medicine", "General Medicine");

            // Link doctor user to doctor profile
            if (doctorUser != null && doc1 != null) {
                doctorUser.setHospitalId(apollo.getId());
                doctorUser.setDoctorId(doc1.getId());
                userRepository.save(doctorUser);
            }

            // Link hospital admin to Apollo Hospital
            if (hospitalAdmin != null) {
                hospitalAdmin.setHospitalId(apollo.getId());
                userRepository.save(hospitalAdmin);
            }

            // Seed Fortis Hospital
            Hospital fortis = new Hospital("Fortis Hospital", 12.9611, 77.6387, 80, 40, 25, 18, 4.5);
            hospitalRepository.save(fortis);
            seedDepartments(fortis, List.of("Orthopedics", "General Medicine", "Trauma", "Emergency"));
            seedDoctor(fortis, "DOCTOR 04", "9770112233", "Orthopedics", "Orthopedics");
            seedDoctor(fortis, "DOCTOR 05", "9772233445", "General Surgery", "General Medicine");
            seedDoctor(fortis, "DOCTOR 06", "9773344556", "Emergency Medicine", "Emergency");

            // Seed Manipal Hospital
            Hospital manipal = new Hospital("Manipal Hospital", 12.9591, 77.6473, 120, 110, 40, 35, 4.7);
            hospitalRepository.save(manipal);
            seedDepartments(manipal, List.of("Neurology", "Pediatrics", "General Medicine", "Emergency"));
            seedDoctor(manipal, "DOCTOR 07", "9661122334", "Neurology", "Neurology");
            seedDoctor(manipal, "DOCTOR 08", "9662233445", "Pediatrics", "Pediatrics");
            seedDoctor(manipal, "DOCTOR 09", "9663344556", "General Physician", "General Medicine");

            // Seed Narayana Health
            Hospital narayana = new Hospital("Narayana Health", 12.8938, 77.5949, 150, 10, 50, 5, 4.9);
            hospitalRepository.save(narayana);
            seedDepartments(narayana, List.of("Oncology", "Cardiology", "Pulmonology", "Emergency"));
            seedDoctor(narayana, "DOCTOR 10", "9551122334", "Oncology", "Oncology");
            seedDoctor(narayana, "DOCTOR 11", "9552233445", "Cardiac Surgery", "Cardiology");
            seedDoctor(narayana, "DOCTOR 12", "9553344556", "Cardiology", "Cardiology");

            // Seed St. John's Hospital
            Hospital stJohns = new Hospital("St. John's Hospital", 12.9353, 77.6174, 200, 150, 60, 40, 4.3);
            hospitalRepository.save(stJohns);
            seedDepartments(stJohns, List.of("General Medicine", "Emergency", "Trauma"));
            seedDoctor(stJohns, "DOCTOR 13", "9441122334", "Emergency Medicine", "Emergency");
            seedDoctor(stJohns, "DOCTOR 14", "9442233445", "Trauma Surgery", "Trauma");
            seedDoctor(stJohns, "DOCTOR 15", "9443344556", "General Physician", "General Medicine");

            System.out.println("[SEED] Seeded 5 hospitals, departments, and doctors successfully.");
        }

        // Normalize all doctor names to DOCTOR 01, DOCTOR 02, ...
        List<Doctor> allDoctors = doctorRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
        for (int i = 0; i < allDoctors.size(); i++) {
            Doctor doc = allDoctors.get(i);
            String expectedName = String.format("DOCTOR %02d", i + 1);
            if (!expectedName.equals(doc.getName())) {
                doc.setName(expectedName);
                doctorRepository.save(doc);
            }
        }

        // Ensure hospital admin is linked to Apollo Hospital (idempotent)
        Hospital apollo = hospitalRepository.findByName("Apollo Hospital").orElse(null);
        if (apollo != null && hospitalAdmin != null && !apollo.getId().equals(hospitalAdmin.getHospitalId())) {
            hospitalAdmin.setHospitalId(apollo.getId());
            userRepository.save(hospitalAdmin);
            System.out.println("[SEED] Linked hospital admin to Apollo Hospital.");
        }

        // Ensure doctor user is linked to Apollo Hospital and Doctor 1 (idempotent)
        Doctor primaryDoctor = null;
        if (apollo != null && doctorUser != null) {
            primaryDoctor = doctorRepository.findByHospitalId(apollo.getId()).stream().findFirst().orElse(null);
            if (primaryDoctor != null && (!primaryDoctor.getId().equals(doctorUser.getDoctorId()) || !apollo.getId().equals(doctorUser.getHospitalId()))) {
                doctorUser.setHospitalId(apollo.getId());
                doctorUser.setDoctorId(primaryDoctor.getId());
                userRepository.save(doctorUser);
                System.out.println("[SEED] Linked doctor user to Apollo Hospital Doctor " + primaryDoctor.getId() + " (" + primaryDoctor.getName() + ").");
            }
        }

        // Seed ambulances if empty
        if (ambulanceRepository.count() == 0) {
            // Seed ambulance located very near Bangalore City Center (default patient coordinates)
            Ambulance amb1 = new Ambulance("AMB-01", "Apollo Hospital", 12.9680, 77.5980);
            ambulanceRepository.save(amb1);

            // Link driver to ambulance AMB-01 (Apollo Hospital)
            if (driverUser != null && amb1 != null) {
                amb1.setDriver(driverUser);
                driverUser.setAmbulanceId(amb1.getId());
                ambulanceRepository.save(amb1);
                userRepository.save(driverUser);
                System.out.println("[SEED] Linked ambulance driver to AMB-01 (Apollo Hospital).");
            }

            System.out.println("[SEED] Seeded AMB-01 successfully.");
        }

        // Ensure ambulance driver is linked to AMB-01 (idempotent)
        Ambulance amb1 = ambulanceRepository.findByUnitId("AMB-01").orElse(null);
        if (amb1 != null && driverUser != null && !amb1.getId().equals(driverUser.getAmbulanceId())) {
            amb1.setDriver(driverUser);
            driverUser.setAmbulanceId(amb1.getId());
            ambulanceRepository.save(amb1);
            userRepository.save(driverUser);
            System.out.println("[SEED] Linked ambulance driver to AMB-01 (Apollo Hospital).");
        }

        // Create family-patient relationship
        if (patient != null && familyMember != null) {
            if (!relationshipRepository.existsByPatientIdAndFamilyUserIdAndActiveTrue(patient.getId(), familyMember.getId())) {
                PatientFamilyRelationship rel = new PatientFamilyRelationship(
                        patient, familyMember, "Spouse", "9876543210", true);
                relationshipRepository.save(rel);
                System.out.println("[SEED] Family-patient relationship created successfully.");
            }
        }

        // Sync separate role profile tables (idempotent)
        syncPatientProfile(patient);
        syncFamilyMemberRecord(patient, familyMember);
        syncHospitalAdminProfile(hospitalAdmin, apollo);
        syncAmbulanceDriverProfile(driverUser, amb1);
        syncSystemAdminProfile(sysAdmin);

        // Create patient-doctor relationship
        if (patient != null && primaryDoctor != null) {
            if (!patientDoctorRelationshipRepository.existsByPatientIdAndDoctorIdAndActiveTrue(patient.getId(), primaryDoctor.getId())) {
                PatientDoctorRelationship docRel = new PatientDoctorRelationship(
                        patient, primaryDoctor, doctorUser, "Primary Physician", true);
                patientDoctorRelationshipRepository.save(docRel);
                System.out.println("[SEED] Patient-doctor relationship created successfully.");
            }
        }
    }

    private void syncPatientProfile(User patientUser) {
        if (patientUser == null) return;
        Patient p = patientRepository.findByUserId(patientUser.getId()).orElseGet(Patient::new);
        p.setUser(patientUser);
        p.setUid(patientUser.getUid());
        p.setFullName(patientUser.getFullName());
        p.setEmail(patientUser.getEmail());
        p.setPhone(patientUser.getPhone());
        p.setAge(patientUser.getAge());
        p.setBloodGroup(patientUser.getBloodGroup());
        p.setAddress(patientUser.getAddress());
        p.setLatitude(patientUser.getLatitude());
        p.setLongitude(patientUser.getLongitude());
        p.setAllergies(patientUser.getAllergies());
        p.setMedicalConditions(patientUser.getMedicalConditions());
        p.setMedications(patientUser.getMedications());
        p.setEmergencyContactName(patientUser.getEmergencyContactName());
        p.setEmergencyContactPhone(patientUser.getEmergencyContactPhone());
        p.setStatus(patientUser.getStatus());
        patientRepository.save(p);
    }

    private void syncFamilyMemberRecord(User patientUser, User familyUser) {
        if (patientUser == null || familyUser == null) return;
        List<FamilyMember> existing = familyMemberRepository.findByUserIdOrderByIdDesc(patientUser.getId());
        if (existing.isEmpty()) {
            FamilyMember fm = new FamilyMember(patientUser, familyUser.getFullName(), "9876543210", "Spouse");
            fm.setIsPrimary(true);
            familyMemberRepository.save(fm);
        } else {
            FamilyMember fm = existing.get(0);
            if (!familyUser.getFullName().equals(fm.getName())) {
                fm.setName(familyUser.getFullName());
                familyMemberRepository.save(fm);
            }
        }
    }

    private void syncHospitalAdminProfile(User adminUser, Hospital hospital) {
        if (adminUser == null) return;
        HospitalAdmin ha = hospitalAdminRepository.findByUserId(adminUser.getId()).orElseGet(HospitalAdmin::new);
        ha.setUser(adminUser);
        ha.setHospital(hospital);
        ha.setUid(adminUser.getUid());
        ha.setFullName(adminUser.getFullName());
        ha.setEmail(adminUser.getEmail());
        ha.setPhone(adminUser.getPhone());
        ha.setStatus(adminUser.getStatus());
        hospitalAdminRepository.save(ha);
    }

    private void syncAmbulanceDriverProfile(User driverUser, Ambulance ambulance) {
        if (driverUser == null) return;
        AmbulanceDriver ad = ambulanceDriverRepository.findByUserId(driverUser.getId()).orElseGet(AmbulanceDriver::new);
        ad.setUser(driverUser);
        ad.setAmbulance(ambulance);
        ad.setUid(driverUser.getUid());
        ad.setFullName(driverUser.getFullName());
        ad.setEmail(driverUser.getEmail());
        ad.setPhone(driverUser.getPhone());
        ad.setStatus(driverUser.getStatus());
        ambulanceDriverRepository.save(ad);
    }

    private void syncSystemAdminProfile(User sysAdminUser) {
        if (sysAdminUser == null) return;
        SystemAdmin sa = systemAdminRepository.findByUserId(sysAdminUser.getId()).orElseGet(SystemAdmin::new);
        sa.setUser(sysAdminUser);
        sa.setUid(sysAdminUser.getUid());
        sa.setFullName(sysAdminUser.getFullName());
        sa.setEmail(sysAdminUser.getEmail());
        sa.setPhone(sysAdminUser.getPhone());
        sa.setAccessLevel("SUPER_ADMIN");
        sa.setStatus(sysAdminUser.getStatus());
        systemAdminRepository.save(sa);
    }

    private void seedDepartments(Hospital hospital, List<String> activeSpecs) {
        // Standard list of departments to initialize
        List<String> allDeps = List.of("Emergency", "Cardiology", "Neurology", "Pulmonology", "Orthopedics", "Trauma", "General Medicine", "Pediatrics");
        for (String depName : allDeps) {
            boolean active = activeSpecs.contains(depName) || "Emergency".equals(depName);
            HospitalDepartment dep = new HospitalDepartment(
                    hospital,
                    depName,
                    active, // available
                    active, // emergencyService
                    active, // acceptingPatients
                    hospital.getAvailableBeds() / 8,
                    hospital.getTotalBeds() / 8,
                    hospital.getAvailableDoctors() / 8,
                    hospital.getTotalDoctors() / 8
            );
            hospitalDepartmentRepository.save(dep);
        }
    }

    private Doctor seedDoctor(Hospital hospital, String name, String phone, String specialization, String depName) {
        Doctor doc = new Doctor(hospital, name, phone, specialization, depName, true, true);
        doctorRepository.save(doc);
        return doc;
    }
}
