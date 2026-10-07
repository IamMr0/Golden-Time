export function PageHeader({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold uppercase leading-none tracking-tight sm:text-5xl">{title}</h1>
        {intro && <p className="mt-3 text-lg text-muted">{intro}</p>}
      </div>
      {children}
    </div>
  );
}
