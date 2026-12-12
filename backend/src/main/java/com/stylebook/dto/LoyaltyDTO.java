package com.stylebook.dto;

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
        private Integer visits;
        private Integer discountPercent;
    }
}
