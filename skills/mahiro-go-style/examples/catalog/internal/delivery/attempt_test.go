package delivery

import (
	"context"
	"errors"
	"fmt"
	"testing"
)

func TestAttemptDistinguishesProviderOutcomes(t *testing.T) {
	cases := []struct {
		name     string
		observed Observation
		cause    error
		want     Result
		wantErr  bool
	}{
		{
			name:     "accepted but not delivered",
			observed: Observation{Disposition: Pending, ProviderRef: "remote-1"},
			want:     Result{Disposition: Pending, ProviderRef: "remote-1"},
		},
		{
			name:     "finished",
			observed: Observation{Disposition: Delivered, ProviderRef: "remote-1"},
			want:     Result{Disposition: Delivered, ProviderRef: "remote-1"},
		},
		{
			name:     "known rejection",
			observed: Observation{Disposition: Rejected},
			want:     Result{Disposition: Rejected},
		},
		{
			name:    "known not sent",
			cause:   fmt.Errorf("adapter classified: %w", ErrNotSent),
			want:    Result{Disposition: Retry},
			wantErr: true,
		},
		{
			name:     "deadline with possible effect",
			cause:    context.DeadlineExceeded,
			observed: Observation{ProviderRef: "remote-1"},
			want:     Result{Disposition: Unknown, ProviderRef: "remote-1"},
			wantErr:  true,
		},
		{
			name:     "pending without reference is unconfirmed",
			observed: Observation{Disposition: Pending},
			want:     Result{Disposition: Unknown},
			wantErr:  true,
		},
		{
			name:     "unrecognized result is not success",
			observed: Observation{Disposition: "other"},
			want:     Result{Disposition: Unknown},
			wantErr:  true,
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			const key = "delivery-7"
			calls := 0
			result, err := Attempt(ctx, key, func(gotCtx context.Context, gotKey string) (Observation, error) {
				calls++
				if gotCtx != ctx || gotKey != key {
					t.Fatalf("attempt lost context or operation key: %q", gotKey)
				}
				return tc.observed, tc.cause
			})
			if result != tc.want || (err != nil) != tc.wantErr || calls != 1 {
				t.Fatalf("result = %+v, error = %v, calls = %d; want %+v, error=%t, one call",
					result, err, calls, tc.want, tc.wantErr)
			}
			if tc.cause != nil && !errors.Is(err, tc.cause) {
				t.Fatalf("diagnostic cause = %v, want wrapping of %v", err, tc.cause)
			}
		})
	}
}

func TestCanceledBeforeAttemptDoesNotCallProvider(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	result, err := Attempt(ctx, "delivery-7", func(context.Context, string) (Observation, error) {
		t.Fatal("canceled attempt called provider")
		return Observation{}, nil
	})
	if result.Disposition != NoAttempt || !errors.Is(err, context.Canceled) {
		t.Fatalf("result = %+v, error = %v, want no attempt and canceled error", result, err)
	}
}
