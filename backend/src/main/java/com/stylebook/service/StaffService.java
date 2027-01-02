package com.stylebook.service;

import com.stylebook.dto.StaffDTO;
import com.stylebook.entity.Shop;
import com.stylebook.entity.Staff;
import com.stylebook.entity.User;
import com.stylebook.repository.ShopRepository;
import com.stylebook.repository.StaffRepository;
import com.stylebook.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/** A shop's stylists: listed publicly, managed by the shop's owner only. */
@Service
@RequiredArgsConstructor
public class StaffService {

    private static final int MAX_STAFF = 20;

    private final StaffRepository staffRepository;
    private final ShopRepository shopRepository;
    private final UserRepository userRepository;

    public List<StaffDTO.StaffResponse> getShopStaff(UUID shopId, UUID currentUserId) {
        Shop shop = shopRepository.findById(shopId)
                .orElseThrow(() -> new RuntimeException("Shop not found"));
        // Same message as a missing shop, so ids of hidden shops can't be probed.
        if (!shop.isVisibleTo(currentUserId)) {
            throw new RuntimeException("Shop not found");
        }
        return toResponses(staffRepository.findByShopAndActiveTrueOrderByNameAsc(shop));
    }

    public List<StaffDTO.StaffResponse> getMyStaff(UUID ownerId) {
        return toResponses(staffRepository.findByShopAndActiveTrueOrderByNameAsc(ownerShop(ownerId)));
    }

    @Transactional
    public StaffDTO.StaffResponse addStaff(UUID ownerId, StaffDTO.SaveStaffRequest request) {
        Shop shop = ownerShop(ownerId);
        if (staffRepository.findByShopAndActiveTrueOrderByNameAsc(shop).size() >= MAX_STAFF) {
            throw new RuntimeException("A shop can have up to " + MAX_STAFF + " stylists");
        }
        Staff staff = Staff.builder()
                .shop(shop)
                .name(cleanName(request.getName()))
                .specialty(cleanSpecialty(request.getSpecialty()))
                .active(true)
                .build();
        return StaffDTO.StaffResponse.from(staffRepository.save(staff));
    }

    @Transactional
    public StaffDTO.StaffResponse updateStaff(UUID ownerId, UUID staffId, StaffDTO.SaveStaffRequest request) {
        Staff staff = ownedStaff(ownerId, staffId);
        staff.setName(cleanName(request.getName()));
        staff.setSpecialty(cleanSpecialty(request.getSpecialty()));
        return StaffDTO.StaffResponse.from(staffRepository.save(staff));
    }

    /**
     * Takes a stylist off the booking screen. Their past bookings keep pointing at them,
     * and upcoming bookings stay as they are, so nothing a customer booked disappears.
     */
    @Transactional
    public void removeStaff(UUID ownerId, UUID staffId) {
        Staff staff = ownedStaff(ownerId, staffId);
        staff.setActive(false);
        staffRepository.save(staff);
    }

    private Shop ownerShop(UUID ownerId) {
        User owner = userRepository.findById(ownerId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return shopRepository.findByOwnerAndIsActiveTrue(owner)
                .orElseThrow(() -> new RuntimeException("Shop not found"));
    }

    private Staff ownedStaff(UUID ownerId, UUID staffId) {
        Shop shop = ownerShop(ownerId);
        Staff staff = staffRepository.findById(staffId)
                .orElseThrow(() -> new RuntimeException("Stylist not found"));
        if (!staff.getShop().getId().equals(shop.getId()) || !staff.isActive()) {
            throw new RuntimeException("Stylist not found");
        }
        return staff;
    }

    private static String cleanName(String name) {
        String trimmed = name == null ? "" : name.trim();
        if (trimmed.isEmpty()) {
            throw new RuntimeException("Please enter the stylist's name");
        }
        if (trimmed.length() > 60) {
            throw new RuntimeException("The name can be at most 60 characters");
        }
        return trimmed;
    }

    private static String cleanSpecialty(String specialty) {
        if (specialty == null || specialty.isBlank()) return null;
        String trimmed = specialty.trim();
        return trimmed.length() > 100 ? trimmed.substring(0, 100) : trimmed;
    }

    private static List<StaffDTO.StaffResponse> toResponses(List<Staff> staff) {
        return staff.stream().map(StaffDTO.StaffResponse::from).collect(Collectors.toList());
    }
}
