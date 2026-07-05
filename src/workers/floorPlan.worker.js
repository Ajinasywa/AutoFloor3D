import { detectFromPixels } from '../lib/imageProcessing/detectionCore.js'

// Listener utama worker yang menerima data pixel dan menjalankan deteksi fitur
self.onmessage = (event) => {
  const { pixels, width, height } = event.data

  try {
    const { walls, doors, windows } = detectFromPixels(pixels, width, height)
    self.postMessage({
      ok: true,
      walls,
      doors,
      windows,
      width,
      height,
      usedOpenCV: false,
    })
  } catch (err) {
    self.postMessage({
      ok: false,
      error: err?.message || 'Gagal mendeteksi denah',
    })
  }
}
