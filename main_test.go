package main

import (
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

// The pages must never lose their policy, and the map script may load only in its frame.
func TestPolicies(t *testing.T) {
	file := &fstest.MapFile{Data: []byte("x")}
	h, err := handler(fstest.MapFS{"index.html": file, "map.html": file, "assets/a.js": file}, policies)
	if err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]struct {
		code          int
		policy, cache string
	}{
		"/":            {200, "default-src 'self';", "no-store"},
		"/map.html":    {200, "default-src 'none'; script-src 'self' https://cdn.apple-mapkit.com;", "no-store"},
		"/assets/a.js": {200, "default-src 'self';", "immutable"},
		"/assets/":     {404, "default-src 'self';", "no-store"},
		"/v1/chat":     {404, "default-src 'self';", "no-store"},
	} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != want.code || !strings.HasPrefix(w.Header().Get("Content-Security-Policy"), want.policy) || !strings.Contains(w.Header().Get("Cache-Control"), want.cache) {
			t.Errorf("%s: %d %v", path, w.Code, w.Header())
		}
	}
}
