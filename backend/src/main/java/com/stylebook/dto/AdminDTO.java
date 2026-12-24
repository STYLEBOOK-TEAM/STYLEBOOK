package com.stylebook.dto;

import com.stylebook.entity.Shop;
import jakarta.validation.constraints.*;
import lombok.Data;

public class AdminDTO {

    /** A shop as the admin sees it: the public details plus who owns it. */
    @Data
    public static class AdminShop {
        private ShopDTO.ShopResponse shop;
        private String ownerEmail;
        private String ownerPhone;
        private String createdAt;
        private int servicesCount;
        private int photosCount;

        public static AdminShop from(Shop entity) {
            AdminShop admin = new AdminShop();
            admin.setShop(ShopDTO.ShopResponse.from(entity));
            admin.setOwnerEmail(entity.getOwner().getEmail());
            admin.setOwnerPhone(entity.getOwner().getPhone());
            admin.setCreatedAt(entity.getCreatedAt() != null ? entity.getCreatedAt().toString() : "");
            admin.setServicesCount(entity.getServices() != null ? entity.getServices().size() : 0);
            admin.setPhotosCount(entity.getPhotos() != null ? entity.getPhotos().size() : 0);
            return admin;
        }
    }

    @Data
    public static class Counts {
        private long pending;
        private long approved;
        private long rejected;
        private long hidden;
    }

    @Data
    public static class ReasonRequest {
        @Size(max = 500, message = "Reason can be at most 500 characters")
        private String reason;
    }
}
