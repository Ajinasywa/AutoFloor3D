import { OPENCV_CDN } from '../../utils/constants.js'

let loadPromise = null
const LOAD_TIMEOUT_MS = 15000

function loadOpenCVScript() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = OPENCV_CDN
    script.async = true

    const timeoutId = setTimeout(() => {
      reject(new Error('OpenCV.js timeout — menggunakan deteksi Canvas'))
    }, LOAD_TIMEOUT_MS)

    script.onload = () => {
      const started = Date.now()
      const waitForCv = () => {
        if (window.cv?.Mat) {
          clearTimeout(timeoutId)
          resolve(window.cv)
          return
        }
        if (window.cv && typeof window.cv.onRuntimeInitialized === 'function') {
          window.cv.onRuntimeInitialized = () => {
            clearTimeout(timeoutId)
            resolve(window.cv)
          }
          return
        }
        if (Date.now() - started > LOAD_TIMEOUT_MS) {
          clearTimeout(timeoutId)
          reject(new Error('OpenCV.js timeout — menggunakan deteksi Canvas'))
          return
        }
        setTimeout(waitForCv, 50)
      }
      waitForCv()
    }

    script.onerror = () => {
      clearTimeout(timeoutId)
      reject(new Error('Gagal memuat OpenCV.js'))
    }

    document.head.appendChild(script)
  })
}

export function loadOpenCV() {
  if (typeof window !== 'undefined' && window.cv?.Mat) {
    return Promise.resolve(window.cv)
  }

  if (!loadPromise) {
    loadPromise = loadOpenCVScript().catch((err) => {
      loadPromise = null
      throw err
    })
  }

  return loadPromise
}

export function isOpenCVReady() {
  return typeof window !== 'undefined' && !!window.cv?.Mat
}
