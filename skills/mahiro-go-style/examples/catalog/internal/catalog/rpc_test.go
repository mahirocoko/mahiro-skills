package catalog

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
)

func TestMountedRPCGetContract(t *testing.T) {
	items := New()
	item := Item{SKU: "pen", Title: "Blue Pen"}
	if _, err := items.Create(context.Background(), item); err != nil {
		t.Fatal(err)
	}

	for _, tc := range []struct {
		name, method, media, body string
		granted                   bool
		status                    int
		calls                     int
		wantJSON                  string
	}{
		{"found", "POST", "application/json", `{"sku":"pen"}`, true, 200, 1, `{"ok":true,"result":{"sku":"pen","title":"Blue Pen"}}`},
		{"missing", "POST", "application/json", `{"sku":"unknown"}`, true, 200, 1, `{"ok":false,"error":{"code":"ITEM_NOT_FOUND"}}`},
		{"unexpected lookup error", "POST", "application/json", `{"sku":"unavailable"}`, true, 500, 1, `{"ok":false,"error":{"code":"INTERNAL_ERROR"}}`},
		{"missing SKU", "POST", "application/json", `{}`, true, 400, 0, `{"ok":false,"error":{"code":"INVALID_ITEM"}}`},
		{"null body", "POST", "application/json", "null", true, 400, 0, `{"ok":false,"error":{"code":"INVALID_JSON"}}`},
		{"trailing value", "POST", "application/json", `{"sku":"pen"} {}`, true, 400, 0, `{"ok":false,"error":{"code":"INVALID_JSON"}}`},
		{"oversize body", "POST", "application/json", `{"sku":"pen"}` + strings.Repeat(" ", maxItemBody), true, 413, 0, `{"ok":false,"error":{"code":"BODY_TOO_LARGE"}}`},
		{"wrong media type", "POST", "text/plain", `{"sku":"pen"}`, true, 415, 0, `{"ok":false,"error":{"code":"UNSUPPORTED_MEDIA_TYPE"}}`},
		{"permission denied before decoding", "POST", "text/plain", "not JSON", false, 403, 0, ""},
		{"wrong method", "GET", "", "", true, 405, 0, ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			mux := http.NewServeMux()
			logger := slog.New(slog.NewTextHandler(io.Discard, nil))
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			calls := 0

			requireRead := func(next http.Handler) http.Handler {
				return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					if !tc.granted {
						http.Error(w, "Forbidden", http.StatusForbidden)
						return
					}
					next.ServeHTTP(w, r)
				})
			}
			lookup := func(gotCtx context.Context, sku string) (Item, error) {
				calls++
				if gotCtx != ctx {
					t.Fatal("lookup did not receive request context")
				}
				if sku == "unavailable" {
					return Item{}, errors.New("private dependency failure")
				}
				found, err := items.Get(gotCtx, sku)
				if err != nil {
					return Item{}, fmt.Errorf("lookup item: %w", err)
				}
				return found, nil
			}
			MountRPC(mux, requireRead, lookup, logger)

			req := httptest.NewRequest(tc.method, "/catalog.get", strings.NewReader(tc.body)).WithContext(ctx)
			if tc.media != "" {
				req.Header.Set("Content-Type", tc.media)
			}
			res := httptest.NewRecorder()
			mux.ServeHTTP(res, req)

			wantStatus(t, res, tc.status)
			if calls != tc.calls {
				t.Fatalf("lookup calls = %d, want %d", calls, tc.calls)
			}
			if tc.wantJSON != "" {
				if got := res.Header().Get("Content-Type"); got != "application/json" {
					t.Fatalf("Content-Type = %q, want application/json", got)
				}
				var got, want map[string]any
				if err := json.Unmarshal([]byte(tc.wantJSON), &want); err != nil {
					t.Fatalf("invalid expected JSON: %v", err)
				}
				if err := json.Unmarshal(res.Body.Bytes(), &got); err != nil || !reflect.DeepEqual(got, want) {
					t.Fatalf("RPC body = %s; want %s; decode error = %v", res.Body.String(), tc.wantJSON, err)
				}
			} else if got := res.Header().Get("Content-Type"); !strings.HasPrefix(got, "text/plain") {
				t.Fatalf("outer failure Content-Type = %q, want text/plain", got)
			}
		})
	}
}
