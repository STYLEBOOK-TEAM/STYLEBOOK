package com.stylebook.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "shops")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Shop {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ShopCategory category;

    @Column(length = 1000)
    private String description;

    @Column(nullable = false)
    private String city;

    private Double latitude;
    private Double longitude;
    private String googleMapsLink;

    // e.g. "3rd floor of Melcom Building"
    private String locationDescription;

    private String coverImageUrl;

    // Small square picture shown in round avatars (feed, lists, map). Separate from the cover photo.
    private String logoUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private SubscriptionPlan plan = SubscriptionPlan.FREE;

    @Column(nullable = false)
    @Builder.Default
    private boolean isActive = true;

    @Column(columnDefinition = "TEXT")
    private String openingHours;

    @Builder.Default
    private Double avgRating = 0.0;
    @Builder.Default
    private Integer reviewCount = 0;

    @OneToMany(mappedBy = "shop", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Service> services;

    @OneToMany(mappedBy = "shop", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<ShopPhoto> photos;

    @OneToMany(mappedBy = "shop", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Post> posts;

    // --- Approval by the app admin ---
    // Plain text rather than an enum column, so adding a status never needs a database change.
    // PENDING, APPROVED, REJECTED or HIDDEN. Null counts as approved, so shops created before
    // approval existed stay visible.
    @Column(length = 20)
    private String approvalStatus;

    @Column(length = 500)
    private String rejectionReason;

    // --- Loyalty offer: every Nth visit gets a discount ---
    // Nullable so the columns can be added to an existing table; null means "off".
    private Boolean loyaltyEnabled;
    private Integer loyaltyVisits;
    private Integer loyaltyDiscountPercent;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    /** Whether customers can find this shop (approved, or created before approval existed). */
    @Transient
    public boolean isPubliclyVisible() {
        return isActive && (approvalStatus == null || "APPROVED".equals(approvalStatus));
    }

    /**
     * Whether this person may open the shop. Shops that are pending, rejected or hidden are
     * only visible to their own owner. {@code userId} is null for someone not signed in.
     */
    @Transient
    public boolean isVisibleTo(UUID userId) {
        return isPubliclyVisible() || (userId != null && userId.equals(owner.getId()));
    }

    @Transient
    public boolean hasLoyaltyOffer() {
        return Boolean.TRUE.equals(loyaltyEnabled)
                && loyaltyVisits != null && loyaltyVisits >= 2
                && loyaltyDiscountPercent != null && loyaltyDiscountPercent > 0;
    }

    public enum ShopCategory {
        SALON, BARBERSHOP, SPA, NAILS
    }

    public enum SubscriptionPlan {
        FREE, PRO, ENTERPRISE
    }
}