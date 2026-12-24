package com.stylebook.controller;

import com.stylebook.service.AccountService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

/**
 * Account deletion and the public legal pages.
 *  - DELETE /api/account            : the app's "Delete my account" (logged in, confirms password)
 *  - GET/POST /account/delete       : the same from a web browser (Google Play asks for this)
 *  - GET /privacy, GET /terms       : the privacy policy and terms, as web pages
 */
@RestController
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;

    @DeleteMapping("/api/account")
    public ResponseEntity<Map<String, String>> deleteOwnAccount(
            @RequestBody(required = false) Map<String, String> body,
            Authentication authentication) {
        UUID userId = (UUID) authentication.getPrincipal();
        accountService.deleteOwnAccount(userId, body == null ? null : body.get("password"));
        return ResponseEntity.ok(Map.of("message", "Your account has been deleted."));
    }

    @GetMapping(value = "/privacy", produces = MediaType.TEXT_HTML_VALUE)
    public String privacy() throws IOException {
        return page("legal/privacy.html");
    }

    @GetMapping(value = "/terms", produces = MediaType.TEXT_HTML_VALUE)
    public String terms() throws IOException {
        return page("legal/terms.html");
    }

    @GetMapping(value = "/account/delete", produces = MediaType.TEXT_HTML_VALUE)
    public String deletePage() throws IOException {
        return page("legal/account-delete.html");
    }

    @PostMapping(value = "/account/delete", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE,
            produces = MediaType.TEXT_HTML_VALUE)
    public String deleteFromWeb(@RequestParam(required = false) String email,
                                @RequestParam(required = false) String password) throws IOException {
        String message;
        try {
            accountService.deleteByEmail(email, password);
            message = "<p class=\"note\">Your StyleBook account has been deleted.</p>";
        } catch (RuntimeException e) {
            message = "<p class=\"err\">" + HtmlUtils.htmlEscape(e.getMessage()) + "</p>";
        }
        return page("legal/account-delete.html").replace("<!--MESSAGE-->", message);
    }

    private String page(String path) throws IOException {
        try (var in = new ClassPathResource(path).getInputStream()) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
