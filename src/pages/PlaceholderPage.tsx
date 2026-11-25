interface Props { title: string; icon?: string }

export default function PlaceholderPage({ title, icon = '🚧' }: Props) {
  return (
    <div className="flex flex-col items-center justify-center min-h-96 gap-4">
      <span className="text-5xl">{icon}</span>
      <h2 className="text-xl font-bold text-white">{title}</h2>
      <p className="text-sm" style={{ color: 'var(--text-dim)' }}>Coming soon</p>
    </div>
  )
}
