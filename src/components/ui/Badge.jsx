
function Badge({
  children,
  variant = 'success',
  className = '',
}) {
  const variants = {
    success: 'bg-sage-tint text-primary-sage',
    warning: 'bg-accent-amber-tint text-accent-amber',
    info: 'bg-info-teal-tint text-info-teal',
    danger: 'bg-negative-rose-tint text-negative-rose',
    neutral: 'bg-elevated text-text-muted',
  }

  return (
    <span
      className={`
        inline-flex items-center rounded-full
        px-3 py-1 text-xs font-semibold
        ${variants[variant]}
        ${className}
      `}
    >
      {children}
    </span>
  )
}

export default Badge
