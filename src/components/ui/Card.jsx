
function Card({
  children,
  className = '',
  padding = 'p-6',
  ...props
}) {
  return (
    <div
      className={`
        rounded-[22px]
        border border-border-subtle
        bg-surface
        shadow-sm
        ${padding}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  )
}

export default Card
