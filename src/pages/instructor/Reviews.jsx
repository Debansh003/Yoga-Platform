import { useState } from 'react'
import { Award, MessageSquareQuote, Star } from 'lucide-react'
import {
  DataState,
  FilterTabs,
  Metric,
  Page,
  Panel,
} from './components/InstructorUI'
import { formatDateTime, useApiData } from './components/instructorUtils'

export default function InstructorReviews() {
  const { data, loading, error, reload } = useApiData('/api/instructor/reviews', {})
  const rows = Array.isArray(data) ? data : data?.reviews || []
  const avg = data?.averageRating ?? 0
  const [ratingFilter, setRatingFilter] = useState('ALL')

  const fiveStarCount = rows.filter((r) => r.rating === 5).length
  const filteredRows = rows.filter((r) => {
    if (ratingFilter === 'ALL') return true
    if (ratingFilter === '5') return r.rating === 5
    if (ratingFilter === '4') return r.rating === 4
    return (r.rating || 0) <= 3
  })

  return (
    <Page
      eyebrow="STUDENT FEEDBACK"
      title="Student Reviews"
      description="Explore class ratings and written reflections shared by your students."
      icon={Star}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric
          label="Average rating"
          value={loading ? '…' : avg ? `${avg} / 5` : '—'}
          detail="Across public student reviews"
          icon={Star}
          tone="amber"
        />
        <Metric
          label="Total reviews"
          value={loading ? '…' : data?.reviewCount ?? rows.length}
          icon={MessageSquareQuote}
          tone="sage"
        />
        <Metric
          label="5-star ratings"
          value={loading ? '…' : fiveStarCount}
          icon={Award}
          tone="teal"
        />
      </div>

      <Panel
        title="Feedback feed"
        description="Filter feedback by star rating."
        icon={MessageSquareQuote}
        actions={
          <FilterTabs
            value={ratingFilter}
            onChange={setRatingFilter}
            options={[
              { value: 'ALL', label: 'All', count: rows.length },
              { value: '5', label: '5 Stars', count: fiveStarCount },
              { value: '4', label: '4 Stars', count: rows.filter((r) => r.rating === 4).length },
              { value: '3_LOW', label: '3★ or lower', count: rows.filter((r) => (r.rating || 0) <= 3).length },
            ]}
          />
        }
      >
        <DataState
          loading={loading}
          error={error}
          empty={!filteredRows.length}
          emptyTitle="No reviews in this filter"
          emptyDescription="Verified student reviews will appear here after completed classes."
          onRetry={reload}
        />

        {!loading && !error && filteredRows.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredRows.map((review, index) => (
              <article
                key={review.id ?? index}
                className="rounded-2xl border border-border-hairline bg-canvas/45 p-5 flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-tint text-amber font-bold text-xs flex items-center justify-center overflow-hidden shrink-0">
                        {review.studentImage ? (
                          <img src={review.studentImage} alt="" className="w-full h-full object-cover" />
                        ) : (
                          review.studentName?.[0]?.toUpperCase() || 'S'
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-text">
                          {review.studentName || 'Student'}
                        </p>
                        {review.className && (
                          <p className="text-xs text-primary font-medium">{review.className}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 text-amber shrink-0">
                      {Array.from({ length: 5 }).map((_, starIdx) => (
                        <Star
                          key={starIdx}
                          size={14}
                          className={
                            starIdx < (review.rating || 0)
                              ? 'fill-current'
                              : 'text-border-subtle'
                          }
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-muted">
                    {review.comment || review.review || 'No written comment.'}
                  </p>
                </div>

                <p className="text-[11px] text-text-subtle pt-2 border-t border-border-hairline">
                  {formatDateTime(review.createdAt || review.date)}
                </p>
              </article>
            ))}
          </div>
        )}
      </Panel>
    </Page>
  )
}
