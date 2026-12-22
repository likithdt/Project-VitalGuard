package com.vitaguard.backend_java.user;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;

@Entity
@Table(name = "family_members")
public class FamilyMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    @JsonBackReference
    private User user;

    private String name;
    private String phone;
    private String relationship;
    private Boolean isPrimary = false;

    public FamilyMember() {}

    public FamilyMember(User user, String name, String phone, String relationship) {
        this.user = user;
        this.name = name;
        this.phone = phone;
        this.relationship = relationship;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getRelationship() { return relationship; }
    public void setRelationship(String relationship) { this.relationship = relationship; }

    public Boolean getIsPrimary() { return isPrimary != null ? isPrimary : false; }
    public void setIsPrimary(Boolean isPrimary) { this.isPrimary = isPrimary; }
}
