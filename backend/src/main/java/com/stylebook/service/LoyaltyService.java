package com.stylebook.service;

import com.stylebook.dto.LoyaltyDTO;
import com.stylebook.dto.ShopDTO;
import com.stylebook.entity.Booking;
import com.stylebook.entity.Shop;
import com.stylebook.entity.User;
import com.stylebook.repository.BookingRepository;
import com.stylebook.repository.ShopRepository;
import com.stylebook.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Loyalty offers: "every Nth visit gets X% off". The discount itself is applied when a
 * booking is made (see BookingService); this service shows progress and lets owners set
 * the offer up.
 */
@Service
@RequiredArgsConstructor
public class LoyaltyService {

    private final ShopRepository shopRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;

    public LoyaltyDTO.LoyaltyStatus getStatus(UUID shopId, UUID customerId) {
        Shop shop = shopRepository.findById(shopId)
                .orElseThrow(() -> new RuntimeException("Shop not found"));
        // Same message as a missing shop, so ids of hidden shops can't be probed.
        if (!shop.isVisibleTo(customerId)) {
            throw new RuntimeException("Shop not found");
        }

        LoyaltyDTO.LoyaltyStatus status = new LoyaltyDTO.LoyaltyStatus();
        status.setEnabled(shop.hasLoyaltyOffer());
        status.setVisits(shop.getLoyaltyVisits());
        status.setDiscountPercent(shop.getLoyaltyDiscountPercent());
        if (!shop.hasLoyaltyOffer() || customerId == null) {
            return status;
        }

        User customer = userRepository.findById(customerId).orElse(null);
        if (customer == null) return status;

        List<Booking> atShop = bookingRepository.findByCustomerOrderByBookingDateDescBookingTimeDesc(customer)
                .stream()
                .filter(b -> b.getShop().getId().equals(shop.getId()))
                .filter(b -> b.getStatus() != Booking.BookingStatus.CANCELLED)
                .collect(Collectors.toList());
        long completed = atShop.stream().filter(b -> b.getStatus() == Booking.BookingStatus.COMPLETED).count();
        int visits = shop.getLoyaltyVisits();

        status.setStamps((int) (completed % visits));
        status.setNextIsReward((atShop.size() + 1) % visits == 0);
        return status;
    }

    @Transactional
    public ShopDTO.ShopResponse updateOffer(UUID ownerId, LoyaltyDTO.UpdateLoyaltyRequest request) {
        User owner = userRepository.findById(ownerId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        Shop shop = shopRepository.findByOwnerAndIsActiveTrue(owner)
                .orElseThrow(() -> new RuntimeException("Shop not found"));

        boolean enabled = Boolean.TRUE.equals(request.getEnabled());
        if (enabled) {
            Integer visits = request.getVisits();
            Integer percent = request.getDiscountPercent();
            if (visits == null || visits < 2 || visits > 20) {
                throw new RuntimeException("Choose between 2 and 20 visits");
            }
            if (percent == null || percent < 5 || percent > 100) {
                throw new RuntimeException("Choose a discount between 5% and 100%");
            }
            shop.setLoyaltyVisits(visits);
            shop.setLoyaltyDiscountPercent(percent);
        }
        shop.setLoyaltyEnabled(enabled);
        shopRepository.save(shop);
        return ShopDTO.ShopResponse.from(shop);
    }
}
