
package com.cyberhockey.backend.controller;

import com.cyberhockey.backend.service.AuthService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> data) {
        try {
            authService.register(
                    data.get("email"),
                    data.get("password")
            );
            return ResponseEntity.ok(
                    Map.of("message", "Registration successful")
            );
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(
                    Map.of("error", e.getMessage())
            );
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> data) {
        boolean success = authService.login(
                data.get("email"),
                data.get("password")
        );

        if (success) {
            return ResponseEntity.ok(
                    Map.of("message", "Login successful")
            );
        }

        return ResponseEntity.status(401).body(
                Map.of("error", "Invalid email or password")
        );
    }
    @PostMapping("/logout")
public ResponseEntity<?> logout(@RequestBody Map<String, String> data) {
    authService.logout(data.get("email"));

    return ResponseEntity.ok(
            Map.of("message", "Logout successful")
    );
}
}
