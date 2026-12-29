
package com.cyberhockey.backend.service;

import com.cyberhockey.backend.entity.User;
import com.cyberhockey.backend.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    // Stores emails of currently logged-in accounts
    private final Set<String> activeUsers =
            ConcurrentHashMap.newKeySet();

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public User register(String email, String password) {

        if (userRepository.findByEmail(email).isPresent()) {
            throw new RuntimeException("Email already exists");
        }

        String hashedPassword = passwordEncoder.encode(password);

        User user = new User(email, hashedPassword);

        return userRepository.save(user);
    }

    public synchronized boolean login(String email, String password) {

        User user = userRepository.findByEmail(email)
                .orElse(null);

        if (user == null ||
                !passwordEncoder.matches(password, user.getPassword())) {
            return false;
        }

        // Reject an account that is already logged in
        return activeUsers.add(email.toLowerCase());
    }

    public void logout(String email) {
        if (email != null) {
            activeUsers.remove(email.toLowerCase());
        }
    }
    public boolean isLoggedIn(String email) {
    return email != null && activeUsers.contains(email.toLowerCase());
}
}
