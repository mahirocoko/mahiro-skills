package catalog

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net/http"
)

const maxItemBody = 4096

type createRequest struct {
	SKU   string `json:"sku"`
	Title string `json:"title"`
}

type problem struct {
	Code string `json:"code"`
}

// Mount registers the guide's local demo routes on Go 1.22+ ServeMux.
func Mount(mux *http.ServeMux, items *Catalog, logger *slog.Logger) {
	mux.HandleFunc("POST /items", func(w http.ResponseWriter, r *http.Request) {
		mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if err != nil || mediaType != "application/json" {
			writeJSON(w, logger, http.StatusUnsupportedMediaType, problem{Code: "UNSUPPORTED_MEDIA_TYPE"})
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, maxItemBody)
		decoder := json.NewDecoder(r.Body)
		decoder.DisallowUnknownFields()
		var input *createRequest
		if err := decoder.Decode(&input); err != nil {
			writeDecodeError(w, logger, err)
			return
		}
		if input == nil {
			writeDecodeError(w, logger, nil)
			return
		}
		var trailing json.RawMessage
		if err := decoder.Decode(&trailing); err != io.EOF {
			writeDecodeError(w, logger, err)
			return
		}

		item, err := items.Create(r.Context(), Item{SKU: input.SKU, Title: input.Title})
		if err != nil {
			writeItemError(w, r, logger, err)
			return
		}
		w.Header().Set("Location", "/items/"+item.SKU)
		writeJSON(w, logger, http.StatusCreated, item)
	})

	mux.HandleFunc("GET /items/{sku}", func(w http.ResponseWriter, r *http.Request) {
		item, err := items.Get(r.Context(), r.PathValue("sku"))
		if err != nil {
			writeItemError(w, r, logger, err)
			return
		}
		writeJSON(w, logger, http.StatusOK, item)
	})
}

func writeDecodeError(w http.ResponseWriter, logger *slog.Logger, err error) {
	var limitErr *http.MaxBytesError
	if errors.As(err, &limitErr) {
		writeJSON(w, logger, http.StatusRequestEntityTooLarge, problem{Code: "BODY_TOO_LARGE"})
		return
	}
	writeJSON(w, logger, http.StatusBadRequest, problem{Code: "INVALID_JSON"})
}

func writeItemError(w http.ResponseWriter, r *http.Request, logger *slog.Logger, err error) {
	switch {
	case errors.Is(err, ErrInvalid):
		writeJSON(w, logger, http.StatusBadRequest, problem{Code: "INVALID_ITEM"})
	case errors.Is(err, ErrNotFound):
		writeJSON(w, logger, http.StatusNotFound, problem{Code: "ITEM_NOT_FOUND"})
	case errors.Is(err, ErrDuplicate):
		writeJSON(w, logger, http.StatusConflict, problem{Code: "ITEM_EXISTS"})
	default:
		logger.WarnContext(r.Context(), "catalog operation failed",
			"method", r.Method, "request_canceled", r.Context().Err() != nil)
		writeJSON(w, logger, http.StatusInternalServerError, problem{Code: "INTERNAL_ERROR"})
	}
}

func writeJSON(w http.ResponseWriter, logger *slog.Logger, status int, value any) {
	// This demo only encodes Item and problem, which contain strings.
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		// Headers may already be committed. Do not send a second response.
		logger.Warn("catalog response write failed", "status", status)
	}
}
