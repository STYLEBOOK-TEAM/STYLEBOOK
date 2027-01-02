package com.stylebook.controller;

import jakarta.validation.Valid;
import com.stylebook.dto.StaffDTO;
import com.stylebook.service.StaffService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Stylists. Listing a shop's stylists is public (it sits under GET /api/shops/**, which the
 * security rules leave open, like the rest of browsing). Everything under /api/staff needs
 * a signed-in owner and only ever touches that owner's own shop.
 */
@RestController
@RequiredArgsConstructor
public class StaffController {

    private final StaffService staffService;

    @GetMapping("/api/shops/{shopId}/staff")
    public ResponseEntity<List<StaffDTO.StaffResponse>> getShopStaff(
            @PathVariable UUID shopId,
            Authentication authentication) {
        UUID currentUserId = authentication != null ?
                (UUID) authentication.getPrincipal() : null;
        return ResponseEntity.ok(staffService.getShopStaff(shopId, currentUserId));
    }

    @GetMapping("/api/staff/my")
    public ResponseEntity<List<StaffDTO.StaffResponse>> getMyStaff(Authentication authentication) {
        return ResponseEntity.ok(staffService.getMyStaff((UUID) authentication.getPrincipal()));
    }

    @PostMapping("/api/staff")
    public ResponseEntity<StaffDTO.StaffResponse> addStaff(
            @Valid @RequestBody StaffDTO.SaveStaffRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(staffService.addStaff((UUID) authentication.getPrincipal(), request));
    }

    @PutMapping("/api/staff/{staffId}")
    public ResponseEntity<StaffDTO.StaffResponse> updateStaff(
            @PathVariable UUID staffId,
            @Valid @RequestBody StaffDTO.SaveStaffRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(staffService.updateStaff((UUID) authentication.getPrincipal(), staffId, request));
    }

    @DeleteMapping("/api/staff/{staffId}")
    public ResponseEntity<Void> removeStaff(
            @PathVariable UUID staffId,
            Authentication authentication) {
        staffService.removeStaff((UUID) authentication.getPrincipal(), staffId);
        return ResponseEntity.ok().build();
    }
}
