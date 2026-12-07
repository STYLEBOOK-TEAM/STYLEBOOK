package com.stylebook.security;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

/**
 * Guards the STOMP/WebSocket channel, which the HTTP security rules do not cover.
 *
 * <p>Before this, anyone could open /ws and subscribe to /topic/notifications/{userId} for
 * any user id and read that person's notifications live. Now a connection must present a
 * valid JWT in its CONNECT frame, and a client may only subscribe to its own topic.
 */
@Component
@RequiredArgsConstructor
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private static final String NOTIFICATION_TOPIC = "/topic/notifications/";

    private final JwtUtils jwtUtils;

    @Value("${stylebook.ws.require-auth:true}")
    private boolean requireAuth;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();

        if (StompCommand.CONNECT.equals(command)) {
            String header = accessor.getFirstNativeHeader("Authorization");
            if (header != null && header.startsWith("Bearer ")) {
                String token = header.substring(7);
                if (jwtUtils.validateToken(token)) {
                    UUID userId = jwtUtils.getUserIdFromToken(token);
                    accessor.setUser(new UsernamePasswordAuthenticationToken(userId, null, List.of()));
                } else if (requireAuth) {
                    throw new MessageDeliveryException("Invalid or expired token");
                }
            } else if (requireAuth) {
                throw new MessageDeliveryException("Authentication required");
            }
        } else if (StompCommand.SUBSCRIBE.equals(command)) {
            String destination = accessor.getDestination();
            if (destination != null && destination.startsWith(NOTIFICATION_TOPIC)) {
                Principal user = accessor.getUser();
                if (user == null) {
                    if (requireAuth) {
                        throw new MessageDeliveryException("Authentication required");
                    }
                } else if (!destination.substring(NOTIFICATION_TOPIC.length()).equals(user.getName())) {
                    throw new MessageDeliveryException("You can only subscribe to your own notifications");
                }
            }
        }

        return message;
    }
}
