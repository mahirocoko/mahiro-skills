package catalog

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

func TestCreateTitleCountsRunes(t *testing.T) {
	for _, tc := range []struct {
		name  string
		title string
		want  error
	}{
		{name: "empty", title: "   ", want: ErrInvalid},
		{name: "eighty Thai letters", title: strings.Repeat("ก", 80)},
		{name: "eighty one Thai letters", title: strings.Repeat("ก", 81), want: ErrInvalid},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, err := New().Create(context.Background(), Item{SKU: "pen", Title: tc.title})
			if !errors.Is(err, tc.want) {
				t.Fatalf("error = %v, want %v", err, tc.want)
			}
		})
	}
}

func TestCreateRejectsDuplicate(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	items := New()
	start := make(chan struct{})
	results := make(chan error, 2)
	for i := 0; i < cap(results); i++ {
		go func() {
			<-start
			_, err := items.Create(ctx, Item{SKU: "pen", Title: "Blue Pen"})
			results <- err
		}()
	}
	close(start)

	var created, duplicate int
	for i := 0; i < cap(results); i++ {
		select {
		case err := <-results:
			switch {
			case err == nil:
				created++
			case errors.Is(err, ErrDuplicate):
				duplicate++
			default:
				t.Fatalf("unexpected error: %v", err)
			}
		case <-ctx.Done():
			t.Fatal("competing writes did not finish")
		}
	}
	if created != 1 || duplicate != 1 {
		t.Fatalf("created=%d duplicate=%d, want one each", created, duplicate)
	}
	if got, err := items.Get(ctx, "pen"); err != nil || got.SKU != "pen" {
		t.Fatalf("stored item = %+v, error = %v", got, err)
	}
}

func TestCreateCanceledBeforeMutation(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	items := New()
	_, err := items.Create(ctx, Item{SKU: "pen", Title: "Blue Pen"})
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("error = %v, want context.Canceled", err)
	}
	if _, err := items.Get(context.Background(), "pen"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("canceled operation left an item or unexpected error: %v", err)
	}
}
