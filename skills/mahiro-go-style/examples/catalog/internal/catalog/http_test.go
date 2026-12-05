package catalog

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func newRoutes() (*http.ServeMux, *Catalog) {
	items := New()
	mux := http.NewServeMux()
	Mount(mux, items, slog.New(slog.NewTextHandler(io.Discard, nil)))
	return mux, items
}

func request(handler http.Handler, method, path, contentType, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	res := httptest.NewRecorder()
	handler.ServeHTTP(res, req)
	return res
}

func wantStatus(t *testing.T, res *httptest.ResponseRecorder, status int) {
	t.Helper()
	if res.Code != status {
		t.Fatalf("status = %d, want %d; body = %s", res.Code, status, res.Body.String())
	}
}

func wantProblem(t *testing.T, res *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	wantStatus(t, res, status)
	var got problem
	if err := json.Unmarshal(res.Body.Bytes(), &got); err != nil || got.Code != code {
		t.Fatalf("problem = %+v, want code %q; error = %v", got, code, err)
	}
}

func TestMountedCreateThenRead(t *testing.T) {
	handler, _ := newRoutes()
	created := request(handler, "POST", "/items", "application/json; charset=utf-8",
		`{"sku":"pen","title":" Blue Pen "}`)
	wantStatus(t, created, http.StatusCreated)
	if got := created.Header().Get("Location"); got != "/items/pen" {
		t.Fatalf("Location = %q, want /items/pen", got)
	}
	if got := created.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("Content-Type = %q, want application/json", got)
	}

	duplicate := request(handler, "POST", "/items", "application/json", `{"sku":"pen","title":"Replacement"}`)
	wantProblem(t, duplicate, http.StatusConflict, "ITEM_EXISTS")

	read := request(handler, "GET", "/items/pen", "", "")
	wantStatus(t, read, http.StatusOK)
	var got Item
	want := Item{SKU: "pen", Title: "Blue Pen"}
	if err := json.Unmarshal(read.Body.Bytes(), &got); err != nil || got != want {
		t.Fatalf("item = %+v, want %+v; error = %v", got, want, err)
	}

	wantProblem(t, request(handler, "GET", "/items/unknown", "", ""), http.StatusNotFound, "ITEM_NOT_FOUND")
	wantStatus(t, request(handler, "PUT", "/items/pen", "", ""), http.StatusMethodNotAllowed)
}

func TestMountedCreateRejectsInvalidWithoutWrite(t *testing.T) {
	valid := `{"sku":"pen","title":"Blue Pen"}`
	for _, tc := range []struct {
		name, media, body string
		status            int
		code              string
	}{
		{"invalid media type", "text/plain", valid, 415, "UNSUPPORTED_MEDIA_TYPE"},
		{"trailing value", "application/json", valid + `{}`, 400, "INVALID_JSON"},
		{"null body", "application/json", "null", 400, "INVALID_JSON"},
		{"unknown field", "application/json", `{"sku":"pen","title":"Blue Pen","state":"live"}`, 400, "INVALID_JSON"},
		{"body limit", "application/json", valid + strings.Repeat(" ", 4096), 413, "BODY_TOO_LARGE"},
		{"invalid title", "application/json", `{"sku":"pen","title":""}`, 400, "INVALID_ITEM"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			handler, items := newRoutes()
			wantProblem(t, request(handler, "POST", "/items", tc.media, tc.body), tc.status, tc.code)
			if _, err := items.Get(context.Background(), "pen"); !errors.Is(err, ErrNotFound) {
				t.Fatalf("expected no stored item, got error %v", err)
			}
		})
	}
}
