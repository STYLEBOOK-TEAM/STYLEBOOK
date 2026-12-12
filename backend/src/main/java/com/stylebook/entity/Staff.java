package com.stylebook.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * A stylist or barber working at a shop. Customers can book a specific person, and each
 * person has their own calendar, so two stylists can take bookings at the same time.
 *
 * <p>Removing a stylist only switches {@code active} off. Their past bookings keep pointing
 * at them, so history and earnings per stylist stay correct.
 */
@Entity
@Table(name = "staff")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Staff {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "shop_id", nullable = false)
    private Shop shop;

    @Column(nullable = false)
    private String name;

    /** Optional short line shown under the name, e.g. "Fades and beard work". */
    private String specialty;

    @Column(nullable = false)
    @Builder.Default
    private boolean active = true;

    @CreationTimestamp
    private LocalDateTime createdAt;
}
