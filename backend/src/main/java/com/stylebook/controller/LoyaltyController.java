package com.stylebook.controller;

import jakarta.validation.Valid;
import com.stylebook.dto.LoyaltyDTO;
import com.stylebook.dto.ShopDTO;
import com.stylebook.service.LoyaltyService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class LoyaltyController {

    private final LoyaltyService loyaltyService;

    /**
     * Public, like the rest of browsing (GET /api/shops/**). Signed in, it also returns the
     * customer's stamps; signed out, just the offer.
     */
    @GetMapping("/api/shops/{shopId}/loyalty")
    public ResponseEntity<LoyaltyDTO.LoyaltyStatus> getStatus(
            @PathVariable UUID shopId,
            Authentication authentication) {
        UUID customerId = authentication != null && authentication.getPrincipal() instanceof UUID id ? id : null;
        return ResponseEntity.ok(loyaltyService.getStatus(shopId, customerId));
    }

    @PutMapping("/api/loyalty/my-shop")
    public ResponseEntity<ShopDTO.ShopResponse> updateOffer(
            @Valid @RequestBody LoyaltyDTO.UpdateLoyaltyRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(loyaltyService.updateOffer((UUID) authentication.getPrincipal(), request));
    }
}
