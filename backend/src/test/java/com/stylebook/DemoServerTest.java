package com.stylebook;

import com.fasterxml.jackson.databind.JsonNode;
import com.stylebook.config.DemoDataSeeder;
import com.stylebook.entity.User;
import com.stylebook.repository.StoredFileRepository;
import com.stylebook.repository.UserRepository;
import com.stylebook.security.JwtUtils;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.util.LinkedMultiValueMap;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Starts the whole server the way the online demo runs (the "demo" profile), with a throwaway
 * in-memory database, and checks the security rules through real HTTP requests.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:demo-test;DB_CLOSE_DELAY=-1;${stylebook.demo-db-options}",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "stylebook.jwt.secret=only-for-automated-tests-0123456789-0123456789",
        "stylebook.demo-password=test-only-password",
        "stylebook.upload.dir=target/test-uploads/"
})
@ActiveProfiles("demo")
class DemoServerTest {

    private static final String PASSWORD = "test-only-password";

    @Autowired private TestRestTemplate http;
    @Autowired private UserRepository userRepository;
    @Autowired private StoredFileRepository storedFileRepository;
    @Autowired private JwtUtils jwtUtils;
    @Autowired private DemoDataSeeder seeder;

    private ResponseEntity<JsonNode> login(String email, String password) {
        return http.postForEntity("/api/auth/login",
                Map.of("email", email, "password", password), JsonNode.class);
    }

    private ResponseEntity<String> get(String path, String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        return http.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), String.class);
    }

    @Test
    @DisplayName("Demo accounts use DEMO_PASSWORD; the old public password is refused")
    void demoPasswordComesFromSettings() {
        assertThat(login("admin@demoshops.com", "demo123").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        ResponseEntity<JsonNode> admin = login("admin@demoshops.com", PASSWORD);
        assertThat(admin.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(get("/api/admin/counts", admin.getBody().get("token").asText()).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }

    @Test
    @DisplayName("Changing DEMO_PASSWORD updates accounts that were already seeded")
    void changedPasswordReachesExistingAccounts() {
        try {
            ReflectionTestUtils.setField(seeder, "demoPassword", "another-password");
            seeder.run();
            assertThat(login("kofi@demoshops.com", "another-password").getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(login("kofi@demoshops.com", PASSWORD).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

            ReflectionTestUtils.setField(seeder, "demoPassword", "");
            seeder.run();
            assertThat(login("kofi@demoshops.com", "demo123").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(login("kofi@demoshops.com", "another-password").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        } finally {
            ReflectionTestUtils.setField(seeder, "demoPassword", PASSWORD);
            seeder.run();
        }
    }

    @Test
    @DisplayName("A shop waiting for approval opens for its owner only; approved shops open for everyone")
    void pendingShopIsHidden() {
        JsonNode owner = login("amina@demoshops.com", PASSWORD).getBody();
        String shop = "/api/shops/" + owner.get("shopId").asText();
        String token = owner.get("token").asText();
        for (String path : new String[]{shop, shop + "/staff", "/api/posts/shop/" + owner.get("shopId").asText()}) {
            assertThat(get(path, null).getStatusCode()).as(path).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(get(path, token).getStatusCode()).as(path).isEqualTo(HttpStatus.OK);
        }

        String approved = login("kofi@demoshops.com", PASSWORD).getBody().get("shopId").asText();
        assertThat(get("/api/shops/" + approved, null).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(get("/api/posts/feed", null).getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    @DisplayName("An uploaded photo is saved and its database copy is complete, even above 1 MB")
    void photoUploadWorks() {
        byte[] photo = new byte[3_000_000];
        new java.util.Random(1).nextBytes(photo);
        photo[0] = (byte) 0xFF;
        photo[1] = (byte) 0xD8;
        photo[2] = (byte) 0xFF;

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(login("kofi@demoshops.com", PASSWORD).getBody().get("token").asText());
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        LinkedMultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("file", new ByteArrayResource(photo) {
            @Override
            public String getFilename() {
                return "photo.jpg";
            }
        });

        ResponseEntity<String> upload = http.postForEntity("/api/posts/upload-image",
                new HttpEntity<>(form, headers), String.class);
        assertThat(upload.getStatusCode()).as(upload.getBody()).isEqualTo(HttpStatus.OK);
        String name = upload.getBody().substring(upload.getBody().lastIndexOf('/') + 1);
        assertThat(storedFileRepository.findById(name).orElseThrow().getData()).isEqualTo(photo);
    }

    @Test
    @DisplayName("An unconfirmed account gets no token, and an older token for it is refused")
    void unconfirmedAccountIsKeptOut() {
        ResponseEntity<JsonNode> signUp = http.postForEntity("/api/auth/register/customer", Map.of(
                "fullName", "New Person", "email", "new.person@example.com",
                "phone", "0241234567", "password", "secret123"), JsonNode.class);
        assertThat(signUp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(signUp.getBody().get("token").isNull()).isTrue();
        assertThat(signUp.getBody().get("emailVerified").asBoolean()).isFalse();

        User user = userRepository.findByEmailIgnoreCase("new.person@example.com").orElseThrow();
        String olderToken = jwtUtils.generateToken(user.getId(), user.getEmail(), user.getRole().name());
        assertThat(get("/api/bookings/upcoming", olderToken).getStatusCode().is4xxClientError()).isTrue();

        user.setEmailVerified(true);
        userRepository.save(user);
        assertThat(get("/api/bookings/upcoming", olderToken).getStatusCode()).isEqualTo(HttpStatus.OK);
    }
}
