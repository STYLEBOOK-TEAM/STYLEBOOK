package com.stylebook.dto;

import com.stylebook.entity.Review;
import jakarta.validation.constraints.*;
import lombok.Data;

public class ReviewDTO {

    @Data
    public static class CreateReviewRequest {
        @NotBlank(message = "Booking is missing")
        private String bookingId;
        private String shopId;
        @NotNull(message = "Please choose a star rating")
        @Min(value = 1, message = "Rating must be 1 to 5 stars")
        @Max(value = 5, message = "Rating must be 1 to 5 stars")
        private Integer rating;
        @Size(max = 1000, message = "Review can be at most 1000 characters")
        private String comment;
        /** Optional: a URL returned by POST /api/reviews/upload-image. */
        private String imageUrl;
    }

    @Data
    public static class OwnerReplyRequest {
        @NotBlank(message = "Please write a reply")
        @Size(max = 1000, message = "Reply can be at most 1000 characters")
        private String reply;
    }

    @Data
    public static class ReviewResponse {
        private String id;
        private String customerId;
        private String customerName;
        private String shopId;
        private String shopName;
        private String bookingId;
        private Integer rating;
        private String comment;
        private String imageUrl;
        private String ownerReply;
        private String ownerRepliedAt;
        private String createdAt;

        /** Reviews are public, so they show "Ama M." rather than the reviewer's full name. */
        public static String publicName(String fullName) {
            if (fullName == null || fullName.isBlank()) return "StyleBook user";
            String[] parts = fullName.trim().split("\\s+");
            if (parts.length == 1) return parts[0];
            return parts[0] + " " + Character.toUpperCase(parts[parts.length - 1].charAt(0)) + ".";
        }

        public static ReviewResponse from(Review review) {
            ReviewResponse response = new ReviewResponse();
            response.setId(review.getId().toString());
            response.setCustomerId(review.getCustomer().getId().toString());
            response.setCustomerName(publicName(review.getCustomer().getFullName()));
            response.setShopId(review.getShop().getId().toString());
            response.setShopName(review.getShop().getName());
            response.setBookingId(review.getBooking().getId().toString());
            response.setRating(review.getRating());
            response.setComment(review.getComment());
            response.setImageUrl(review.getImageUrl());
            response.setOwnerReply(review.getOwnerReply());
            if (review.getOwnerRepliedAt() != null) {
                response.setOwnerRepliedAt(review.getOwnerRepliedAt().toString());
            }
            response.setCreatedAt(review.getCreatedAt().toString());
            return response;
        }
    }

    @Data
    public static class RatingBreakdown {
        private Double averageRating;
        private Integer totalReviews;
        private Long fiveStar;
        private Long fourStar;
        private Long threeStar;
        private Long twoStar;
        private Long oneStar;
    }
}