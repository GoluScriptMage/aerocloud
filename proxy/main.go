package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"strings"
	"sync"

	_ "github.com/mattn/go-sqlite3"
)

// Route Table to store the routes
type RouteTable struct {
	mu     sync.RWMutex
	routes map[string]int
}

// Struct for AddRouteRequest
type AddRouteRequest struct {
	SubDomain    string `json:"subDomain"`
	CustomDomain string `json:"customDomain"`
	Port         int    `json:"port"`
}

// Intitialize the route table
func intitalizeRouteTable() *RouteTable {
	return &RouteTable{
		routes: make(map[string]int),
	}
}

// Thread-safe write
func (rt *RouteTable) Set(key string, port int) {
	key = strings.ToLower(strings.TrimSpace(key))
	if key == "" || port <= 0 {
		return
	}

	rt.mu.Lock()
	defer rt.mu.Unlock()
	rt.routes[key] = port
}

// Thread-safe read
func (rt *RouteTable) Get(key string) (int, bool) {
	key = strings.ToLower(strings.TrimSpace(key))
	if key == "" {
		return 0, false
	}

	rt.mu.RLock()
	defer rt.mu.RUnlock()
	port, ok := rt.routes[key]
	return port, ok
}

// Thread-safe delete
func (rt *RouteTable) Delete(key string) {
	key = strings.ToLower(strings.TrimSpace(key))
	if key == "" {
		return
	}

	rt.mu.Lock()
	defer rt.mu.Unlock()
	delete(rt.routes, key)
}

// Handle the request and proxy it to the appropriate port based on the subdomain
func (rt *RouteTable) ProxyHandler(w http.ResponseWriter, r *http.Request) {

	// Step A: Get the subdomain from the request
	host := strings.ToLower(strings.Split(r.Host, ":")[0])
	port, exists := rt.Get(host)
	if !exists {
		subDomain := strings.Split(host, ".")[0]
		port, exists = rt.Get(subDomain)
	}

	if !exists {
		http.Error(w, "Subdomain not found", http.StatusNotFound)
		return
	}

	// Step C: Create a reverse proxy to forward the request to the appropriate port
	targetUrl, err := url.Parse(fmt.Sprintf("http://127.0.0.1:%d", port))
	if err != nil {
		http.Error(w, "Error parsing target URL", http.StatusInternalServerError)
		return
	}

	// Step D: Create a reverse proxy worker and serve the request
	proxy := httputil.NewSingleHostReverseProxy(targetUrl)
	proxy.ServeHTTP(w, r)

}

// Handle the Hydaration of the route table and the proxying of requests
func (rt *RouteTable) HydrateFromDB(dbPath string) error {
	db, err := sql.Open("sqlite3", dbPath)
	if err != nil {
		return err
	}

	defer db.Close()

	rows, err := db.Query("SELECT subdomain, customDomain, port FROM deployments WHERE port IS NOT NULL")
	if err != nil {
		return err
	}
	defer rows.Close() // Close the rows or req after each query

	// rows.next() is actually a loop that iterates the rows & return true till it ends
	for rows.Next() {
		var subDomain string
		var customDomain sql.NullString
		var port int

		if err := rows.Scan(&subDomain, &customDomain, &port); err != nil {
			continue // Skip this row if there's an error
		}
		rt.Set(subDomain, port)
		if customDomain.Valid {
			cd := strings.ToLower(strings.TrimSpace(customDomain.String))
			rt.Set(cd, port)
			if cd != "" && !strings.HasPrefix(cd, "www.") {
				rt.Set("www."+cd, port)
			}
		}
		fmt.Printf("Hydrated route: %s -> %d\n", subDomain, port)
	}

	return nil
}

// POST /routes
func (rt *RouteTable) AddRouteHandler(w http.ResponseWriter, r *http.Request) {

	// Step A: Decode the body into req with subdomain & port
	var req AddRouteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if (req.SubDomain == "" && req.CustomDomain == "") || req.Port <= 0 {
		http.Error(w, "Invalid subdomain or port", http.StatusBadRequest)
		return
	}

	if req.SubDomain != "" {
		fmt.Printf("Adding route: %s -> %d\n", req.SubDomain, req.Port)
		rt.Set(req.SubDomain, req.Port)
	}
	if req.CustomDomain != "" {
		cd := strings.ToLower(strings.TrimSpace(req.CustomDomain))
		fmt.Printf("Adding custom domain route: %s -> %d\n", cd, req.Port)
		rt.Set(cd, req.Port)
		if cd != "" && !strings.HasPrefix(cd, "www.") {
			rt.Set("www."+cd, req.Port)
		}
	}
	fmt.Println(rt.routes)
	w.WriteHeader(http.StatusCreated)
	w.Write([]byte("Route added successfully"))
}

// GET /routes/{key}
func (rt *RouteTable) DeleteRouteHandler(w http.ResponseWriter, r *http.Request) {
	// Step A: Extract the subdomain from the url path & check if it exists
	key := r.PathValue("key")
	if key == "" {
		http.Error(w, "Subdomain not provided", http.StatusBadRequest)
		return
	}

	rt.Delete(key)
	if strings.Contains(key, ".") && !strings.HasPrefix(key, "www.") {
		rt.Delete("www." + key)
	}

	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Route deleted successfully"))
}

func (rt *RouteTable) HealthRouteHandler(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
	w.Write([]byte("Proxy Server running"))
}

func getListenAddr(envKey, defaultPort string) string {
	val := strings.TrimSpace(os.Getenv(envKey))
	if val == "" {
		val = defaultPort
	}
	if strings.HasPrefix(val, ":") {
		return val
	}
	return ":" + val
}

func main() {
	table := intitalizeRouteTable()
	table.HydrateFromDB("../server/aerocloud.db") // Hydrate the route table from the database

	// 1. Admin Mux for Control Plane
	adminMux := http.NewServeMux()
	adminMux.HandleFunc("POST /routes", table.AddRouteHandler)
	adminMux.HandleFunc("DELETE /routes/{key}", table.DeleteRouteHandler)
	adminMux.HandleFunc("GET /routes/health", table.HealthRouteHandler)

	adminAddr := getListenAddr("PROXY_ADMIN_PORT", "8081")
	proxyAddr := getListenAddr("PROXY_PORT", "8080")

	// 2. Start the admin server in goRoutine
	go func() {
		fmt.Printf("Admin Plane server running on port %s\n", adminAddr)
		if err := http.ListenAndServe(adminAddr, adminMux); err != nil {
			log.Fatalf("Admin server failed: %v", err)
		}
	}()

	// 3. Proxy Mux for Data Plane
	// 1- burst capacity, 2 req/sec refill
	rl := intitializeRateLimiter(10, 2)
	proxyMux := http.NewServeMux()
	proxyMux.HandleFunc("/", RateLimitMiddleware(rl, table.ProxyHandler))

	// 4. Start the proxy server
	fmt.Printf("Proxy server running on port %s\n", proxyAddr)
	if err := http.ListenAndServe(proxyAddr, proxyMux); err != nil {
		log.Fatalf("Proxy server failed: %v", err)
	}
}
