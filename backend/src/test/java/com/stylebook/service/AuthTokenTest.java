package com.stylebook.service;

import com.stylebook.dto.AuthDTO;
import com.stylebook.entity.User;
import com.stylebook.repository.ShopRepository;
import com.stylebook.repository.UserRepository;
import com.stylebook.security.JwtUtils;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** A correct password isn't enough: the email must be confirmed before a token is issued. */
@ExtendWith(MockitoExtension.class)
class AuthTokenTest {

    @Mock private UserRepository userRepository;
    @Mock private ShopRepository shopRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtUtils jwtUtils;
    @Mock private EmailService emailService;
    @InjectMocks private AuthService authService;

    private AuthDTO.AuthResponse login(boolean verified) {
        User user = User.builder()
                .id(UUID.randomUUID()).email("ama@example.com").fullName("Ama").password("hash")
                .role(User.UserRole.CUSTOMER).emailVerified(verified).build();
        when(userRepository.findByEmailIgnoreCase("ama@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("secret1", "hash")).thenReturn(true);

        AuthDTO.LoginRequest request = new AuthDTO.LoginRequest();
        request.setEmail("ama@example.com");
        request.setPassword("secret1");
        return authService.login(request);
    }

    @Test
    @DisplayName("Unconfirmed email: no token, and the app is told why")
    void unconfirmedGetsNoToken() {
        AuthDTO.AuthResponse response = login(false);
        assertThat(response.getToken()).isNull();
        assertThat(response.isEmailVerified()).isFalse();
        verify(jwtUtils, never()).generateToken(any(), any(), any());
    }

    @Test
    @DisplayName("Confirmed email: token issued")
    void confirmedGetsToken() {
        when(jwtUtils.generateToken(any(), any(), any())).thenReturn("token");
        assertThat(login(true).getToken()).isEqualTo("token");
    }
}
