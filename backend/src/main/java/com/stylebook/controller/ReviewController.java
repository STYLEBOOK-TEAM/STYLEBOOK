package com.stylebook.controller;

import jakarta.validation.Valid;
import com.stylebook.dto.ReviewDTO;
import com.stylebook.service.FileUploadService;
import com.stylebook.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;
    private final FileUploadService fileUploadService;

    /** Uploads a photo for a review and returns its URL, to send as imageUrl with the review. */
    @PostMapping("/upload-image")
    public ResponseEntity<String> uploadReviewImage(
            @RequestParam("file") MultipartFile file,
            Authentication authentication) throws Exception {
        return ResponseEntity.ok(fileUploadService.uploadFile(file));
    }

    @PostMapping
    public ResponseEntity<ReviewDTO.ReviewResponse> createReview(
            @Valid @RequestBody ReviewDTO.CreateReviewRequest request,
            Authentication authentication) {
        UUID customerId = (UUID) authentication.getPrincipal();
        return ResponseEntity.ok(reviewService.createReview(customerId, request));
    }

    @PostMapping("/{reviewId}/reply")
    public ResponseEntity<ReviewDTO.ReviewResponse> addOwnerReply(
            @PathVariable UUID reviewId,
            @Valid @RequestBody ReviewDTO.OwnerReplyRequest request,
            Authentication authentication) {
        UUID ownerId = (UUID) authentication.getPrincipal();
        return ResponseEntity.ok(reviewService.addOwnerReply(ownerId, reviewId, request));
    }

    @DeleteMapping("/{reviewId}/reply")
    public ResponseEntity<Void> deleteOwnerReply(
            @PathVariable UUID reviewId,
            Authentication authentication) {
        UUID ownerId = (UUID) authentication.getPrincipal();
        reviewService.deleteOwnerReply(ownerId, reviewId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/shop/{shopId}")
    public ResponseEntity<List<ReviewDTO.ReviewResponse>> getShopReviews(
            @PathVariable UUID shopId,
            Authentication authentication) {
        return ResponseEntity.ok(reviewService.getShopReviews(shopId, (UUID) authentication.getPrincipal()));
    }

    @GetMapping("/shop/{shopId}/breakdown")
    public ResponseEntity<ReviewDTO.RatingBreakdown> getShopRatingBreakdown(
            @PathVariable UUID shopId,
            Authentication authentication) {
        return ResponseEntity.ok(reviewService.getShopRatingBreakdown(shopId, (UUID) authentication.getPrincipal()));
    }

    @GetMapping("/my-reviews")
    public ResponseEntity<List<ReviewDTO.ReviewResponse>> getMyReviews(
            Authentication authentication) {
        UUID customerId = (UUID) authentication.getPrincipal();
        return ResponseEntity.ok(reviewService.getMyReviews(customerId));
    }
}