package com.example.springauthdemo;

import com.example.springauthdemo.dto.AuthRequest;
import com.example.springauthdemo.model.Role;
import com.example.springauthdemo.model.UserEntity;
import com.example.springauthdemo.repository.UserRepository;
import com.example.springauthdemo.security.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerRefreshTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtUtil jwtUtil;

    @Test
    void shouldIssueAndRotateRefreshTokens() throws Exception {
        userRepository.deleteAll();
        UserEntity user = new UserEntity();
        user.setUsername("refreshuser");
        user.setEmail("refresh@example.com");
        user.setPassword(passwordEncoder.encode("Password123!"));
        user.setRole(Role.USER);
        userRepository.save(user);

        String loginJson = "{\"username\":\"refreshuser\",\"password\":\"Password123!\"}";
        String loginResponse = mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.refreshToken").isString())
                .andReturn().getResponse().getContentAsString();

        String refreshToken = com.jayway.jsonpath.JsonPath.read(loginResponse, "$.refreshToken");
        String refreshJson = "{\"refreshToken\":\"" + refreshToken + "\"}";

        mockMvc.perform(post("/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(refreshJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.refreshToken").isString());
    }

    @Test
    void shouldInvalidateRefreshTokenAfterLogout() throws Exception {
        userRepository.deleteAll();
        UserEntity user = new UserEntity();
        user.setUsername("logoutuser");
        user.setEmail("logout@example.com");
        user.setPassword(passwordEncoder.encode("Password123!"));
        user.setRole(Role.USER);
        userRepository.save(user);

        String loginJson = "{\"username\":\"logoutuser\",\"password\":\"Password123!\"}";
        String loginResponse = mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        String refreshToken = com.jayway.jsonpath.JsonPath.read(loginResponse, "$.refreshToken");
        String authHeader = "Bearer " + com.jayway.jsonpath.JsonPath.read(loginResponse, "$.token");

        mockMvc.perform(post("/auth/logout")
                        .header("Authorization", authHeader)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
                .andExpect(status().isUnauthorized());
    }
}
