/**
 * Dinding preset untuk sample-floor-plan.svg (viewBox 400×400).
 * Memastikan contoh denah selalu menghasilkan model 3D yang jelas.
 */
const SAMPLE_WALLS_400 = [
  { x1: 40, y1: 40, x2: 360, y2: 40 },
  { x1: 360, y1: 40, x2: 360, y2: 360 },
  { x1: 360, y1: 360, x2: 40, y2: 360 },
  { x1: 40, y1: 360, x2: 40, y2: 40 },
  { x1: 200, y1: 40, x2: 200, y2: 200 },
  { x1: 40, y1: 200, x2: 200, y2: 200 },
  { x1: 200, y1: 200, x2: 360, y2: 200 },
  { x1: 280, y1: 200, x2: 280, y2: 360 },
]

const SAMPLE_DOORS_400 = [
  { x: 190, y: 200, width: 40, angle: 0, type: 'door' },
  { x: 200, y: 190, width: 40, angle: Math.PI / 2, type: 'door' },
  { x: 270, y: 360, width: 40, angle: 0, type: 'door' },
]

const SAMPLE_WINDOWS_400 = [
  { x: 120, y: 40, width: 40, angle: 0, type: 'window' },
  { x: 320, y: 200, width: 40, angle: 0, type: 'window' },
]

function scaleSegment(seg, sx, sy) {
  const x1 = seg.x1 * sx
  const y1 = seg.y1 * sy
  const x2 = seg.x2 * sx
  const y2 = seg.y2 * sy
  return {
    x1,
    y1,
    x2,
    y2,
    length: Math.hypot(x2 - x1, y2 - y1),
    angle: Math.atan2(y2 - y1, x2 - x1),
  }
}

function scaleOpening(o, sx, sy) {
  return {
    x: o.x * sx,
    y: o.y * sy,
    width: o.width * Math.max(sx, sy),
    angle: o.angle,
    type: o.type,
  }
}

export function getSamplePresetData(width, height) {
  const sx = width / 400
  const sy = height / 400

  return {
    walls: SAMPLE_WALLS_400.map((s) => scaleSegment(s, sx, sy)),
    doors: SAMPLE_DOORS_400.map((d) => scaleOpening(d, sx, sy)),
    windows: SAMPLE_WINDOWS_400.map((w) => scaleOpening(w, sx, sy)),
  }
}

export function isSampleFloorPlanFile(file) {
  if (!file?.name) return false
  return /sample-floor-plan/i.test(file.name)
}
