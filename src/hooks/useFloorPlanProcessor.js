import { useState, useCallback, useRef } from 'react'
import { processFloorPlanImage } from '../lib/imageProcessing/floorPlanDetector.js'
import { PROCESSING_STAGES } from '../utils/constants.js'

export function useFloorPlanProcessor() {
  const [floorPlanData, setFloorPlanData] = useState(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingStage, setProcessingStage] = useState(null)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [error, setError] = useState(null)
  const [uploadedPreview, setUploadedPreview] = useState(null)
  const previewUrlRef = useRef(null)

  const processFile = useCallback(async (file) => {
    setError(null)
    setIsProcessing(true)
    setProcessingProgress(0)
    setFloorPlanData(null)

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
    }
    const previewUrl = URL.createObjectURL(file)
    previewUrlRef.current = previewUrl
    setUploadedPreview(previewUrl)

    try {
      const data = await processFloorPlanImage(file, (stageId) => {
        const idx = PROCESSING_STAGES.findIndex((s) => s.id === stageId)
        if (idx >= 0) {
          setProcessingStage(PROCESSING_STAGES[idx])
          setProcessingProgress(Math.round(((idx + 1) / PROCESSING_STAGES.length) * 85))
        }
      })

      setProcessingStage(PROCESSING_STAGES[PROCESSING_STAGES.length - 1])
      setProcessingProgress(100)

      await new Promise((r) => setTimeout(r, 600))

      setFloorPlanData(data)
      return data
    } catch (err) {
      setError(err.message || 'Gagal memproses denah')
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
      setUploadedPreview(null)
      return null
    } finally {
      setIsProcessing(false)
      setProcessingStage(null)
    }
  }, [])

  const reset = useCallback(() => {
    setFloorPlanData(null)
    setError(null)
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setUploadedPreview(null)
    setProcessingProgress(0)
  }, [])

  return {
    floorPlanData,
    isProcessing,
    processingStage,
    processingProgress,
    error,
    uploadedPreview,
    processFile,
    reset,
  }
}
