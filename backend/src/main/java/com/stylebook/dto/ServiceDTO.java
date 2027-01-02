package com.stylebook.dto;

import com.stylebook.entity.Service;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;

public class ServiceDTO {

    @Data
    public static class ServiceResponse {
        private String id;
        private String shopId;
        private String name;
        private BigDecimal price;
        private Integer durationMinutes;

        public static ServiceResponse from(Service service) {
            ServiceResponse response = new ServiceResponse();
            response.setId(service.getId().toString());
            response.setShopId(service.getShop().getId().toString());
            response.setName(service.getName());
            response.setPrice(service.getPrice());
            response.setDurationMinutes(service.getDurationMinutes());
            return response;
        }
    }

    @Data
    public static class CreateServiceRequest {
        @NotBlank(message = "Please give the service a name")
        @Size(max = 60, message = "Service name can be at most 60 characters")
        private String name;
        @NotNull(message = "Please enter a price")
        @DecimalMin(value = "0.01", message = "Price must be more than 0")
        @DecimalMax(value = "100000", message = "Price can be at most GHS 100,000")
        private BigDecimal price;
        @NotNull(message = "Please enter how long it takes")
        @Min(value = 5, message = "A service takes at least 5 minutes")
        @Max(value = 720, message = "A service can take at most 12 hours")
        private Integer durationMinutes;
    }
}