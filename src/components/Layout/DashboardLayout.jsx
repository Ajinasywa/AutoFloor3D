import { APP_NAME } from '../../utils/constants.js'

export default function DashboardLayout({ leftPanel, rightPanel, modelReady }) {
  return (
    <div className="app-shell flex h-full flex-col bg-surface-900">
      <header className="flex shrink-0 items-center justify-between border-b border-surface-600 bg-surface-800/80 px-6 py-4 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-accent/30 to-accent-dim/20 ring-1 ring-accent/30">
            <svg className="h-5 w-5 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">{APP_NAME}</h1>
            <p className="text-xs text-slate-500">
              Properti & Arsitektur · 2D Floor Plan → Interactive 3D
            </p>
          </div>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success">
            {modelReady ? 'Model 3D Siap' : 'AI Vision Ready'}
          </span>
          <span className="rounded-full bg-surface-600 px-3 py-1 text-xs text-slate-400">
            Three.js · Web Worker
          </span>
        </div>
      </header>

      <main className="app-main flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="app-aside w-full shrink-0 bg-surface-800/40 lg:w-[420px]">
          <div className="p-6">{leftPanel}</div>
        </aside>

        <section className="app-viewport-panel relative flex min-h-[55vh] flex-1 flex-col lg:min-h-0">
          <div className="mb-2 flex items-center justify-between px-1 lg:px-0">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Model 3D Interaktif
            </h2>
            {modelReady && (
              <span className="text-xs text-success">↻ Drag untuk orbit · Scroll zoom</span>
            )}
          </div>
          <div className="viewport-3d-wrap min-h-[420px] flex-1">{rightPanel}</div>
        </section>
      </main>
    </div>
  )
}
