package catalog

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net/http"
)

type getItemRequest struct {
	SKU string `json:"sku"`
}

type getItemEnvelope struct {
	OK     bool     `json:"ok"`
	Result *Item    `json:"result,omitempty"`
	Error  *problem `json:"error,omitempty"`
}

// MountRPC registers a read-only RPC alternative to the REST lookup.
// The caller supplies the existing read-permission middleware and a feature
// lookup. This example does not establish identity or implement tenant scope.
func MountRPC(
	mux *http.ServeMux,
	requireRead func(http.Handler) http.Handler,
	lookup func(context.Context, string) (Item, error),
	logger *slog.Logger,
) {
	mux.Handle("POST /catalog.get", requireRead(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fail := func(status int, code string) {
			writeJSON(w, logger, status, getItemEnvelope{Error: &problem{Code: code}})
		}

		mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if err != nil || mediaType != "application/json" {
			fail(http.StatusUnsupportedMediaType, "UNSUPPORTED_MEDIA_TYPE")
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, maxItemBody)
		decoder := json.NewDecoder(r.Body)
		decoder.DisallowUnknownFields()
		decodeFailure := func(err error) {
			var limitErr *http.MaxBytesError
			if errors.As(err, &limitErr) {
				fail(http.StatusRequestEntityTooLarge, "BODY_TOO_LARGE")
				return
			}
			fail(http.StatusBadRequest, "INVALID_JSON")
		}
		var input *getItemRequest
		if err := decoder.Decode(&input); err != nil || input == nil {
			decodeFailure(err)
			return
		}
		var trailing json.RawMessage
		if err := decoder.Decode(&trailing); err != io.EOF {
			decodeFailure(err)
			return
		}
		if !validSKU(input.SKU) {
			fail(http.StatusBadRequest, "INVALID_ITEM")
			return
		}

		item, err := lookup(r.Context(), input.SKU)
		switch {
		case errors.Is(err, ErrNotFound):
			// This example's RPC contract reports a domain miss in the envelope.
			fail(http.StatusOK, "ITEM_NOT_FOUND")
		case err != nil:
			logger.WarnContext(r.Context(), "catalog lookup failed",
				"operation", "catalog.get", "request_canceled", r.Context().Err() != nil)
			fail(http.StatusInternalServerError, "INTERNAL_ERROR")
		default:
			writeJSON(w, logger, http.StatusOK, getItemEnvelope{OK: true, Result: &item})
		}
	})))
}
