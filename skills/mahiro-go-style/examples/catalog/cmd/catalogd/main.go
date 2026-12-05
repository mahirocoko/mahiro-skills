package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"example.com/catalog-guide/internal/catalog"
)

type config struct {
	listenAddr string
}

func loadConfig(getenv func(string) string) (config, error) {
	port := getenv("CATALOG_PORT")
	if port == "" {
		port = "8080"
	}
	n, err := strconv.ParseUint(port, 10, 16)
	if err != nil || n == 0 {
		return config{}, errors.New("CATALOG_PORT must be an integer from 1 to 65535")
	}
	return config{listenAddr: net.JoinHostPort("127.0.0.1", strconv.FormatUint(n, 10))}, nil
}

func run(ctx context.Context, cfg config, logger *slog.Logger) error {
	listener, err := net.Listen("tcp", cfg.listenAddr)
	if err != nil {
		return fmt.Errorf("bind catalog: %w", err)
	}
	return serve(ctx, listener, logger)
}

func serve(ctx context.Context, listener net.Listener, logger *slog.Logger) error {
	mux := http.NewServeMux()
	catalog.Mount(mux, catalog.New(), logger)
	server := &http.Server{
		Handler:           mux,
		ReadHeaderTimeout: 2 * time.Second,
		ReadTimeout:       5 * time.Second,
		WriteTimeout:      5 * time.Second,
		IdleTimeout:       30 * time.Second,
	}

	result := make(chan error, 1)
	go func() { result <- server.Serve(listener) }()
	logger.Info("local catalog listener bound", "address", listener.Addr().String())
	select {
	case err := <-result:
		return fmt.Errorf("serve catalog: %w", err)
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdown); err != nil {
			closeErr := server.Close()
			<-result
			return fmt.Errorf("stop catalog: %w", errors.Join(err, closeErr))
		}
		if err := <-result; !errors.Is(err, http.ErrServerClosed) {
			return fmt.Errorf("serve catalog: %w", err)
		}
		return nil
	}
}

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	cfg, err := loadConfig(os.Getenv)
	if err != nil {
		logger.Error("invalid catalog configuration", "error", err)
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	err = run(ctx, cfg, logger)
	stop()
	if err != nil {
		logger.Error("catalog stopped with error", "error", err)
		os.Exit(1)
	}
}
