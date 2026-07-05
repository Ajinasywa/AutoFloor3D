import { MAX_PROCESSING_DIMENSION, USE_OPENCV } from '../../utils/constants.js'
import { getSamplePresetData, isSampleFloorPlanFile } from './samplePreset.js'

let workerInstance = null

function getWorker() {
  if (!workerInstance) {
    workerInstance = new Worker(
      new URL('../../workers/floorPlan.worker.js', import.meta.url),
      { type: 'module' },
    )
  }
  return workerInstance
}

export function loadImageSource(source) {
  return new Promise((resolve, reject) => {
    if (source instanceof HTMLImageElement && source.complete) {
      resolve(source)
      return
    }

    const img = new Image()
    img.crossOrigin = 'anonymous'

    img.onload = () => resolve(img)
    img.onerror = () => {
      if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src)
      reject(new Error('Gagal memuat gambar denah'))
    }

    if (source instanceof File) {
      img.src = URL.createObjectURL(source)
    } else if (typeof source === 'string') {
      img.src = source
    } else if (source instanceof HTMLImageElement) {
      img.src = source.src
    } else {
      reject(new Error('Sumber gambar tidak valid'))
    }
  })
}

function resizeImageToCanvas(image, maxDim) {
  const scale = Math.min(1, maxDim / Math.max(image.width, image.height))
  const width = Math.round(image.width * scale)
  const height = Math.round(image.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(image, 0, 0, width, height)
  return { canvas, width, height }
}

function detectInWorker(pixels, width, height) {
  return new Promise((resolve, reject) => {
    const worker = getWorker()

    const onMessage = (event) => {
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      const payload = event.data
      if (payload.ok) resolve(payload)
      else reject(new Error(payload.error || 'Deteksi gagal'))
    }

    const onError = (err) => {
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      reject(err)
    }

    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
    worker.postMessage({ pixels, width, height }, [pixels.buffer])
  })
}

function drawPreview(canvas, walls, doors, windows) {
  const preview = document.createElement('canvas')
  preview.width = canvas.width
  preview.height = canvas.height
  const ctx = preview.getContext('2d')
  ctx.drawImage(canvas, 0, 0)

  ctx.lineWidth = 2
  ctx.strokeStyle = '#38bdf8'
  for (const w of walls) {
    ctx.beginPath()
    ctx.moveTo(w.x1, w.y1)
    ctx.lineTo(w.x2, w.y2)
    ctx.stroke()
  }

  for (const d of doors) {
    ctx.fillStyle = 'rgba(52, 211, 153, 0.8)'
    ctx.beginPath()
    ctx.arc(d.x, d.y, 5, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const w of windows) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.8)'
    ctx.fillRect(w.x - 4, w.y - 4, 8, 8)
  }

  return preview.toDataURL('image/jpeg', 0.85)
}

/**
 * Memproses denah di Web Worker agar UI tidak freeze.
 */
export async function processFloorPlanImage(source, onStage) {
  onStage?.('load')
  const image = await loadImageSource(source)

  onStage?.('walls')
  const { canvas, width, height } = resizeImageToCanvas(image, MAX_PROCESSING_DIMENSION)
  const imageData = canvas.getContext('2d').getImageData(0, 0, width, height)

  onStage?.('openings')
  const pixelsCopy = new Uint8ClampedArray(imageData.data)
  let result = await detectInWorker(pixelsCopy, width, height)

  if (isSampleFloorPlanFile(source)) {
    const preset = getSamplePresetData(width, height)
    result = { ...result, walls: preset.walls, doors: preset.doors, windows: preset.windows }
  }

  onStage?.('build')
  const previewDataUrl = drawPreview(canvas, result.walls, result.doors, result.windows)

  return {
    walls: result.walls,
    doors: result.doors,
    windows: result.windows,
    width,
    height,
    previewDataUrl,
    usedOpenCV: USE_OPENCV && result.usedOpenCV,
  }
}

export function terminateFloorPlanWorker() {
  if (workerInstance) {
    workerInstance.terminate()
    workerInstance = null
  }
}
