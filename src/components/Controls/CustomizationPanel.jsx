import {
  MAX_WALL_HEIGHT,
  MAX_WALL_THICKNESS,
  MIN_WALL_HEIGHT,
  MIN_WALL_THICKNESS,
} from '../../utils/constants.js'

function SliderControl({ label, value, min, max, step, unit, onChange, hint }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-300">{label}</label>
        <span className="font-mono text-sm text-accent">
          {value.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
      />
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  )
}

export default function CustomizationPanel({
  wallHeight,
  wallThickness,
  onWallHeightChange,
  onWallThicknessChange,
  floorPlanData,
  disabled,
}) {
  const stats = floorPlanData
    ? {
        walls: floorPlanData.walls.length,
        doors: floorPlanData.doors.length,
        windows: floorPlanData.windows.length,
        engine: floorPlanData.usedOpenCV ? 'OpenCV.js' : 'Web Worker',
      }
    : null

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-1 text-sm font-semibold uppercase tracking-wider text-slate-400">
          Kustomisasi 3D
        </h3>
        <p className="text-xs text-slate-500">
          Sesuaikan parameter sebelum atau setelah generate
        </p>
      </div>

      <div className={disabled ? 'pointer-events-none opacity-40' : 'space-y-5'}>
        <SliderControl
          label="Tinggi Dinding"
          value={wallHeight}
          min={MIN_WALL_HEIGHT}
          max={MAX_WALL_HEIGHT}
          step={0.1}
          unit=" m"
          onChange={onWallHeightChange}
          hint="Standar hunian: 2.6 – 3.0 m"
        />
        <SliderControl
          label="Ketebalan Dinding"
          value={wallThickness}
          min={MIN_WALL_THICKNESS}
          max={MAX_WALL_THICKNESS}
          step={0.01}
          unit=" m"
          onChange={onWallThicknessChange}
          hint="Partisi tipis hingga struktur tebal"
        />
      </div>

      {stats && (
        <div className="rounded-xl border border-surface-600 bg-surface-800/60 p-4">
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Hasil Deteksi
          </h4>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-500">Dinding</dt>
              <dd className="font-semibold text-white">{stats.walls}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Pintu</dt>
              <dd className="font-semibold text-success">{stats.doors}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Jendela</dt>
              <dd className="font-semibold text-warning">{stats.windows}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Engine</dt>
              <dd className="font-mono text-[11px] text-accent">{stats.engine}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="rounded-xl border border-accent/20 bg-accent/5 p-4">
        <h4 className="mb-2 text-xs font-semibold text-accent">Tips Denah Ideal</h4>
        <ul className="space-y-1 text-[11px] leading-relaxed text-slate-400">
          <li>• Gambar garis hitam di latar putih</li>
          <li>• Hindari bayangan atau watermark</li>
          <li>• Resolusi minimal 800×800 px</li>
          <li>• Celah kecil pada dinding = pintu</li>
        </ul>
      </div>
    </div>
  )
}
