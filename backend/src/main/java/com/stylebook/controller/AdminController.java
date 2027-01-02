package com.stylebook.controller;

import jakarta.validation.Valid;
import com.stylebook.dto.AdminDTO;
import com.stylebook.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** Admin-only endpoints. AdminService refuses anyone whose account isn't marked admin. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/shops")
    public ResponseEntity<List<AdminDTO.AdminShop>> listShops(
            @RequestParam(required = false) String status,
            Authentication authentication) {
        return ResponseEntity.ok(adminService.listShops(userId(authentication), status));
    }

    @GetMapping("/counts")
    public ResponseEntity<AdminDTO.Counts> counts(Authentication authentication) {
        return ResponseEntity.ok(adminService.counts(userId(authentication)));
    }

    @PostMapping("/shops/{shopId}/approve")
    public ResponseEntity<AdminDTO.AdminShop> approve(@PathVariable UUID shopId, Authentication authentication) {
        return ResponseEntity.ok(adminService.approve(userId(authentication), shopId));
    }

    @PostMapping("/shops/{shopId}/reject")
    public ResponseEntity<AdminDTO.AdminShop> reject(
            @PathVariable UUID shopId,
            @Valid @RequestBody(required = false) AdminDTO.ReasonRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(adminService.reject(userId(authentication), shopId,
                request != null ? request.getReason() : null));
    }

    @PostMapping("/shops/{shopId}/hide")
    public ResponseEntity<AdminDTO.AdminShop> hide(
            @PathVariable UUID shopId,
            @Valid @RequestBody(required = false) AdminDTO.ReasonRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(adminService.hide(userId(authentication), shopId,
                request != null ? request.getReason() : null));
    }

    private static UUID userId(Authentication authentication) {
        return (UUID) authentication.getPrincipal();
    }
}
