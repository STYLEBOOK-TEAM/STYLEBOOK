package com.stylebook.service;

import com.stylebook.dto.AdminDTO;
import com.stylebook.entity.NotificationChannel;
import com.stylebook.entity.NotificationType;
import com.stylebook.entity.Shop;
import com.stylebook.entity.User;
import com.stylebook.repository.ShopRepository;
import com.stylebook.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * App admin: reviews new shops before customers can see them, and can hide a shop later.
 * Every method checks that the caller is an admin; the owner is told about each decision.
 */
@Service
@RequiredArgsConstructor
public class AdminService {

    private static final List<String> STATUSES = List.of("PENDING", "APPROVED", "REJECTED", "HIDDEN");

    private final UserRepository userRepository;
    private final ShopRepository shopRepository;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public List<AdminDTO.AdminShop> listShops(UUID adminId, String status) {
        requireAdmin(adminId);
        String wanted = status == null || status.isBlank() ? "PENDING" : status.trim().toUpperCase();
        if (!STATUSES.contains(wanted)) {
            throw new RuntimeException("Unknown status: " + status);
        }
        return shopRepository.findAll().stream()
                .filter(shop -> statusOf(shop).equals(wanted))
                .sorted(Comparator.comparing(Shop::getCreatedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(AdminDTO.AdminShop::from)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public AdminDTO.Counts counts(UUID adminId) {
        requireAdmin(adminId);
        List<String> all = shopRepository.findAll().stream().map(this::statusOf).toList();
        AdminDTO.Counts counts = new AdminDTO.Counts();
        counts.setPending(all.stream().filter("PENDING"::equals).count());
        counts.setApproved(all.stream().filter("APPROVED"::equals).count());
        counts.setRejected(all.stream().filter("REJECTED"::equals).count());
        counts.setHidden(all.stream().filter("HIDDEN"::equals).count());
        return counts;
    }

    @Transactional
    public AdminDTO.AdminShop approve(UUID adminId, UUID shopId) {
        requireAdmin(adminId);
        Shop shop = findShop(shopId);
        shop.setApprovalStatus("APPROVED");
        shop.setRejectionReason(null);
        shopRepository.save(shop);
        tellOwner(shop, "Your shop is live 🎉",
                shop.getName() + " has been approved. Customers can now find and book it.");
        return AdminDTO.AdminShop.from(shop);
    }

    @Transactional
    public AdminDTO.AdminShop reject(UUID adminId, UUID shopId, String reason) {
        requireAdmin(adminId);
        String why = clean(reason);
        if (why == null) {
            throw new RuntimeException("Please give a reason, so the owner knows what to fix");
        }
        Shop shop = findShop(shopId);
        shop.setApprovalStatus("REJECTED");
        shop.setRejectionReason(why);
        shopRepository.save(shop);
        tellOwner(shop, "Your shop was not approved", "Reason: " + why);
        return AdminDTO.AdminShop.from(shop);
    }

    @Transactional
    public AdminDTO.AdminShop hide(UUID adminId, UUID shopId, String reason) {
        requireAdmin(adminId);
        Shop shop = findShop(shopId);
        String why = clean(reason);
        shop.setApprovalStatus("HIDDEN");
        shop.setRejectionReason(why);
        shopRepository.save(shop);
        tellOwner(shop, "Your shop has been hidden",
                why != null ? "Reason: " + why : "Customers can't see " + shop.getName() + " for now.");
        return AdminDTO.AdminShop.from(shop);
    }

    private String statusOf(Shop shop) {
        return shop.getApprovalStatus() == null ? "APPROVED" : shop.getApprovalStatus();
    }

    private void requireAdmin(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        if (!Boolean.TRUE.equals(user.getAdmin())) {
            throw new RuntimeException("Only the app admin can do this");
        }
    }

    private Shop findShop(UUID shopId) {
        return shopRepository.findById(shopId)
                .orElseThrow(() -> new RuntimeException("Shop not found"));
    }

    private void tellOwner(Shop shop, String title, String body) {
        try {
            notificationService.createNotification(
                    shop.getOwner().getId(),
                    NotificationType.NEW_MESSAGE,
                    title,
                    body,
                    Map.of("shopId", shop.getId().toString(), "kind", "SHOP_STATUS"),
                    Set.of(NotificationChannel.IN_APP, NotificationChannel.PUSH));
        } catch (Exception ignored) {
            // The decision is saved either way; a failed notification shouldn't undo it.
        }
    }

    private static String clean(String text) {
        if (text == null || text.isBlank()) return null;
        String trimmed = text.trim();
        return trimmed.length() > 500 ? trimmed.substring(0, 500) : trimmed;
    }
}
