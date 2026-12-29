// Waddleby-web serves the built web app and nothing else. It holds no secrets
// and calls nobody. A proxy sends the API of the same address to the backend.
package main

import (
	"context"
	"embed"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

//go:embed all:dist
var bundle embed.FS

// The policies of the two pages. The browser tests run under the same file.
//
//go:embed headers.json
var policies []byte

func handler(site fs.FS, raw []byte) (http.Handler, error) {
	var policy struct{ Page, Map string }
	if err := json.Unmarshal(raw, &policy); err != nil || policy.Page == "" || policy.Map == "" {
		return nil, errors.New("headers.json needs a policy for page and map")
	}
	files := http.FileServerFS(site)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-store")
		h.Set("Content-Security-Policy", policy.Page)
		// The app recognizes a proxy that sends the API here.
		h.Set("X-Waddleby-Role", "web")
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if name == "" {
			files.ServeHTTP(w, r)
			return
		}
		// Only files. No directory listing and no redirect for index.html.
		if info, err := fs.Stat(site, name); err != nil || info.IsDir() || name == "index.html" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		if name == "map.html" {
			h.Set("Content-Security-Policy", policy.Map)
		}
		if strings.HasPrefix(name, "assets/") {
			// These names contain a hash of the content.
			h.Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		files.ServeHTTP(w, r)
	}), nil
}

func run(ctx context.Context, args []string) error {
	if len(args) == 1 && args[0] == "probe" {
		client := http.Client{Timeout: 2 * time.Second}
		res, err := client.Get("http://127.0.0.1:8080/version.json")
		if err != nil {
			return err
		}
		defer func() { _ = res.Body.Close() }()
		if res.StatusCode != http.StatusOK {
			return errors.New("not ready")
		}
		return nil
	}
	site, err := fs.Sub(bundle, "dist")
	if err != nil {
		return err
	}
	h, err := handler(site, policies)
	if err != nil {
		return err
	}
	var drain time.Duration
	if wait := os.Getenv("WADDLEBY_DRAIN"); wait != "" {
		if drain, err = time.ParseDuration(wait); err != nil || drain < 0 || drain > 30*time.Second {
			return errors.New("WADDLEBY_DRAIN is a duration up to 30s")
		}
	}
	server := &http.Server{Addr: ":8080", Handler: h, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 5 * time.Second,
		WriteTimeout: time.Minute, IdleTimeout: 2 * time.Minute, MaxHeaderBytes: 16 << 10}
	stopped := make(chan error, 1)
	go func() {
		<-ctx.Done()
		// Kubernetes still sends requests here for a moment after the signal.
		time.Sleep(drain)
		grace, cancel := context.WithTimeout(context.Background(), 4*time.Second)
		defer cancel()
		stopped <- server.Shutdown(grace)
	}()
	version, _ := fs.ReadFile(site, "version.json")
	slog.Info("serving the web app", "version", strings.TrimSpace(string(version)))
	if err := server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return <-stopped
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, os.Args[1:]); err != nil {
		slog.Error("stopped", "error", err)
		os.Exit(1)
	}
}
