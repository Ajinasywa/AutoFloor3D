import { useState, useCallback, useEffect } from 'react'
import DashboardLayout from './components/Layout/DashboardLayout.jsx'
import FloorPlanUpload from './components/Upload/FloorPlanUpload.jsx'
import CustomizationPanel from './components/Controls/CustomizationPanel.jsx'
import Scene3DViewport from './components/Scene3D/Scene3DViewport.jsx'
import TransformLoading from './components/Loading/TransformLoading.jsx'
import InitialLoadingScreen from './components/Loading/InitialLoadingScreen.jsx'
import { useFloorPlanProcessor } from './hooks/useFloorPlanProcessor.js'
import {
  DEFAULT_WALL_HEIGHT,
  DEFAULT_WALL_THICKNESS,
} from './utils/constants.js'

export default function App() {
  const [wallHeight, setWallHeight] = useState(DEFAULT_WALL_HEIGHT)
  const [wallThickness, setWallThickness] = useState(DEFAULT_WALL_THICKNESS)
  const [cameraMode, setCameraMode] = useState('orbit')
  const [showAppLoading, setShowAppLoading] = useState(true)

  const {
    floorPlanData,
    isProcessing,
    processingStage,
    processingProgress,
    error,
    uploadedPreview,
    processFile,
    reset,
  } = useFloorPlanProcessor()

  const handleFileSelect = useCallback(
    async (file) => {
      setCameraMode('orbit')
      await processFile(file)
    },
    [processFile],
  )

  const handleLoadSample = useCallback(async () => {
    try {
      const res = await fetch('/sample-floor-plan.svg')
      const blob = await res.blob()
      const file = new File([blob], 'sample-floor-plan.svg', { type: 'image/svg+xml' })
      await processFile(file)
    } catch {
      /* sample optional */
    }
  }, [processFile])

  const leftPanel = (
    <div className="space-y-8">
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
          Unggah Denah 2D
        </h2>
        <FloorPlanUpload
          onFileSelect={handleFileSelect}
          previewUrl={uploadedPreview}
          detectionPreview={floorPlanData?.previewDataUrl}
          disabled={isProcessing}
        />

        {floorPlanData && !isProcessing && (
          <div className="mt-3 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
            Model 3D siap — lihat panel kanan, drag untuk memutar kamera.
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            disabled={isProcessing}
            className="flex-1 rounded-lg border border-surface-600 bg-surface-700/50 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
          >
            Muat Contoh Denah
          </button>
          {floorPlanData && (
            <button
              type="button"
              onClick={reset}
              disabled={isProcessing}
              className="rounded-lg border border-surface-600 px-3 py-2 text-xs text-slate-400 transition hover:border-red-500/40 hover:text-red-400 disabled:opacity-50"
            >
              Reset
            </button>
          )}
        </div>
      </section>

      <CustomizationPanel
        wallHeight={wallHeight}
        wallThickness={wallThickness}
        onWallHeightChange={setWallHeight}
        onWallThicknessChange={setWallThickness}
        floorPlanData={floorPlanData}
        disabled={!floorPlanData}
      />
    </div>
  )

  const rightPanel = (
    <div className="relative h-full min-h-[360px]">
      <Scene3DViewport
        floorPlanData={floorPlanData}
        wallHeight={wallHeight}
        wallThickness={wallThickness}
        cameraMode={cameraMode}
        onCameraModeChange={setCameraMode}
      />
      {isProcessing && (
        <TransformLoading stage={processingStage} progress={processingProgress} />
      )}
    </div>
  )

  return (
    <>
      <DashboardLayout
        leftPanel={leftPanel}
        rightPanel={rightPanel}
        modelReady={!!floorPlanData && !isProcessing}
      />
      
      {showAppLoading && (
        <InitialLoadingScreen onComplete={() => setShowAppLoading(false)} />
      )}
    </>
  )
}
