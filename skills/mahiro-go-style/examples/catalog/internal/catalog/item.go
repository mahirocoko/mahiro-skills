package catalog

import (
	"context"
	"errors"
	"strings"
	"sync"
	"unicode/utf8"
)

var (
	ErrInvalid   = errors.New("invalid catalog item")
	ErrNotFound  = errors.New("catalog item not found")
	ErrDuplicate = errors.New("catalog item already exists")
)

type Item struct {
	SKU   string `json:"sku"`
	Title string `json:"title"`
}

// Catalog is the local guide's process-owned store and feature.
// Use New to construct it. Items do not survive process exit.
type Catalog struct {
	mu    sync.Mutex
	items map[string]Item
}

func New() *Catalog {
	return &Catalog{items: make(map[string]Item)}
}

func (c *Catalog) Create(ctx context.Context, item Item) (Item, error) {
	if err := ctx.Err(); err != nil {
		return Item{}, err
	}
	item.Title = strings.TrimSpace(item.Title)
	if !validSKU(item.SKU) || item.Title == "" || utf8.RuneCountInString(item.Title) > 80 {
		return Item{}, ErrInvalid
	}

	c.mu.Lock()
	defer c.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return Item{}, err
	}
	if _, exists := c.items[item.SKU]; exists {
		return Item{}, ErrDuplicate
	}
	c.items[item.SKU] = item
	return item, nil
}

func (c *Catalog) Get(ctx context.Context, sku string) (Item, error) {
	if err := ctx.Err(); err != nil {
		return Item{}, err
	}
	if !validSKU(sku) {
		return Item{}, ErrInvalid
	}

	c.mu.Lock()
	defer c.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return Item{}, err
	}
	item, ok := c.items[sku]
	if !ok {
		return Item{}, ErrNotFound
	}
	return item, nil
}

func validSKU(sku string) bool {
	if len(sku) == 0 || len(sku) > 32 {
		return false
	}
	for _, ch := range sku {
		if !(ch >= 'a' && ch <= 'z' || ch >= '0' && ch <= '9' || ch == '-') {
			return false
		}
	}
	return true
}
