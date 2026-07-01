package com.example.springauthdemo;

import com.example.springauthdemo.service.PasswordPolicyService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
class PasswordPolicyServiceTest {

    @Autowired
    private PasswordPolicyService passwordPolicyService;

    @Test
    void shouldRejectWeakPassword() {
        assertThrows(IllegalArgumentException.class, () -> passwordPolicyService.validate("weakpass"));
    }
}
