
function Spinner({ size = 'md' }) {
  const sizes = {
    sm: 'h-4 w-4 border-2',
    md: 'h-7 w-7 border-[3px]',
    lg: 'h-10 w-10 border-4',
  }

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`
        animate-spin rounded-full
        border-primary-sage border-t-transparent
        ${sizes[size]}
      `}
    />
  )
}

export default Spinner
