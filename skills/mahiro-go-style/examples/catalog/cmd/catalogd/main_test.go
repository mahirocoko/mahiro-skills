package main

import (
	"context"
	"io"
	"log/slog"
	"net"
	"net/http"
	"testing"
	"time"
)

func TestLoadConfigLocalAndValidated(t *testing.T) {
	for _, tc := range []struct {
		value string
		addr  string
	}{
		{"", "127.0.0.1:8080"},
		{"18081", "127.0.0.1:18081"},
		{"0", ""},
		{"65536", ""},
		{"127.0.0.1:80", ""},
	} {
		cfg, err := loadConfig(func(string) string { return tc.value })
		if tc.addr == "" {
			if err == nil {
				t.Fatalf("value %q should not pass", tc.value)
			}
		} else if err != nil || cfg.listenAddr != tc.addr {
			t.Fatalf("value %q produced config %+v error %v, want %q", tc.value, cfg, err, tc.addr)
		}
	}
}

func TestServeLocalRouteAndShutdown(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := make(chan error, 1)
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	go func() { done <- serve(ctx, listener, logger) }()

	transport := &http.Transport{}
	defer transport.CloseIdleConnections()
	client := &http.Client{Transport: transport, Timeout: 3 * time.Second}
	res, err := client.Get("http://" + listener.Addr().String() + "/items/unknown")
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != http.StatusNotFound || res.Header.Get("Content-Type") != "application/json" {
		t.Fatalf("got status %d and content type %q, want local JSON not found", res.StatusCode, res.Header.Get("Content-Type"))
	}

	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("shutdown: %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("listener did not stop within the test budget")
	}
}
