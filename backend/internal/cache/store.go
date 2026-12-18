package cache

import (
	"fmt"
	"hash/fnv"
	"sync"
	"sync/atomic"

	"golang.org/x/sync/singleflight"
)

type entry struct {
	payload []byte
	etag    string
	tags    []string
}

// Store provides thread-safe in-memory caching of pre-serialized JSON responses
// with tag-based invalidation, strong ETag generation, and singleflight deduplication.
type Store struct {
	mu      sync.RWMutex
	items   map[string]entry
	tagIdx  map[string]map[string]struct{}
	sf      singleflight.Group
	version atomic.Uint64
	bypass  bool
}

// NewStore creates an initialized in-memory cache store.
func NewStore() *Store {
	s := &Store{
		items:  make(map[string]entry),
		tagIdx: make(map[string]map[string]struct{}),
	}
	s.version.Store(1)
	return s
}

// NewBypassStore creates a pass-through store for serverless/multi-instance deployments
// so reads always hit the shared database without stale per-instance caching.
func NewBypassStore() *Store {
	s := &Store{
		items:  make(map[string]entry),
		tagIdx: make(map[string]map[string]struct{}),
		bypass: true,
	}
	s.version.Store(1)
	return s
}

// GetOrLoad returns a cached payload and ETag, or computes it once via singleflight.
func (s *Store) GetOrLoad(key string, tags []string, loader func() ([]byte, error)) ([]byte, string, error) {
	if s.bypass {
		type result struct {
			payload []byte
			etag    string
		}
		v, err, _ := s.sf.Do(key, func() (any, error) {
			payload, err := loader()
			if err != nil {
				return nil, err
			}
			return result{
				payload: payload,
				etag:    makeETag(0, payload),
			}, nil
		})
		if err != nil {
			return nil, "", err
		}
		res := v.(result)
		return res.payload, res.etag, nil
	}

	s.mu.RLock()
	if item, ok := s.items[key]; ok {
		s.mu.RUnlock()
		return item.payload, item.etag, nil
	}
	s.mu.RUnlock()

	type result struct {
		payload []byte
		etag    string
	}

	v, err, _ := s.sf.Do(key, func() (any, error) {
		// Double-check after winning singleflight slot.
		s.mu.RLock()
		if item, ok := s.items[key]; ok {
			s.mu.RUnlock()
			return result{payload: item.payload, etag: item.etag}, nil
		}
		s.mu.RUnlock()

		payload, err := loader()
		if err != nil {
			return nil, err
		}
		etag := makeETag(s.version.Load(), payload)

		copiedTags := make([]string, len(tags))
		copy(copiedTags, tags)

		s.mu.Lock()
		s.items[key] = entry{
			payload: payload,
			etag:    etag,
			tags:    copiedTags,
		}
		for _, tag := range copiedTags {
			set, ok := s.tagIdx[tag]
			if !ok {
				set = make(map[string]struct{})
				s.tagIdx[tag] = set
			}
			set[key] = struct{}{}
		}
		s.mu.Unlock()

		return result{payload: payload, etag: etag}, nil
	})
	if err != nil {
		return nil, "", err
	}

	res := v.(result)
	return res.payload, res.etag, nil
}

// Invalidate removes all cached entries associated with any of the given tags
// and bumps the cache version to guarantee fresh ETags.
func (s *Store) Invalidate(tags ...string) {
	if len(tags) == 0 {
		return
	}
	s.version.Add(1)

	s.mu.Lock()
	defer s.mu.Unlock()

	for _, tag := range tags {
		keys, ok := s.tagIdx[tag]
		if !ok {
			continue
		}
		for key := range keys {
			if item, exists := s.items[key]; exists {
				for _, t := range item.tags {
					if t != tag {
						if otherSet, ok := s.tagIdx[t]; ok {
							delete(otherSet, key)
						}
					}
				}
				delete(s.items, key)
			}
		}
		delete(s.tagIdx, tag)
	}
}

// FlushAll removes every cached entry and bumps the cache version.
func (s *Store) FlushAll() {
	s.version.Add(1)

	s.mu.Lock()
	s.items = make(map[string]entry)
	s.tagIdx = make(map[string]map[string]struct{})
	s.mu.Unlock()
}

func makeETag(ver uint64, payload []byte) string {
	h := fnv.New64a()
	_, _ = h.Write(payload)
	return fmt.Sprintf(`W/"v%d-%x"`, ver, h.Sum64())
}
