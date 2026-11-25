interface LMLogoProps {
  size?: number
  color?: string
  className?: string
}

export default function LMLogo({ size = 40, color = '#B20000', className = '' }: LMLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 112 86"
      fill={color}
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* L — left vertical + bottom horizontal */}
      <path d="M8 8 H26 V62 H52 V78 H8 Z" />
      {/* M — 4px gap from L's right edge; V notch cuts in from top */}
      <path d="M30 8 H47 L63 36 L79 8 H104 V78 H84 V50 L63 50 L42 50 V78 H30 Z" />
    </svg>
  )
}
