package com.stylebook.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

public class LoyaltyDTO {

    /** A shop's loyalty offer, plus the signed-in customer's progress when there is one. */
    @Data
    public static class LoyaltyStatus {
        private boolean enabled;
        private Integer visits;
        private Integer discountPercent;
        /** Completed visits on the current card (0 to visits - 1). */
        private int stamps;
        /** True when the customer's next booking at this shop gets the discount. */
        private boolean nextIsReward;
    }

    @Data
    public static class UpdateLoyaltyRequest {
        private Boolean enabled;
        @Min(value = 2, message = "Visits must be at least 2")
        @Max(value = 50, message = "Visits can be at most 50")
        private Integer visits;
        @Min(value = 1, message = "Discount must be at least 1%")
        @Max(value = 100, message = "Discount can be at most 100%")
        private Integer discountPercent;
    }
}
