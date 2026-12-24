package com.stylebook.service;

import com.stylebook.entity.Booking;
import com.stylebook.entity.Shop;
import com.stylebook.entity.User;
import com.stylebook.repository.ShopRepository;
import com.stylebook.repository.UserRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Lets people delete their own account (from the app, or from the web page at /account/delete),
 * as Google Play and the App Store require.
 *
 * What happens:
 *  - Removed: saved shops, likes, comments, reviews, notifications, notification settings
 *    and registered phones.
 *  - Upcoming bookings are cancelled. Past bookings stay in the shop's records, but no longer
 *    show who made them (the account's name, email and phone are wiped).
 *  - A shop owner's shop is taken off StyleBook straight away.
 *  - The account itself is kept only as an empty shell with a random password, so nobody can
 *    log in to it and its email address can be used to sign up again.
 * The demo accounts (@demoshops.com) can't be deleted, so the demo keeps working.
 */
@Service
@RequiredArgsConstructor
public class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);

    private final UserRepository userRepository;
    private final ShopRepository shopRepository;
    private final PasswordEncoder passwordEncoder;
    private final EntityManager em;

    /** From the app: the person is logged in and confirms with their password. */
    @Transactional
    public void deleteOwnAccount(UUID userId, String password) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Account not found"));
        checkPassword(user, password);
        delete(user);
    }

    /** From the web page: email and password. */
    @Transactional
    public void deleteByEmail(String email, String password) {
        User user = userRepository.findByEmailIgnoreCase(email == null ? "" : email.trim())
                .orElseThrow(() -> new RuntimeException("Email or password is incorrect"));
        checkPassword(user, password);
        delete(user);
    }

    private void checkPassword(User user, String password) {
        if (password == null || password.isEmpty() || !passwordEncoder.matches(password, user.getPassword())) {
            throw new RuntimeException("Email or password is incorrect");
        }
        if (user.getEmail() != null && user.getEmail().toLowerCase().endsWith("@demoshops.com")) {
            throw new RuntimeException("Demo accounts can't be deleted. Create your own account to try this.");
        }
    }

    private void delete(User user) {
        UUID id = user.getId();

        // A shop owner's shop comes off StyleBook, and its upcoming bookings are cancelled.
        shopRepository.findByOwnerAndIsActiveTrue(user).ifPresent(shop -> {
            shop.setActive(false);
            shopRepository.save(shop);
            em.createQuery("UPDATE Booking b SET b.status = :cancelled WHERE b.shop = :shop AND b.status IN :open")
                    .setParameter("cancelled", Booking.BookingStatus.CANCELLED)
                    .setParameter("shop", shop)
                    .setParameter("open", List.of(Booking.BookingStatus.PENDING, Booking.BookingStatus.CONFIRMED))
                    .executeUpdate();
        });

        // Their own upcoming bookings at other shops are cancelled.
        em.createQuery("UPDATE Booking b SET b.status = :cancelled WHERE b.customer = :user AND b.status IN :open")
                .setParameter("cancelled", Booking.BookingStatus.CANCELLED)
                .setParameter("user", user)
                .setParameter("open", List.of(Booking.BookingStatus.PENDING, Booking.BookingStatus.CONFIRMED))
                .executeUpdate();

        // Reviews go; the shops they were about get their star rating worked out again.
        @SuppressWarnings("unchecked")
        List<Shop> reviewedShops = em.createQuery("SELECT DISTINCT r.shop FROM Review r WHERE r.customer = :user")
                .setParameter("user", user).getResultList();
        em.createQuery("DELETE FROM Review r WHERE r.customer = :user").setParameter("user", user).executeUpdate();
        for (Shop shop : reviewedShops) {
            Object[] stats = (Object[]) em.createQuery("SELECT AVG(r.rating), COUNT(r) FROM Review r WHERE r.shop = :shop")
                    .setParameter("shop", shop).getSingleResult();
            Double avg = (Double) stats[0];
            shop.setAvgRating(avg == null ? 0.0 : Math.round(avg * 10.0) / 10.0);
            shop.setReviewCount(((Long) stats[1]).intValue());
            shopRepository.save(shop);
        }

        // Likes: keep each post's like count right.
        em.createQuery("UPDATE Post p SET p.likeCount = p.likeCount - 1 WHERE p.likeCount > 0 AND p.id IN "
                        + "(SELECT l.post.id FROM Like l WHERE l.user = :user)")
                .setParameter("user", user).executeUpdate();
        em.createQuery("DELETE FROM Like l WHERE l.user = :user").setParameter("user", user).executeUpdate();
        em.createQuery("DELETE FROM Comment c WHERE c.user = :user").setParameter("user", user).executeUpdate();
        em.createQuery("DELETE FROM Favourite f WHERE f.customer = :user").setParameter("user", user).executeUpdate();
        em.createQuery("DELETE FROM Notification n WHERE n.userId = :id").setParameter("id", id).executeUpdate();
        em.createQuery("DELETE FROM NotificationPreferences p WHERE p.userId = :id").setParameter("id", id).executeUpdate();
        em.createQuery("DELETE FROM UserDevice d WHERE d.userId = :id").setParameter("id", id).executeUpdate();

        // Wipe the account itself. A random password means nobody can log in to it again.
        user.setEmail("deleted-" + id + "@deleted.invalid");
        user.setFullName("Deleted user");
        user.setPhone("");
        user.setPassword(passwordEncoder.encode(UUID.randomUUID().toString() + UUID.randomUUID()));
        user.setEmailVerified(false);
        user.setEmailVerificationToken(null);
        user.setEmailVerificationTokenExpiry(null);
        user.setPasswordResetToken(null);
        user.setPasswordResetTokenExpiry(null);
        userRepository.save(user);
        log.info("[Account] Deleted account {}", id);
    }
}
