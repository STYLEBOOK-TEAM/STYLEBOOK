package com.stylebook.config;

import com.stylebook.entity.*;
import com.stylebook.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Self-healing image links, run at every start before the demo seeder. Idempotent.
 *
 * <p>Image URLs are stored as full addresses ("http://192.168.1.20:8080/uploads/n3.jpg").
 * When the backend runs on a laptop, that address changes with every WiFi network, so a demo
 * that worked at home shows blank images at the venue. This rewrites any link that points at
 * a local or private address (localhost, 127.x, 10.x, 172.16-31.x, 192.168.x) to the current
 * base URL.
 *
 * <p>Links on a public host (for example the Render address) are never touched, so running
 * the backend locally against a shared database cannot break the deployed app's images.
 */
@Component
@Order(1)
@RequiredArgsConstructor
public class ImageUrlMigrator implements CommandLineRunner {

    /** scheme://host[:port] followed by /uploads/..., where host is a local or private address. */
    private static final Pattern LOCAL_UPLOAD_URL = Pattern.compile(
        "^https?://(localhost|127\\.\\d+\\.\\d+\\.\\d+|10\\.\\d+\\.\\d+\\.\\d+|192\\.168\\.\\d+\\.\\d+"
        + "|172\\.(1[6-9]|2\\d|3[01])\\.\\d+\\.\\d+)(:\\d+)?(/uploads/.*)$");

    private final ShopRepository shopRepository;
    private final ShopPhotoRepository shopPhotoRepository;
    private final PostRepository postRepository;
    private final PromoRepository promoRepository;

    @Value("${stylebook.app.base-url}")
    private String baseUrl;

    @Override
    @Transactional
    public void run(String... args) {
        int fixed = 0;
        for (Shop shop : shopRepository.findAll()) {
            String updated = migrate(shop.getCoverImageUrl());
            if (updated != null) {
                shop.setCoverImageUrl(updated);
                shopRepository.save(shop);
                fixed++;
            }
            String updatedLogo = migrate(shop.getLogoUrl());
            if (updatedLogo != null) {
                shop.setLogoUrl(updatedLogo);
                shopRepository.save(shop);
                fixed++;
            }
        }
        for (ShopPhoto photo : shopPhotoRepository.findAll()) {
            String updated = migrate(photo.getImageUrl());
            if (updated != null) {
                photo.setImageUrl(updated);
                shopPhotoRepository.save(photo);
                fixed++;
            }
        }
        for (Post post : postRepository.findAll()) {
            String updated = migrate(post.getImageUrl());
            if (updated != null) {
                post.setImageUrl(updated);
                postRepository.save(post);
                fixed++;
            }
        }
        for (Promo promo : promoRepository.findAll()) {
            String updated = migrate(promo.getImageUrl());
            if (updated != null) {
                promo.setImageUrl(updated);
                promoRepository.save(promo);
                fixed++;
            }
        }
        if (fixed > 0) {
            System.out.println("[ImageUrls] Rewrote " + fixed + " old image links to " + baseUrl);
        }
    }

    /** Returns the rewritten URL, or null when the link is already right or is not local. */
    private String migrate(String url) {
        if (url == null) return null;
        Matcher m = LOCAL_UPLOAD_URL.matcher(url);
        if (!m.matches()) return null;
        String rewritten = trimmedBaseUrl() + m.group(4);
        return rewritten.equals(url) ? null : rewritten;
    }

    private String trimmedBaseUrl() {
        return baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
    }
}
