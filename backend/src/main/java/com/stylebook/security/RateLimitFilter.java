package com.stylebook.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Per-IP rate limiting for the API.
 *
 * <p>Sign-in, sign-up and the code endpoints (verify, resend, forgot, reset) get tight limits,
 * because those are what attackers hammer. Everything else under /api gets a loose limit that
 * only stops floods. Images (/uploads) and the WebSocket are not counted.
 *
 * <p>Limits are deliberately generous. Many phones in Ghana share one public IP address through
 * their mobile carrier, so a strict per-IP limit would lock out innocent neighbours. The
 * per-account limits in AuthService (5 wrong codes) are the real protection for one account;
 * this filter is the second layer that slows a single source down.
 *
 * <p>Counters live in memory: they reset when the app restarts and are not shared between
 * several copies of the app. That is fine for one Render container.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RateLimitFilter extends OncePerRequestFilter {

    private enum Rule {
        LOGIN(20, 60_000L),          // 20 sign-in attempts per minute per IP
        REGISTER(20, 600_000L),      // 20 sign-ups per 10 minutes per IP
        CODES(15, 600_000L),         // 15 verify/resend/forgot/reset calls per 10 minutes per IP
        GENERAL(1000, 60_000L);      // 1000 other API calls per minute per IP

        final int limit;
        final long windowMs;

        Rule(int limit, long windowMs) {
            this.limit = limit;
            this.windowMs = windowMs;
        }
    }

    private static final class Window {
        final long start;
        final long windowMs;
        volatile int count = 1;

        Window(long start, long windowMs) {
            this.start = start;
            this.windowMs = windowMs;
        }
    }

    /** Safety valve so a flood of spoofed addresses cannot grow the map without limit. */
    private static final int MAX_TRACKED = 200_000;

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    @Value("${stylebook.rate-limit.enabled:true}")
    private boolean enabled;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        Rule rule = enabled ? ruleFor(request) : null;
        if (rule != null) {
            long retryAfterMs = check(clientIp(request) + "|" + rule.name(), rule);
            if (retryAfterMs > 0) {
                reject(response, retryAfterMs);
                return;
            }
        }
        chain.doFilter(request, response);
    }

    private Rule ruleFor(HttpServletRequest request) {
        String method = request.getMethod();
        String path = request.getRequestURI();

        if ("OPTIONS".equals(method)) {
            return null;
        }
        if (path.startsWith("/uploads/") || path.startsWith("/ws")) {
            return null;
        }
        if ("POST".equals(method)) {
            // Deleting an account checks a password, so it gets the same limit as logging in.
            if (path.equals("/api/auth/login") || path.equals("/account/delete")) {
                return Rule.LOGIN;
            }
            if (path.startsWith("/api/auth/register/")) {
                return Rule.REGISTER;
            }
            if (path.equals("/api/auth/verify-otp")
                    || path.equals("/api/auth/resend-otp")
                    || path.equals("/api/auth/forgot-password")
                    || path.equals("/api/auth/reset-password")) {
                return Rule.CODES;
            }
        }
        if (path.startsWith("/api/")) {
            return Rule.GENERAL;
        }
        return null;
    }

    /**
     * Returns 0 if the request is allowed, otherwise how many milliseconds until the window
     * resets. A fixed window per (IP, rule) pair.
     */
    private long check(String key, Rule rule) {
        long now = System.currentTimeMillis();
        if (windows.size() > MAX_TRACKED) {
            windows.clear();
        }
        Window window = windows.compute(key, (k, current) -> {
            if (current == null || now - current.start >= current.windowMs) {
                return new Window(now, rule.windowMs);
            }
            current.count++;
            return current;
        });
        if (window.count > rule.limit) {
            return Math.max(1L, window.start + window.windowMs - now);
        }
        return 0L;
    }

    /**
     * Behind Render (or any reverse proxy) the real client address arrives in X-Forwarded-For.
     * The proxy appends the address it saw to the END of that header, while anything the caller
     * put there comes earlier, so the last entry is the one that can be trusted. Without a
     * proxy (running locally) the header is absent and the socket address is used.
     *
     * <p>If this app is ever exposed directly to the internet with no proxy in front, remove the
     * header branch, because then a caller could set the header to dodge the limit.
     */
    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String[] parts = forwarded.split(",");
            String last = parts[parts.length - 1].trim();
            if (!last.isEmpty()) {
                return last;
            }
        }
        return request.getRemoteAddr();
    }

    private void reject(HttpServletResponse response, long retryAfterMs) throws IOException {
        long seconds = Math.max(1L, (retryAfterMs + 999L) / 1000L);
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader("Retry-After", String.valueOf(seconds));
        response.setContentType("application/json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"error\":\"Too many requests. Please wait a moment and try again.\"}");
    }

    /** Drops finished windows so the map does not fill up over time. */
    @Scheduled(fixedDelay = 300_000L)
    public void evictExpired() {
        long now = System.currentTimeMillis();
        windows.entrySet().removeIf(e -> now - e.getValue().start >= e.getValue().windowMs);
    }
}
