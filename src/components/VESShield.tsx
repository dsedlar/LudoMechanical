interface VESShieldProps {
  size?: number
  className?: string
}

export default function VESShield({ size = 40, className = '' }: VESShieldProps) {
  const h = Math.round(size * 1.12)
  return (
    <svg
      width={size}
      height={h}
      viewBox="0 0 100 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Red shield */}
      <path
        d="M6 8 Q6 2 12 2 H88 Q94 2 94 8 V64 C94 90 50 112 50 112 C50 112 6 90 6 64 Z"
        fill="#B20000"
      />
      {/* White inner border */}
      <path
        d="M12 11 Q12 7 16 7 H84 Q88 7 88 11 V63 C88 86 50 106 50 106 C50 106 12 86 12 63 Z"
        fill="none"
        stroke="white"
        strokeWidth="3"
      />
      {/* VES lettering */}
      <text
        x="50"
        y="80"
        textAnchor="middle"
        fill="white"
        fontFamily="'Arial Black', 'Franklin Gothic Heavy', Impact, sans-serif"
        fontSize="44"
        fontWeight="900"
        letterSpacing="-1"
      >
        VES
      </text>
    </svg>
  )
}
