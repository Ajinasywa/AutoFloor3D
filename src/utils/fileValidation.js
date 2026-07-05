import { ACCEPTED_IMAGE_TYPES } from './constants.js'

const ACCEPTED_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'bmp',
  'svg',
])

/** MIME tambahan yang sering dikirim browser/OS untuk JPEG */
const EXTRA_MIME_TYPES = ['image/jpg', 'image/pjpeg']

/**
 * Cek apakah file gambar didukung (MIME atau ekstensi nama file).
 * Banyak file .jpg/.jpeg di macOS punya file.type kosong ("").
 */
export function isAcceptedImageFile(file) {
  if (!file) return false

  const mime = (file.type || '').toLowerCase()
  if (mime && [...ACCEPTED_IMAGE_TYPES, ...EXTRA_MIME_TYPES].includes(mime)) {
    return true
  }

  const ext = file.name.split('.').pop()?.toLowerCase()
  return ext ? ACCEPTED_EXTENSIONS.has(ext) : false
}

export function getFileInputAccept() {
  return [
    ...ACCEPTED_IMAGE_TYPES,
    ...EXTRA_MIME_TYPES,
    '.jpg',
    '.jpeg',
    '.png',
    '.webp',
    '.bmp',
    '.svg',
  ].join(',')
}

export function getFileTypeLabel(file) {
  if (file.type) return file.type
  const ext = file.name.split('.').pop()?.toLowerCase()
  return ext ? `image/${ext === 'jpg' ? 'jpeg' : ext}` : 'unknown'
}
