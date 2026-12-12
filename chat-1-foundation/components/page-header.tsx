export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-8 space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-800 md:text-3xl">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500 md:text-base">{subtitle}</p>}
    </header>
  )
}
