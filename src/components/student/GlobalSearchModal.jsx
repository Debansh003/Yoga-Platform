
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  X,
  Calendar,
  User,
  Sparkles,
} from 'lucide-react'

export default function GlobalSearchModal({ isOpen, onClose }) {
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)

  const inputRef = useRef(null)

  // Focus input when opened and reset when closed
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus()
      }, 50)

      return () => clearTimeout(timer)
    } else {
      setQuery('')
      setResults([])
      setSelectedIndex(0)
    }
  }, [isOpen])

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      setIsLoading(false)
      return
    }

    let cancelled = false

    const timer = setTimeout(async () => {
      try {
        setIsLoading(true)

        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query.trim())}`
        )

        if (response.ok) {
          const data = await response.json()

          if (!cancelled) {
            setResults(data.results || [])
            setSelectedIndex(0)
          }
        }
      } catch {
        // Search errors should not interrupt the dashboard.
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }, 300)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  // Navigate to a selected result
  function openResult(item) {
    if (!item?.href) return

    navigate(item.href)
    onClose()
  }

  // Keyboard navigation
  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      onClose()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()

      setSelectedIndex((previous) =>
        previous < results.length - 1 ? previous + 1 : 0
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()

      setSelectedIndex((previous) =>
        previous > 0 ? previous - 1 : results.length - 1
      )
    } else if (event.key === 'Enter' && results[selectedIndex]) {
      event.preventDefault()
      openResult(results[selectedIndex])
    }
  }

  if (!isOpen) return null

  const suggestions = [
    'Vinyasa Flow',
    'Morning Hatha',
    'Priya Sharma',
    'Sun Salutation',
    'Yin for Sleep',
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[var(--bg-surface)] rounded-2xl shadow-2xl border border-[var(--border-subtle)] overflow-hidden font-figtree select-none"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input */}
        <div className="flex items-center px-4 py-3.5 border-b border-[var(--border-hairline)] gap-3">
          <Search className="w-5 h-5 text-[var(--text-subtle)] shrink-0" />

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search classes, instructors, poses... (e.g. Vinyasa, Priya, Surya Namaskar)"
            className="w-full bg-transparent text-sm sm:text-base text-[var(--text-primary)] placeholder-[var(--text-subtle)] focus:outline-none"
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono text-[var(--text-muted)] bg-[var(--bg-elevated)] rounded-md border border-[var(--border-subtle)]">
            ESC
          </kbd>
        </div>

        {/* Search Results */}
        <div className="max-h-96 overflow-y-auto p-2">

          {isLoading && (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              Searching yoga catalog...
            </div>
          )}

          {!isLoading && query && results.length === 0 && (
            <div className="py-8 text-center space-y-1">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No results found
              </p>

              <p className="text-xs text-[var(--text-muted)]">
                Try searching for styles like "Hatha" or "Meditation"
              </p>
            </div>
          )}

          {!isLoading && results.length > 0 && (
            <ul className="space-y-1">
              {results.map((item, index) => {
                const isSelected = index === selectedIndex

                return (
                  <li key={`${item.type}-${item.id}`}>
                    <button
                      type="button"
                      onClick={() => openResult(item)}
                      className={`w-full text-left flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--sage-tint)] text-[var(--primary-sage)] font-semibold shadow-2xs'
                          : 'hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-[var(--sage-tint)] flex items-center justify-center shrink-0 text-[var(--sage-tint-icon)]">
                        {item.type === 'class' && (
                          <Calendar className="w-4 h-4" />
                        )}

                        {item.type === 'instructor' && (
                          <User className="w-4 h-4" />
                        )}

                        {item.type === 'pose' && (
                          <Sparkles className="w-4 h-4" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate font-outfit">
                          {item.title}
                        </p>

                        <p className="text-xs text-[var(--text-muted)] truncate">
                          {item.subtitle}
                        </p>
                      </div>

                      <span className="text-[10px] uppercase font-semibold tracking-wider text-[var(--text-subtle)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-2 py-0.5 rounded-md">
                        {item.type}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {/* Popular Searches */}
          {!query && (
            <div className="p-4 text-xs text-[var(--text-muted)] space-y-2">
              <p className="font-semibold text-[var(--text-primary)] font-outfit">
                Popular Searches
              </p>

              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setQuery(suggestion)}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--primary-sage)] hover:text-[var(--primary-sage)] text-[var(--text-muted)] transition-colors cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
