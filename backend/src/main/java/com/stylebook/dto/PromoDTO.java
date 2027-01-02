package com.stylebook.dto;

import com.stylebook.entity.Promo;
import jakarta.validation.constraints.*;
import lombok.Data;

public class PromoDTO {

    @Data
    public static class CreatePromoRequest {
        @Size(max = 500, message = "Picture link is too long")
        private String imageUrl;
        @NotBlank(message = "Please describe your promo offer")
        @Size(max = 300, message = "Promo details can be at most 300 characters")
        private String details;
    }

    @Data
    public static class PromoResponse {
        private String id;
        private String shopId;
        private String shopName;
        private String shopCategory;
        private String city;
        private String imageUrl;
        private String details;
        private String createdAt;

        public static PromoResponse from(Promo promo) {
            PromoResponse response = new PromoResponse();
            response.setId(promo.getId().toString());
            response.setShopId(promo.getShop().getId().toString());
            response.setShopName(promo.getShop().getName());
            response.setShopCategory(promo.getShop().getCategory().name());
            response.setCity(promo.getShop().getCity());
            response.setImageUrl(promo.getImageUrl());
            response.setDetails(promo.getDetails());
            response.setCreatedAt(promo.getCreatedAt() != null ? promo.getCreatedAt().toString() : "");
            return response;
        }
    }
}
