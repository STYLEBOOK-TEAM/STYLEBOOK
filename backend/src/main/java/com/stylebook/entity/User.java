package com.stylebook.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false)
    private String phone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private UserRole role;

    @Column(nullable = false)
    @Builder.Default
    private boolean emailVerified = false;

    private String emailVerificationToken;

    private LocalDateTime emailVerificationTokenExpiry;

    private String passwordResetToken;

    private LocalDateTime passwordResetTokenExpiry;

    // Wrong-guess counters for the 6-digit codes. Nullable on purpose: existing rows get
    // no value when Hibernate adds the column, and the service treats null as zero.
    @Column(columnDefinition = "integer default 0")
    @Builder.Default
    private Integer emailVerificationAttempts = 0;

    @Column(columnDefinition = "integer default 0")
    @Builder.Default
    private Integer passwordResetAttempts = 0;

    // App administrator: can approve, reject and hide shops. A flag rather than a new role,
    // so no existing role column or check needs to change. Null means false.
    private Boolean admin;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public enum UserRole {
        CUSTOMER, OWNER
    }
}