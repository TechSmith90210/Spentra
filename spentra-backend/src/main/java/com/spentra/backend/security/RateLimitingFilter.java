package com.spentra.backend.security;

import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Instant;
import java.util.Collections;
import java.util.Enumeration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RateLimitingFilter implements Filter {

    private static final int MAX_TRACKED_CLIENTS = 10_000;

    /**
     * Number of trusted reverse proxies in front of the application. Each one appends the
     * address it saw to X-Forwarded-For, so the client address is the entry that many positions
     * from the right. Entries further left are supplied by the client and are never trusted.
     * With 0 the header is ignored and the socket address is used.
     */
    private final int trustedProxyCount;

    public RateLimitingFilter() {
        this(1);
    }

    @Autowired
    public RateLimitingFilter(@Value("${app.rate-limit.trusted-proxy-count:1}") int trustedProxyCount) {
        this.trustedProxyCount = Math.max(0, trustedProxyCount);
    }

    // Map to store token buckets for each IP address
    private final Map<String, TokenBucket> buckets = new ConcurrentHashMap<>();

    // Package-private getter for testing
    Map<String, TokenBucket> getBuckets() {
        return buckets;
    }

    // Clean up inactive rate limiting buckets to prevent memory leaks and DoS/OOM issues
    @Scheduled(fixedRate = 600000) // Run every ten minutes
    public void pruneBuckets() {
        Instant oneHourAgo = Instant.now().minusSeconds(3600);
        buckets.entrySet().removeIf(entry -> entry.getValue().getLastRefillTime().isBefore(oneHourAgo));
    }

    // Rate limit configuration
    private static final long BUCKET_CAPACITY = 100; // Max burst requests
    private static final long REFILL_TOKENS = 10;   // Tokens added per refill period
    private static final long REFILL_DURATION_SECONDS = 10; // Refill period

    @Override
    public void init(FilterConfig filterConfig) throws ServletException {
        // No initialization needed
    }

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        
        if (request instanceof HttpServletRequest && response instanceof HttpServletResponse) {
            HttpServletRequest httpRequest = (HttpServletRequest) request;
            HttpServletResponse httpResponse = (HttpServletResponse) response;

            String ipAddress = getClientIP(httpRequest);
            TokenBucket bucket = buckets.get(ipAddress);
            if (bucket == null) {
                if (buckets.size() >= MAX_TRACKED_CLIENTS) {
                    writeTooManyRequests(httpResponse);
                    return;
                }
                bucket = buckets.computeIfAbsent(ipAddress, k -> new TokenBucket(BUCKET_CAPACITY));
            }

            if (!bucket.tryConsume()) {
                writeTooManyRequests(httpResponse);
                return;
            }
        }

        chain.doFilter(request, response);
    }

    private void writeTooManyRequests(HttpServletResponse response) throws IOException {
        response.setStatus(429);
        response.setContentType("application/json");

        String jsonResponse = String.format(
                "{\"message\": \"Too many requests. Please try again later.\", " +
                        "\"statusCode\": 429, " +
                        "\"timestamp\": \"%s\"}",
                java.time.ZonedDateTime.now());

        response.getWriter().write(jsonResponse);
    }

    @Override
    public void destroy() {
        // No cleanup needed
    }

    String getClientIP(HttpServletRequest request) {
        String remoteAddress = request.getRemoteAddr();
        if (trustedProxyCount == 0) {
            return remoteAddress;
        }

        Enumeration<String> headers = request.getHeaders("X-Forwarded-For");
        if (headers == null) {
            return remoteAddress;
        }
        String forwardedFor = String.join(",", Collections.list(headers));
        if (forwardedFor.isBlank()) {
            return remoteAddress;
        }

        String[] hops = forwardedFor.split(",");
        int index = hops.length - trustedProxyCount;
        if (index < 0) {
            // Fewer hops than trusted proxies: the header was not added by our proxies.
            return remoteAddress;
        }
        String client = hops[index].trim();
        return client.isEmpty() ? remoteAddress : client;
    }

    // Inner class representing a Token Bucket for a single client
    static class TokenBucket {
        private final long capacity;
        private double tokens;
        private Instant lastRefillTime;

        public TokenBucket(long capacity) {
            this.capacity = capacity;
            this.tokens = capacity;
            this.lastRefillTime = Instant.now();
        }

        public Instant getLastRefillTime() {
            return lastRefillTime;
        }

        void setLastRefillTime(Instant lastRefillTime) {
            this.lastRefillTime = lastRefillTime;
        }

        public synchronized boolean tryConsume() {
            refill();
            if (tokens >= 1) {
                tokens -= 1;
                return true;
            }
            return false;
        }

        private void refill() {
            Instant now = Instant.now();
            long timeElapsed = java.time.Duration.between(lastRefillTime, now).toSeconds();
            
            if (timeElapsed > 0) {
                double tokensToAdd = (double) timeElapsed / REFILL_DURATION_SECONDS * REFILL_TOKENS;
                tokens = Math.min(capacity, tokens + tokensToAdd);
                lastRefillTime = now;
            }
        }
    }
}
