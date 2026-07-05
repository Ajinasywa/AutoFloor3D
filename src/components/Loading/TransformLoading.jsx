export default function TransformLoading({ stage, progress }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-surface-900/95 backdrop-blur-md">
      <div className="flex max-w-md flex-col items-center px-8 text-center">
        <div className="relative mb-10 h-32 w-32">
          <div className="absolute inset-0 rounded-2xl border border-accent/20 bg-surface-800/80" />
          <div className="absolute inset-2 overflow-hidden rounded-xl border border-white/5">
            <div
              className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-accent to-transparent shadow-[0_0_20px_#38bdf8]"
              style={{ animation: 'scan-line 2s ease-in-out infinite' }}
            />
            <svg viewBox="0 0 100 100" className="h-full w-full p-4 opacity-60">
              <rect x="15" y="15" width="70" height="70" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
              <line x1="15" y1="50" x2="85" y2="50" stroke="#38bdf8" strokeWidth="1" opacity="0.5" />
              <line x1="50" y1="15" x2="50" y2="85" stroke="#38bdf8" strokeWidth="1" opacity="0.5" />
            </svg>
          </div>

          <div className="absolute -right-4 -top-4 h-16 w-16 animate-morph-cube">
            <div className="relative h-full w-full" style={{ transformStyle: 'preserve-3d' }}>
              {[
                'rotateY(0deg) translateZ(20px)',
                'rotateY(90deg) translateZ(20px)',
                'rotateY(180deg) translateZ(20px)',
                'rotateY(-90deg) translateZ(20px)',
                'rotateX(90deg) translateZ(20px)',
                'rotateX(-90deg) translateZ(20px)',
              ].map((transform, i) => (
                <div
                  key={i}
                  className="absolute inset-2 border border-accent/40 bg-accent/10"
                  style={{ transform }}
                />
              ))}
            </div>
          </div>
        </div>

        <h3 className="mb-2 text-xl font-semibold text-white">
          Transformasi 2D → 3D
        </h3>
        <p className="mb-6 text-sm text-slate-400">
          {stage?.label ?? 'Memproses denah arsitektur...'}
        </p>

        <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-600">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent-dim to-accent transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="font-mono text-xs text-accent">{progress}%</span>

        <div className="mt-8 flex gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-2 w-2 rounded-full bg-accent animate-pulse-glow"
              style={{ animationDelay: `${i * 0.3}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
