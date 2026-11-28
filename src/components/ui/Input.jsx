
function Input({
  label,
  error,
  id,
  className = '',
  ...props
}) {
  const inputId = id || props.name

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-2 block text-sm font-semibold text-text-main"
        >
          {label}
        </label>
      )}

      <input
        id={inputId}
        className={`
          w-full rounded-xl border bg-surface px-4 py-3
          text-text-main placeholder:text-text-subtle
          outline-none transition-colors
          focus:border-primary-sage focus:ring-2 focus:ring-sage-tint
          ${error ? 'border-negative-rose' : 'border-border-subtle'}
          ${className}
        `}
        {...props}
      />

      {error && (
        <p className="mt-1 text-sm text-negative-rose">
          {error}
        </p>
      )}
    </div>
  )
}

export default Input
