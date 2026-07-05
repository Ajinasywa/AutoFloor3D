export const APP_NAME = 'AI-Powered 2D to 3D Floor Plan Generator'

export const DEFAULT_WALL_HEIGHT = 2.8
export const DEFAULT_WALL_THICKNESS = 0.15
export const MIN_WALL_HEIGHT = 2.0
export const MAX_WALL_HEIGHT = 4.5
export const MIN_WALL_THICKNESS = 0.08
export const MAX_WALL_THICKNESS = 0.35

export const PROCESSING_STAGES = [
  { id: 'load', label: 'Memuat gambar denah...' },
  { id: 'opencv', label: 'Menganalisis garis denah...' },
  { id: 'walls', label: 'Mendeteksi dinding...' },
  { id: 'openings', label: 'Mengidentifikasi pintu & jendela...' },
  { id: 'build', label: 'Membangun model 3D...' },
]

export const ACCEPTED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/bmp',
  'image/svg+xml',
]
export const MAX_FILE_SIZE_MB = 15

/**
 * Ukuran maks gambar untuk deteksi.
 * Lebih besar = garis tipis lebih akurat terdeteksi (lebih sedikit garis
 * terputus), namun sedikit lebih berat. Deteksi berjalan di Web Worker
 * sehingga UI tetap responsif.
 */
export const MAX_PROCESSING_DIMENSION = 900

/** OpenCV ~8MB & memblokir main thread — nonaktifkan default */
export const USE_OPENCV = false

export const OPENCV_CDN = 'https://docs.opencv.org/4.9.0/opencv.js'
