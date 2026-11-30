package main

import (
	"math"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Struct for Bucket
type Bucket struct {
	tokens     float64
	lastRefill time.Time
}

// Struct For RateLimiter
type RateLimiter struct {
	mu         sync.Mutex
	buckets    map[string]*Bucket
	capacity   float64
	refillRate float64
}

// Func to cleanup the inactive IpAdress in bucker
func (rl *RateLimiter) cleanupLoop() {
	ticker := time.NewTicker(5 * time.Minute) // Tick in every five min
	// If fn stops somehow cleanup ticker
	defer ticker.Stop()

	for range ticker.C {
		rl.mu.Lock()
		for ip, b := range rl.buckets {
			if time.Since(b.lastRefill) > 10*time.Minute {
				// Delete IP's that inactive for more than 10 mins
				delete(rl.buckets, ip)
			}
		}
		rl.mu.Unlock()
	}
}

// Intitialize Rate RateLimiter
func intitializeRateLimiter(capacity, refillRate float64) *RateLimiter {
	rl := &RateLimiter{
		buckets:    make(map[string]*Bucket),
		capacity:   capacity,
		refillRate: refillRate,
	}

	go rl.cleanupLoop()
	return rl
}

// Func for handling rateLimiting Logic
func (rl *RateLimiter) Allow(ip string) (bool, int) {
	// Lock & Unlock
	rl.mu.Lock()
	defer rl.mu.Unlock()

	// Check for req IP's & if not create new
	now := time.Now()
	b, exists := rl.buckets[ip]
	if !exists {
		rl.buckets[ip] = &Bucket{
			tokens:     rl.refillRate - 1,
			lastRefill: now,
		}
		return true, 0
	}

	// Calc the tokens & return
	elapsed := now.Sub(b.lastRefill).Seconds()
	// Take the min the capacity so it won't exceeds it
	b.tokens = min(rl.capacity, b.tokens+elapsed*rl.refillRate)
	b.lastRefill = now
	if b.tokens >= 1.0 {
		b.tokens -= 1.0
		return true, 0
	}

	// Bucket empty try after this much time
	retryAfter := int(math.Ceil((1.0 - b.tokens) / rl.refillRate))
	if retryAfter < 1 {
		retryAfter = 1
	}
	return false, retryAfter
}

// Extract IP Address from Request
func extractClientIP(r *http.Request) string {
	// CloudFlared Ip Address
	if cfIp := r.Header.Get("CF-Connecting-IP"); cfIp != "" {
		return cfIp
	}

	// Standard Proxy Header (MainIp, proxy1, proxy2)
	if xff := r.Header.Get("X-Forwaded-FOR"); xff != "" {
		return strings.TrimSpace(strings.Split(xff, ",")[0])
	}

	// Local Testing
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return ip
}

// RateLimiter MiddleWare
func RateLimitMiddleware(rl *RateLimiter, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip := extractClientIP(r)
		allowed, retryAfter := rl.Allow(ip)
		if !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(retryAfter))
			http.Error(w, "429 Too Many Requests", http.StatusTooManyRequests)
			return
		}
		next(w, r)
	}
}
