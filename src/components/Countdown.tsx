import { useEffect, useState } from 'react'
export default function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  const diff = Math.max(0, new Date(target).getTime() - now)
  const parts = [
    [Math.floor(diff / 864e5), 'dias'], [Math.floor(diff / 36e5) % 24, 'horas'],
    [Math.floor(diff / 6e4) % 60, 'minutos'], [Math.floor(diff / 1e3) % 60, 'segundos'],
  ] as const
  return <div className="mt-6 flex flex-wrap gap-2 sm:gap-3" aria-label="Contagem regressiva para o evento">
    {parts.map(([v, l]) => <div key={l} className="min-w-[4.5rem] rounded-2xl bg-white px-3 py-2.5 text-center shadow-xl sm:min-w-[5.5rem] sm:px-4 sm:py-3">
      <div className="text-3xl font-black tabular-nums leading-none text-navy-950 sm:text-4xl">{String(v).padStart(2, '0')}</div>
      <div className="mt-1 text-[11px] font-bold uppercase tracking-widest text-brand-red">{l}</div></div>)}
  </div>
}
