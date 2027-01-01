package com.stylebook.service;

import com.stylebook.dto.BookingDTO;
import com.stylebook.entity.Service;
import com.stylebook.entity.Shop;
import com.stylebook.entity.User;
import com.stylebook.repository.BookingRepository;
import com.stylebook.repository.ServiceRepository;
import com.stylebook.repository.ShopRepository;
import com.stylebook.repository.StaffRepository;
import com.stylebook.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Bookings the server must refuse even when the app would never send them. */
@ExtendWith(MockitoExtension.class)
class BookingRulesTest {

    private static final String OPEN_EVERY_DAY =
            "{\"MON\":\"09:00-19:00\",\"TUE\":\"09:00-19:00\",\"WED\":\"09:00-19:00\",\"THU\":\"09:00-19:00\","
            + "\"FRI\":\"09:00-19:00\",\"SAT\":\"09:00-19:00\",\"SUN\":\"09:00-19:00\"}";

    @Mock private BookingRepository bookingRepository;
    @Mock private UserRepository userRepository;
    @Mock private ShopRepository shopRepository;
    @Mock private ServiceRepository serviceRepository;
    @Mock private EmailService emailService;
    @Mock private ApplicationEventPublisher eventPublisher;
    @Mock private StaffRepository staffRepository;

    private BookingService bookingService;

    private final UUID customerId = UUID.randomUUID();
    private final UUID ownerId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        bookingService = new BookingService(
                bookingRepository, userRepository, shopRepository,
                serviceRepository, emailService, eventPublisher, staffRepository);
    }

    private Shop shop(String approvalStatus) {
        return Shop.builder()
                .id(UUID.randomUUID())
                .owner(User.builder().id(ownerId).build())
                .name("Lulu Salon")
                .openingHours(OPEN_EVERY_DAY)
                .approvalStatus(approvalStatus)
                .build();
    }

    private Service serviceOf(Shop shop) {
        return Service.builder()
                .id(UUID.randomUUID())
                .shop(shop)
                .name("Haircut")
                .price(BigDecimal.valueOf(50))
                .durationMinutes(30)
                .build();
    }

    private void book(Shop shop, Service service, LocalDate date) {
        when(userRepository.findById(customerId))
                .thenReturn(Optional.of(User.builder().id(customerId).build()));
        when(shopRepository.findById(shop.getId())).thenReturn(Optional.of(shop));
        when(serviceRepository.findById(service.getId())).thenReturn(Optional.of(service));

        BookingDTO.CreateBookingRequest request = new BookingDTO.CreateBookingRequest();
        request.setShopId(shop.getId().toString());
        request.setServiceId(service.getId().toString());
        request.setBookingDate(date);
        request.setBookingTime(LocalTime.of(12, 0));
        bookingService.createBooking(customerId, request);
    }

    @Test
    @DisplayName("A date in the past is refused")
    void pastDateIsRefused() {
        Shop shop = shop("APPROVED");
        assertThatThrownBy(() -> book(shop, serviceOf(shop), LocalDate.now().minusDays(1)))
                .hasMessageContaining("already passed");
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("Another shop's service is refused")
    void otherShopsServiceIsRefused() {
        assertThatThrownBy(() -> book(shop("APPROVED"), serviceOf(shop("APPROVED")), LocalDate.now().plusDays(1)))
                .hasMessageContaining("doesn't offer");
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("Pending, rejected and hidden shops can't be booked")
    void unapprovedShopsAreRefused() {
        for (String status : new String[]{"PENDING", "REJECTED", "HIDDEN"}) {
            Shop shop = shop(status);
            assertThatThrownBy(() -> book(shop, serviceOf(shop), LocalDate.now().plusDays(1)))
                    .hasMessageContaining("not taking bookings");
        }
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("A hidden shop is visible to its owner only")
    void hiddenShopVisibility() {
        Shop hidden = shop("HIDDEN");
        assertThat(hidden.isVisibleTo(ownerId)).isTrue();
        assertThat(hidden.isVisibleTo(customerId)).isFalse();
        assertThat(hidden.isVisibleTo(null)).isFalse();
        assertThat(shop("APPROVED").isVisibleTo(null)).isTrue();
    }
}
