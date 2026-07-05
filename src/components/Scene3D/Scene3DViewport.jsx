import { useEffect, useRef, useCallback, useState } from 'react'
import { SceneManager } from '../../lib/three/sceneManager.js'

export default function Scene3DViewport({
  floorPlanData,
  wallHeight,
  wallThickness,
  cameraMode,
  onCameraModeChange,
}) {
  const containerRef = useRef(null)
  const managerRef = useRef(null)
  const [showHint, setShowHint] = useState(false)
  const hintTimerRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current) return

    const manager = new SceneManager(containerRef.current)
    managerRef.current = manager

    manager.onSpawnConfirmed(() => {
      onCameraModeChange?.('fps')
    })

    return () => {
      manager.dispose()
      managerRef.current = null
    }
  }, [onCameraModeChange])

  useEffect(() => {
    const manager = managerRef.current
    if (!manager || !floorPlanData) return

    const frameId = requestAnimationFrame(() => {
      manager.setFloorPlanData(floorPlanData, { wallHeight, wallThickness })
    })
    return () => cancelAnimationFrame(frameId)
  }, [floorPlanData, wallHeight, wallThickness])

  useEffect(() => {
    const manager = managerRef.current
    if (!manager) return
    manager.setCameraMode(cameraMode)

    // Tampilkan notif hint 2 detik saat masuk placing mode
    if (cameraMode === 'placing') {
      setShowHint(true)
      clearTimeout(hintTimerRef.current)
      hintTimerRef.current = setTimeout(() => setShowHint(false), 2000)
    } else {
      setShowHint(false)
      clearTimeout(hintTimerRef.current)
    }
  }, [cameraMode])

  // Bersihkan timer saat unmount
  useEffect(() => () => clearTimeout(hintTimerRef.current), [])

  const handleWalkthroughClick = useCallback(() => {
    if (cameraMode === 'placing') {
      onCameraModeChange?.('orbit')
    } else {
      onCameraModeChange?.('placing')
    }
  }, [cameraMode, onCameraModeChange])

  return (
    <div className="viewport-3d-wrap relative h-full w-full overflow-hidden rounded-xl border border-surface-600 bg-surface-900">
      <div ref={containerRef} className="viewport-3d-canvas h-full w-full" />

      {!floorPlanData && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-surface-900/80">
          <div className="mb-6 h-24 w-24 animate-float opacity-30">
            <svg viewBox="0 0 120 120" className="h-full w-full">
              <path
                d="M60 10 L110 40 L110 90 L60 110 L10 90 L10 40 Z"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1"
              />
              <path
                d="M60 10 L60 110 M10 40 L110 90 M110 40 L10 90"
                stroke="#38bdf8"
                strokeWidth="0.5"
                opacity="0.4"
              />
            </svg>
          </div>
          <p className="text-sm text-slate-500">Unggah denah 2D untuk melihat model 3D</p>
        </div>
      )}

      {/* Notif placing mode — tampil 2 detik lalu memudar */}
      {cameraMode === 'placing' && (
        <div className="pointer-events-none absolute inset-0 flex items-start justify-center pt-10">
          <div
            className={[
              'placing-overlay rounded-2xl border border-accent/30 bg-surface-900/85 px-6 py-4 text-center backdrop-blur-md',
              showHint ? 'placing-hint-show' : 'placing-hint-hide',
            ].join(' ')}
          >
            <div className="mb-2 flex items-center justify-center gap-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2">
                <circle cx="12" cy="12" r="3" />
                <line x1="12" y1="2" x2="12" y2="8" />
                <line x1="12" y1="16" x2="12" y2="22" />
                <line x1="2" y1="12" x2="8" y2="12" />
                <line x1="16" y1="12" x2="22" y2="12" />
              </svg>
              <span className="text-sm font-semibold text-accent">Pilih Posisi Awal</span>
            </div>
            <p className="text-xs text-slate-400">
              Klik pada lantai untuk menempatkan posisi awal walkthrough
            </p>
          </div>
        </div>
      )}

      <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onCameraModeChange?.('orbit')}
            className={[
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              cameraMode === 'orbit'
                ? 'bg-accent text-surface-900'
                : 'bg-surface-700/90 text-slate-300 hover:bg-surface-600',
            ].join(' ')}
          >
            Orbit
          </button>
          <button
            type="button"
            onClick={handleWalkthroughClick}
            className={[
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              cameraMode === 'placing' || cameraMode === 'fps'
                ? 'bg-accent text-surface-900'
                : 'bg-surface-700/90 text-slate-300 hover:bg-surface-600',
            ].join(' ')}
          >
            {cameraMode === 'placing' ? '✕ Batal' : 'Walkthrough'}
          </button>
        </div>

        <div className="rounded-lg bg-surface-800/90 px-3 py-1.5 text-[10px] text-slate-400 backdrop-blur-sm">
          {cameraMode === 'fps' ? (
            <span>WASD bergerak · Mouse lihat sekitar · ESC keluar</span>
          ) : cameraMode === 'placing' ? (
            <span>Klik lantai untuk posisi awal · Klik kanan putar · Scroll zoom</span>
          ) : (
            <span>Drag putar · Scroll zoom · Klik kanan geser</span>
          )}
        </div>
      </div>
    </div>
  )
}
