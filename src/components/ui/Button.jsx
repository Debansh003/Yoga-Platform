
function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  className = '',
  onClick,
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed'

  const variants = {
    primary:
      'bg-primary-sage text-on-primary hover:bg-primary-hover focus-visible:outline-primary-sage',

    secondary:
      'bg-sage-tint text-primary-sage hover:opacity-80 focus-visible:outline-primary-sage',

    outline:
      'border border-border-subtle bg-transparent text-text-main hover:bg-sage-tint',

    danger:
      'bg-negative-rose text-white hover:opacity-90',

    ghost:
      'bg-transparent text-text-main hover:bg-sage-tint',
  }

  const sizes = {
    sm: 'px-3 py-2 text-sm',
    md: 'px-5 py-3 text-sm',
    lg: 'px-7 py-3.5 text-base',
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? 'Please wait...' : children}
    </button>
  )
}

export default Button
