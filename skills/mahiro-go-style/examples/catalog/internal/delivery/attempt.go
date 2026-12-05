// Package delivery demonstrates one classified attempt. It is not a queue,
// persistent claim store or production integration.
package delivery

import (
	"context"
	"errors"
	"fmt"
)

type Disposition string

const (
	NoAttempt Disposition = "no_attempt"
	Retry     Disposition = "retry"
	Pending   Disposition = "provider_pending"
	Delivered Disposition = "delivered"
	Rejected  Disposition = "rejected"
	Unknown   Disposition = "unknown"
)

type Result struct {
	Disposition Disposition
	ProviderRef string
}

type Observation struct {
	Disposition Disposition
	ProviderRef string
}

// ErrNotSent means the adapter proved no request with a possible effect
// reached the provider. A timeout alone is not such proof.
var ErrNotSent = errors.New("delivery request known not sent")

// Send makes one attempt using a stable operation key assigned before delivery.
// A nil error means the adapter has a classified observation, not necessarily
// that the delivery completed.
type Send func(ctx context.Context, operationKey string) (Observation, error)

// Attempt is called only after the owning worker claims a durable intent.
// It requires an injected Send function, makes at most one provider call,
// does not save state, and never retries an ambiguous result.
// Result can be meaningful even when err is non-nil.
func Attempt(ctx context.Context, operationKey string, send Send) (Result, error) {
	if operationKey == "" {
		return Result{Disposition: NoAttempt}, errors.New("delivery requires an operation key")
	}
	if err := ctx.Err(); err != nil {
		return Result{Disposition: NoAttempt}, err
	}

	observed, err := send(ctx, operationKey)
	if err != nil {
		if errors.Is(err, ErrNotSent) {
			return Result{Disposition: Retry}, fmt.Errorf("send delivery: %w", err)
		}
		return Result{Disposition: Unknown, ProviderRef: observed.ProviderRef}, fmt.Errorf("send delivery: %w", err)
	}

	switch observed.Disposition {
	case Delivered, Rejected:
		return Result{Disposition: observed.Disposition, ProviderRef: observed.ProviderRef}, nil
	case Pending:
		if observed.ProviderRef != "" {
			return Result{Disposition: Pending, ProviderRef: observed.ProviderRef}, nil
		}
	}

	return Result{Disposition: Unknown, ProviderRef: observed.ProviderRef},
		errors.New("unusable provider observation for delivery")
}
