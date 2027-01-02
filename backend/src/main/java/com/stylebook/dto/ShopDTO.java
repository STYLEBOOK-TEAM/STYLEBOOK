package com.stylebook.dto;
import com.stylebook.entity.Shop;
import jakarta.validation.constraints.*;
import lombok.Data;
import java.util.List;
public class ShopDTO {
    @Data
    public static class PhotoResponse {
        private String id;
        private String imageUrl;
    }
    @Data
    public static class ShopResponse {
        private String id;
        private String ownerId;
        private String ownerName;
        private String name;
        private String category;
        private String description;
        private String city;
        private Double latitude;
        private Double longitude;
        private Double distanceKm;
        private String googleMapsLink;
        private String locationDescription;
        private String coverImageUrl;
        private String logoUrl;
        private String plan;
        private boolean isActive;
        private String openingHours;
        private Double avgRating;
        private Integer reviewCount;
        private List<ServiceDTO.ServiceResponse> services;
        private List<String> photoUrls;
        private List<PhotoResponse> photos;
        private boolean isFavourited;
        private boolean isOpen;
        private String todayHours;
        private String approvalStatus;
        private String rejectionReason;
        private boolean loyaltyEnabled;
        private Integer loyaltyVisits;
        private Integer loyaltyDiscountPercent;
        public static ShopResponse from(Shop shop) {
            ShopResponse response = new ShopResponse();
            response.setId(shop.getId().toString());
            response.setOwnerId(shop.getOwner().getId().toString());
            response.setOwnerName(shop.getOwner().getFullName());
            response.setName(shop.getName());
            response.setCategory(shop.getCategory().name());
            response.setDescription(shop.getDescription());
            response.setCity(shop.getCity());
            response.setLatitude(shop.getLatitude());
            response.setLongitude(shop.getLongitude());
            response.setGoogleMapsLink(shop.getGoogleMapsLink());
            response.setLocationDescription(shop.getLocationDescription());
            response.setCoverImageUrl(shop.getCoverImageUrl());
            response.setLogoUrl(shop.getLogoUrl());
            response.setPlan(shop.getPlan().name());
            response.setActive(shop.isActive());
            response.setOpeningHours(shop.getOpeningHours());
            response.setAvgRating(shop.getAvgRating());
            response.setReviewCount(shop.getReviewCount());
            response.setApprovalStatus(shop.getApprovalStatus() == null ? "APPROVED" : shop.getApprovalStatus());
            response.setRejectionReason(shop.getRejectionReason());
            response.setLoyaltyEnabled(shop.hasLoyaltyOffer());
            response.setLoyaltyVisits(shop.getLoyaltyVisits());
            response.setLoyaltyDiscountPercent(shop.getLoyaltyDiscountPercent());
            return response;
        }
    }
    @Data
    public static class UpdateShopRequest {
        @Size(min = 2, max = 80, message = "Shop name must be 2 to 80 characters")
        private String name;
        @Size(max = 1000, message = "Description can be at most 1000 characters")
        private String description;
        @Size(max = 60, message = "City can be at most 60 characters")
        private String city;
        @Size(max = 500, message = "Google Maps link is too long")
        private String googleMapsLink;
        @Size(max = 200, message = "Location description can be at most 200 characters")
        private String locationDescription;
        @Size(max = 30, message = "Unknown category")
        private String category;
        @Size(max = 2000, message = "Opening hours are too long")
        private String openingHours;
        @DecimalMin(value = "-90", message = "Location is not valid")
        @DecimalMax(value = "90", message = "Location is not valid")
        private Double latitude;
        @DecimalMin(value = "-180", message = "Location is not valid")
        @DecimalMax(value = "180", message = "Location is not valid")
        private Double longitude;
    }
}