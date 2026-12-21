package com.spentra.backend.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atMost;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public class RateLimitingFilterTest {

    @Test
    public void testRateLimiterPruning() {
        RateLimitingFilter filter = new RateLimitingFilter();
        Map<String, RateLimitingFilter.TokenBucket> buckets = filter.getBuckets();

        // Add an active bucket (last refilled now)
        RateLimitingFilter.TokenBucket activeBucket = new RateLimitingFilter.TokenBucket(100);
        activeBucket.setLastRefillTime(Instant.now());
        buckets.put("192.168.1.1", activeBucket);

        // Add an inactive bucket (last refilled 2 hours ago)
        RateLimitingFilter.TokenBucket inactiveBucket = new RateLimitingFilter.TokenBucket(100);
        inactiveBucket.setLastRefillTime(Instant.now().minusSeconds(7200));
        buckets.put("192.168.1.2", inactiveBucket);

        // Before pruning, both buckets exist
        assertEquals(2, buckets.size());

        // Perform pruning
        filter.pruneBuckets();

        // After pruning, only the active bucket remains
        assertEquals(1, buckets.size());
        assertTrue(buckets.containsKey("192.168.1.1"));
        assertFalse(buckets.containsKey("192.168.1.2"));
    }

    @Test
    public void rejectsNewClientsWhenBucketMapIsFull() throws Exception {
        RateLimitingFilter filter = new RateLimitingFilter();
        Map<String, RateLimitingFilter.TokenBucket> buckets = filter.getBuckets();
        for (int i = 0; i < 10_000; i++) {
            buckets.put("client-" + i, new RateLimitingFilter.TokenBucket(100));
        }

        HttpServletRequest request = mock(HttpServletRequest.class);
        HttpServletResponse response = mock(HttpServletResponse.class);
        FilterChain chain = mock(FilterChain.class);
        when(request.getHeaders("X-Forwarded-For")).thenReturn(Collections.enumeration(List.of("new-client")));
        when(request.getRemoteAddr()).thenReturn("10.0.0.1");
        when(response.getWriter()).thenReturn(new PrintWriter(new StringWriter()));

        filter.doFilter(request, response, chain);

        assertEquals(10_000, buckets.size());
        verify(response).setStatus(429);
        verify(chain, never()).doFilter(request, response);
    }

    private HttpServletRequest requestWith(String remoteAddress, String... forwardedForLines) {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRemoteAddr()).thenReturn(remoteAddress);
        when(request.getHeaders("X-Forwarded-For")).thenReturn(Collections.enumeration(List.of(forwardedForLines)));
        return request;
    }

    @Test
    public void usesRightmostForwardedAddressBehindOneTrustedProxy() {
        RateLimitingFilter filter = new RateLimitingFilter(1);

        // The client forged the first entries; the proxy appended the address it really saw.
        HttpServletRequest request = requestWith("10.0.0.1", "1.1.1.1, 2.2.2.2, 203.0.113.9");

        assertEquals("203.0.113.9", filter.getClientIP(request));
    }

    @Test
    public void skipsAsManyTrustedHopsAsConfigured() {
        RateLimitingFilter filter = new RateLimitingFilter(2);

        HttpServletRequest request = requestWith("10.0.0.1", "6.6.6.6, 203.0.113.9, 172.70.0.1");

        assertEquals("203.0.113.9", filter.getClientIP(request));
    }

    @Test
    public void joinsRepeatedForwardedForHeaderLines() {
        RateLimitingFilter filter = new RateLimitingFilter(1);

        HttpServletRequest request = requestWith("10.0.0.1", "6.6.6.6", "203.0.113.9");

        assertEquals("203.0.113.9", filter.getClientIP(request));
    }

    @Test
    public void ignoresForwardedHeaderWhenNoProxyIsTrusted() {
        RateLimitingFilter filter = new RateLimitingFilter(0);

        HttpServletRequest request = requestWith("198.51.100.7", "6.6.6.6");

        assertEquals("198.51.100.7", filter.getClientIP(request));
    }

    @Test
    public void fallsBackToSocketAddressWithoutEnoughForwardedHops() {
        RateLimitingFilter filter = new RateLimitingFilter(2);

        assertEquals("198.51.100.7", filter.getClientIP(requestWith("198.51.100.7", "6.6.6.6")));
        assertEquals("198.51.100.7", filter.getClientIP(requestWith("198.51.100.7")));
    }

    @Test
    public void spoofedForwardedHeaderCannotEscapeRateLimit() throws Exception {
        RateLimitingFilter filter = new RateLimitingFilter(1);
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 150; i++) {
            // The attacker rotates the forged leading entry; the proxy-appended address never changes.
            HttpServletRequest request = requestWith("10.0.0.1", "9.9.9." + i + ", 203.0.113.50");
            HttpServletResponse response = mock(HttpServletResponse.class);
            when(response.getWriter()).thenReturn(new PrintWriter(new StringWriter()));
            filter.doFilter(request, response, chain);
        }

        assertEquals(1, filter.getBuckets().size());
        // Burst capacity is 100; a few extra tokens may refill while the loop runs.
        verify(chain, atMost(105)).doFilter(any(), any());
    }
}
