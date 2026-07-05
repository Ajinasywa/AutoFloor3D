import { useCallback, useRef, useState } from 'react'
import { MAX_FILE_SIZE_MB } from '../../utils/constants.js'
import { getFileInputAccept, isAcceptedImageFile } from '../../utils/fileValidation.js'

export default function FloorPlanUpload({
  onFileSelect,
  previewUrl,
  detectionPreview,
  disabled,
}) {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [localError, setLocalError] = useState(null)

  const validateAndEmit = useCallback(
    (file) => {
      setLocalError(null)
      if (!file) return

      if (!isAcceptedImageFile(file)) {
        setLocalError(
          `Format tidak didukung (${file.type || file.name}). Gunakan PNG, JPG/JPEG, atau WebP.`,
        )
        return
      }

      if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        setLocalError(`Ukuran file maksimal ${MAX_FILE_SIZE_MB} MB.`)
        return
      }

      onFileSelect(file)
    },
    [onFileSelect],
  )

  return (
    <div className="flex flex-col gap-3">
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && !disabled && inputRef.current?.click()}
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragging(false)
          if (!disabled) validateAndEmit(e.dataTransfer.files?.[0])
        }}
        className={[
          'relative flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed transition-all duration-300',
          isDragging
            ? 'border-accent bg-accent/10 scale-[1.01]'
            : 'border-surface-600 bg-surface-800/50 hover:border-accent/50 hover:bg-surface-700/50',
          disabled && 'pointer-events-none opacity-50',
          previewUrl && 'min-h-[160px] border-solid border-surface-600',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          accept={getFileInputAccept()}
          className="sr-only-input"
          disabled={disabled}
          onChange={(e) => {
            validateAndEmit(e.target.files?.[0])
            e.target.value = ''
          }}
          onClick={(e) => e.stopPropagation()}
        />

        {previewUrl ? (
          <div className="relative w-full p-3">
            <img
              src={previewUrl}
              alt="Denah 2D yang diunggah"
              className="mx-auto max-h-48 w-full rounded-lg object-contain"
            />
          </div>
        ) : (
          <>
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10">
              <svg className="h-7 w-7 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <p className="text-sm font-medium text-slate-200">Seret & lepas denah 2D di sini</p>
            <p className="mt-1 text-xs text-slate-500">atau klik untuk memilih file</p>
          </>
        )}
      </div>

      {detectionPreview && (
        <div className="rounded-lg border border-surface-600 bg-surface-800/60 p-2">
          <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-slate-500">
            Hasil deteksi garis (2D)
          </p>
          <img
            src={detectionPreview}
            alt="Overlay deteksi dinding"
            className="mx-auto max-h-28 w-full rounded object-contain"
          />
        </div>
      )}

      {localError && <p className="text-xs text-red-400">{localError}</p>}
    </div>
  )
}
