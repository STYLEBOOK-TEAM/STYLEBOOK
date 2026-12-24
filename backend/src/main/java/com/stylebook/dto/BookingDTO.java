package com.stylebook.dto;

import com.stylebook.entity.Booking;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public class BookingDTO {

    @Data
    public static class SlotsResponse {
        private boolean open;
        private List<String> slots;
    }

    @Data
    public static class CreateBookingRequest {
        @NotBlank(message = "Shop is missing")
        private String shopId;
        @NotBlank(message = "Please choose a service")
        private String serviceId;
        /** Optional. The stylist to book; left out means "any available stylist". */
        private String staffId;
        @NotNull(message = "Please choose a date")
        private LocalDate bookingDate;
        @NotNull(message = "Please choose a time")
        private LocalTime bookingTime;
    }

    @Data
    public static class RescheduleBookingRequest {
        @NotNull(message = "Please choose a date")
        private LocalDate bookingDate;
        @NotNull(message = "Please choose a time")
        private LocalTime bookingTime;
    }

    /**
     * Owner-supplied record of money collected at the shop.
     *
     * <p>Both fields are optional. Left blank, the amount defaults to the service's listed
     * price and the method to cash, which covers the common case of the owner just tapping
     * "Mark Paid" after a standard appointment.
     */
    @Data
    public static class RecordPaymentRequest {
        /** CASH, MOBILE_MONEY or CARD. Defaults to CASH. */
        private String method;

        /** Defaults to the service's listed price when omitted. */
        @DecimalMin(value = "0", message = "Amount can't be negative")
        @DecimalMax(value = "100000", message = "Amount is too large")
        private BigDecimal amount;
    }

    @Data
    public static class BookingResponse {
        private String id;
        private String customerId;
        private String customerName;
        private String customerPhone;
        private String shopId;
        private String shopName;
        private String shopCoverImage;
        private String shopLogo;
        private String serviceId;
        private String serviceName;
        private String servicePrice;
        private Integer serviceDuration;
        private String staffId;
        private String staffName;
        private LocalDate bookingDate;
        private LocalTime bookingTime;
        private String status;
        private boolean rescheduled;
        private String autoConfirmAt;
        private String createdAt;

        // Payment
        private String paymentStatus;
        private String paymentMethod;
        private BigDecimal amountPaid;
        private String paidAt;
        // Loyalty reward visit: percent off, and the price after the discount.
        private Integer loyaltyDiscountPercent;
        private String finalPrice;

        public static BookingResponse from(Booking booking) {
            BookingResponse response = new BookingResponse();
            response.setId(booking.getId().toString());
            response.setCustomerId(booking.getCustomer().getId().toString());
            response.setCustomerName(booking.getCustomer().getFullName());
            response.setCustomerPhone(booking.getCustomer().getPhone());
            response.setShopId(booking.getShop().getId().toString());
            response.setShopName(booking.getShop().getName());
            response.setShopCoverImage(booking.getShop().getCoverImageUrl());
            response.setShopLogo(booking.getShop().getLogoUrl());
            response.setServiceId(booking.getService().getId().toString());
            response.setServiceName(booking.getService().getName());
            response.setServicePrice(booking.getService().getPrice().toString());
            response.setServiceDuration(booking.getService().getDurationMinutes());
            if (booking.getStaff() != null) {
                response.setStaffId(booking.getStaff().getId().toString());
                response.setStaffName(booking.getStaff().getName());
            }
            response.setBookingDate(booking.getBookingDate());
            response.setBookingTime(booking.getBookingTime());
            response.setStatus(booking.getStatus().name());
            response.setRescheduled(Boolean.TRUE.equals(booking.getRescheduled()));
            if (booking.getAutoConfirmAt() != null) {
                response.setAutoConfirmAt(booking.getAutoConfirmAt().toString());
            }
            response.setCreatedAt(booking.getCreatedAt() != null ?
                    booking.getCreatedAt().toString() : "");

            response.setPaymentStatus(booking.getPaymentStatus() != null
                    ? booking.getPaymentStatus().name()
                    : Booking.PaymentStatus.UNPAID.name());
            if (booking.getPaymentMethod() != null) {
                response.setPaymentMethod(booking.getPaymentMethod().name());
            }
            response.setAmountPaid(booking.getAmountPaid());
            if (booking.getPaidAt() != null) {
                response.setPaidAt(booking.getPaidAt().toString());
            }
            response.setLoyaltyDiscountPercent(booking.getLoyaltyDiscountPercent());
            response.setFinalPrice(priceAfterDiscount(booking).toPlainString());

            return response;
        }

        /** The service price with any loyalty discount taken off, to 2 decimal places. */
        public static BigDecimal priceAfterDiscount(Booking booking) {
            BigDecimal price = booking.getService().getPrice();
            Integer percent = booking.getLoyaltyDiscountPercent();
            if (price == null) return BigDecimal.ZERO;
            if (percent == null || percent <= 0) return price;
            return price.multiply(BigDecimal.valueOf(100 - Math.min(percent, 100)))
                    .divide(BigDecimal.valueOf(100), 2, java.math.RoundingMode.HALF_UP);
        }
    }
}