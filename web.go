// Package web embeds the built Waddleby browser client.
package web

import (
	"embed"
	"io/fs"
)

//go:embed all:dist
var bundle embed.FS

// Files returns the static bundle with index.html at its root. The bundle
// also holds contract.json, which names the client API version it was built for.
func Files() fs.FS {
	files, err := fs.Sub(bundle, "dist")
	if err != nil {
		panic(err) // The path is constant and embedded.
	}
	return files
}
