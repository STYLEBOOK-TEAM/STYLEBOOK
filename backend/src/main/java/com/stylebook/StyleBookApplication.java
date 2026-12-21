package com.stylebook;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

@SpringBootApplication
@EnableScheduling
@EnableAsync
public class StyleBookApplication {
    public static void main(String[] args) {
        useDatabaseUrlIfSet();
        SpringApplication.run(StyleBookApplication.class, args);
    }

    /**
     * Lets a host give the database as one DATABASE_URL in the usual form
     * postgresql://user:password@host/database?sslmode=require (what Neon, Render and most
     * hosts show), instead of three separate SPRING_DATASOURCE_* settings. Does nothing when
     * DATABASE_URL is missing or SPRING_DATASOURCE_URL is already set.
     */
    static void useDatabaseUrlIfSet() {
        String raw = System.getenv("DATABASE_URL");
        if (raw == null || raw.isBlank() || System.getenv("SPRING_DATASOURCE_URL") != null) return;
        try {
            String[] jdbc = toJdbc(raw.trim());
            System.setProperty("spring.datasource.url", jdbc[0]);
            System.setProperty("spring.datasource.username", jdbc[1]);
            System.setProperty("spring.datasource.password", jdbc[2]);
            System.out.println("[Database] Using DATABASE_URL (" + jdbc[3] + ")");
        } catch (Exception e) {
            System.out.println("[Database] DATABASE_URL could not be read, so it is ignored: " + e.getMessage());
        }
    }

    /** Returns {jdbcUrl, username, password, host} for a postgres:// or postgresql:// URL. */
    static String[] toJdbc(String raw) throws Exception {
        URI uri = new URI(raw);
        String scheme = uri.getScheme();
        if (!"postgres".equals(scheme) && !"postgresql".equals(scheme)) {
            throw new IllegalArgumentException("it must start with postgresql://");
        }
        String userInfo = uri.getRawUserInfo();
        if (userInfo == null || !userInfo.contains(":")) {
            throw new IllegalArgumentException("it has no user name and password");
        }
        int colon = userInfo.indexOf(':');
        String user = decode(userInfo.substring(0, colon));
        String password = decode(userInfo.substring(colon + 1));
        String host = uri.getHost();
        String port = uri.getPort() > 0 ? ":" + uri.getPort() : "";
        String database = uri.getPath() == null || uri.getPath().length() <= 1 ? "/postgres" : uri.getPath();

        // Keep sslmode and similar settings; drop channel_binding, which older drivers don't know.
        StringBuilder query = new StringBuilder();
        if (uri.getRawQuery() != null) {
            for (String part : uri.getRawQuery().split("&")) {
                if (part.isEmpty() || part.startsWith("channel_binding=")) continue;
                query.append(query.length() == 0 ? "?" : "&").append(part);
            }
        }
        return new String[]{"jdbc:postgresql://" + host + port + database + query, user, password, host};
    }

    private static String decode(String s) {
        return URLDecoder.decode(s.replace("+", "%2B"), StandardCharsets.UTF_8);
    }
}
