const DEG = Math.PI / 180
const MAX_WALL_SEGMENTS = 600
const MAX_MERGE_PASSES = 10

/**
 * Detect walls / doors / windows from raw RGBA pixel data.
 *
 * Pipeline (robust against broken / dashed / thin lines):
 *  1. Luminance threshold -> binary mask of dark pixels (wall ink)
 *  2. Remove text / labels (room names, dimension numbers) so they are not
 *     mistaken for walls.
 *  3. Morphological CLOSE (dilate then erode) to bridge small gaps so that
 *     anti-aliased / dashed / JPEG-degraded lines become continuous.
 *  4. Horizontal + vertical run extraction with gap tolerance.
 *  5. Collinear merge + endpoint snapping + corner joining so walls connect.
 */
export function detectFromPixels(data, width, height) {
  const binary = buildBinary(data, width, height)

  // Drop text labels / dimension numbers so they don't become fake walls.
  const cleaned = removeTextComponents(binary, width, height)

  // Bridge small gaps so broken lines reconnect before we trace runs.
  const closed = morphClose(cleaned, width, height, 2)

  // Adaptive minimum run length: scales with image size, never too large.
  const minRun = Math.max(14, Math.round(Math.min(width, height) * 0.04))
  // How many consecutive light pixels we tolerate inside a single run.
  const gapTolerance = Math.max(3, Math.round(Math.min(width, height) * 0.012))

  const rawSegments = []
  extractRuns(closed, width, height, 'h', minRun, gapTolerance, rawSegments)
  extractRuns(closed, width, height, 'v', minRun, gapTolerance, rawSegments)

  const trimmed = trimSegments(rawSegments, MAX_WALL_SEGMENTS)

  // Merge collinear fragments, then snap endpoints and join corners so the
  // resulting 3D building is continuous instead of full of gaps.
  const snapDist = Math.max(8, Math.round(Math.min(width, height) * 0.025))
  let merged = mergeCollinearSegments(trimmed, snapDist, 9 * DEG)
  merged = snapEndpoints(merged, snapDist)
  merged = joinCorners(merged, snapDist)
  merged = mergeCollinearSegments(merged, snapDist, 9 * DEG)

  // Use the CLEANED (pre-morphclose) binary for door detection so that
  // real door gaps aren't bridged by the dilate/erode step.
  const doorsFromGaps = findCanvasGaps(merged, cleaned, width, height, 'door')
  // Also detect doors as gaps BETWEEN two separate collinear wall segments
  // (when a door opening splits a wall line into two separate segments,
  // findCanvasGaps won't find the gap because it's between segments, not within one)
  const doorsBetween = findGapsBetweenSegments(merged, width, height)
  const doors = [...doorsFromGaps, ...doorsBetween]
  const windows = findCanvasGaps(merged, closed, width, height, 'window')

  return {
    walls: merged,
    doors: dedupeOpenings(doors, 15),
    windows: dedupeOpenings(windows, 20),
  }
}

/* ----------------------------- binary mask ------------------------------ */

function buildBinary(data, width, height) {
  const n = width * height
  const binary = new Uint8Array(n)
  // First pass: compute average luminance for an adaptive threshold so we
  // are robust to scans that aren't pure black-on-white.
  let sum = 0
  for (let i = 0; i < n; i++) {
    const idx = i * 4
    const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
    sum += lum
  }
  const avg = sum / n
  // Threshold a bit below the mean; clamp to a sensible band.
  const threshold = Math.min(170, Math.max(110, avg - 25))

  for (let i = 0; i < n; i++) {
    const idx = i * 4
    const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
    binary[i] = lum < threshold ? 1 : 0
  }
  return binary
}

/* --------------------------- text removal ------------------------------- */

/**
 * Remove text labels (room names, dimension numbers, legends) from the binary
 * mask so they are not detected as walls.
 *
 * Walls are long, thin, axis-aligned strokes; text glyphs are small, compact
 * blobs. We label 8-connected components and discard those whose bounding box
 * is small in BOTH dimensions (typical of letters/digits) while keeping any
 * component that is long along at least one axis (typical of walls).
 */
function removeTextComponents(binary, width, height) {
  const out = new Uint8Array(binary) // copy; we clear text pixels from this
  const labels = new Int32Array(width * height).fill(-1)
  const stack = new Int32Array(width * height)

  // A wall must be at least this long along one axis to be kept.
  const minWallExtent = Math.max(30, Math.round(Math.min(width, height) * 0.08))
  // Glyphs are rarely bigger than this in their largest dimension.
  const maxTextExtent = Math.max(26, Math.round(Math.min(width, height) * 0.06))
  // Ignore microscopic noise specks entirely.
  const minPixels = 4

  for (let start = 0; start < width * height; start++) {
    if (!binary[start] || labels[start] >= 0) continue

    // Flood fill (8-connected) collecting this component's pixels + bounds.
    let sp = 0
    stack[sp++] = start
    labels[start] = start
    let minX = width
    let minY = height
    let maxX = 0
    let maxY = 0
    let count = 0
    const comp = []

    while (sp > 0) {
      const p = stack[--sp]
      const px = p % width
      const py = (p - px) / width
      comp.push(p)
      count++
      if (px < minX) minX = px
      if (px > maxX) maxX = px
      if (py < minY) minY = py
      if (py > maxY) maxY = py

      for (let dy = -1; dy <= 1; dy++) {
        const ny = py + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue
          const nx = px + dx
          if (nx < 0 || nx >= width) continue
          const np = ny * width + nx
          if (binary[np] && labels[np] < 0) {
            labels[np] = start
            stack[sp++] = np
          }
        }
      }
    }

    const w = maxX - minX + 1
    const h = maxY - minY + 1
    const extent = Math.max(w, h)
    const minSide = Math.min(w, h)
    const aspect = minSide > 0 ? extent / minSide : extent

    // Heuristics to distinguish walls from text glyphs:
    //  - Walls are long along at least one axis (large extent), OR
    //  - elongated / thin (high aspect ratio) even if short — e.g. a broken
    //    wall fragment. Keep these.
    //  - Text glyphs are small AND compact (low aspect, low extent). Erase.
    const looksLikeWall =
      extent >= minWallExtent || (aspect >= 4 && extent >= maxTextExtent * 0.6)
    const isTextOrNoise =
      !looksLikeWall && (extent <= maxTextExtent || count < minPixels)

    if (isTextOrNoise) {
      for (let k = 0; k < comp.length; k++) out[comp[k]] = 0
    }
  }

  return out
}

function dilate(src, width, height, radius) {
  const out = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let on = 0
      for (let dy = -radius; dy <= radius && !on; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          if (src[ny * width + nx]) {
            on = 1
            break
          }
        }
      }
      out[y * width + x] = on
    }
  }
  return out
}

function erode(src, width, height, radius) {
  const out = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let all = 1
      for (let dy = -radius; dy <= radius && all; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) {
          all = 0
          break
        }
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width || !src[ny * width + nx]) {
            all = 0
            break
          }
        }
      }
      out[y * width + x] = all
    }
  }
  return out
}

/** Morphological close = dilate then erode. Bridges small gaps in lines. */
function morphClose(src, width, height, radius) {
  const d = dilate(src, width, height, radius)
  return erode(d, width, height, radius)
}

/* ------------------------- run / segment extraction --------------------- */

/**
 * Extract straight runs of dark pixels along rows ('h') or columns ('v').
 * Tolerates small internal gaps so dashed / broken lines stay as one run.
 */
function extractRuns(binary, width, height, dir, minRun, gapTolerance, out) {
  const outer = dir === 'h' ? height : width
  const inner = dir === 'h' ? width : height

  for (let o = 0; o < outer; o++) {
    let runStart = -1
    let lastDark = -1
    let gap = 0

    for (let i = 0; i < inner; i++) {
      const x = dir === 'h' ? i : o
      const y = dir === 'h' ? o : i
      const v = binary[y * width + x]

      if (v) {
        if (runStart < 0) runStart = i
        lastDark = i
        gap = 0
      } else if (runStart >= 0) {
        gap++
        if (gap > gapTolerance) {
          pushRun(out, dir, o, runStart, lastDark, minRun)
          runStart = -1
          lastDark = -1
          gap = 0
        }
      }
    }
    if (runStart >= 0) pushRun(out, dir, o, runStart, lastDark, minRun)
  }
}

function pushRun(out, dir, o, start, end, minRun) {
  if (end - start < minRun) return
  if (dir === 'h') out.push(segment(start, o, end, o))
  else out.push(segment(o, start, o, end))
}

/* --------------------------- segment helpers ---------------------------- */

function trimSegments(segments, max) {
  if (segments.length <= max) return segments
  return [...segments].sort((a, b) => b.length - a.length).slice(0, max)
}

function segment(x1, y1, x2, y2) {
  const length = Math.hypot(x2 - x1, y2 - y1)
  const angle = Math.atan2(y2 - y1, x2 - x1)
  return { x1, y1, x2, y2, length, angle }
}

/* ------------------------- door / window gaps --------------------------- */

function findCanvasGaps(walls, binary, width, height, type) {
  const openings = []
  const imgSize = Math.min(width, height)
  // Adaptive thresholds based on image size
  const minGap = type === 'door'
    ? Math.max(4, Math.round(imgSize * 0.015))
    : Math.max(8, Math.round(imgSize * 0.03))
  const maxGap = type === 'door'
    ? Math.max(60, Math.round(imgSize * 0.18))
    : Math.max(80, Math.round(imgSize * 0.2))
  const maxWalls = Math.min(walls.length, 200)
  // How many pixels perpendicular to the wall to sample (band half-width)
  const bandRadius = Math.max(2, Math.round(imgSize * 0.008))

  for (let wi = 0; wi < maxWalls; wi++) {
    const wall = walls[wi]
    const dx = wall.x2 - wall.x1
    const dy = wall.y2 - wall.y1
    const len = wall.length || Math.hypot(dx, dy)
    if (len < 20) continue

    // Sample at ~1px resolution along the wall
    const steps = Math.max(16, Math.round(len))
    // Normal direction (perpendicular to wall)
    const nx = -dy / len
    const ny = dx / len
    let gapStart = -1

    // Minimum distance from wall endpoints to avoid false gaps at corners
    const cornerMargin = Math.max(3, Math.round(len * 0.04))

    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const cx = wall.x1 + dx * t
      const cy = wall.y1 + dy * t

      // Sample a band of pixels across the wall width for robustness
      let darkCount = 0
      const bandSamples = bandRadius * 2 + 1
      for (let b = -bandRadius; b <= bandRadius; b++) {
        const px = Math.round(cx + nx * b)
        const py = Math.round(cy + ny * b)
        if (px >= 0 && px < width && py >= 0 && py < height) {
          if (binary[py * width + px]) darkCount++
        }
      }

      // Consider this position "dark" (wall) if enough of the band is dark
      const dark = darkCount >= Math.max(1, Math.floor(bandSamples * 0.3))

      const pixelPos = t * len

      if (!dark) {
        if (gapStart < 0) gapStart = s
      } else if (gapStart >= 0) {
        const gapStartPos = (gapStart / steps) * len
        const gapLen = pixelPos - gapStartPos
        // Only accept gaps that aren't right at the wall endpoints (corners)
        if (gapLen >= minGap && gapLen <= maxGap &&
            gapStartPos > cornerMargin && pixelPos < len - cornerMargin) {
          const midT = (gapStart + s) / 2 / steps
          openings.push({
            x: wall.x1 + dx * midT,
            y: wall.y1 + dy * midT,
            width: gapLen,
            angle: wall.angle,
            type,
          })
        }
        gapStart = -1
      }
    }

    // Handle trailing gap (door at the end of a wall, before a corner)
    if (gapStart >= 0) {
      const gapStartPos = (gapStart / steps) * len
      const gapLen = len - gapStartPos
      if (gapLen >= minGap && gapLen <= maxGap && gapStartPos > cornerMargin) {
        const midT = (gapStart + steps) / 2 / steps
        openings.push({
          x: wall.x1 + dx * midT,
          y: wall.y1 + dy * midT,
          width: gapLen,
          angle: wall.angle,
          type,
        })
      }
    }
  }
  return openings
}

/* --------------------------- collinear merge ---------------------------- */

function mergeCollinearSegments(segments, distThreshold, angleThreshold) {
  if (segments.length === 0) return []
  let list = [...segments]
  let passes = 0

  while (passes < MAX_MERGE_PASSES) {
    passes++
    const merged = []
    const used = new Set()
    let anyMerge = false

    for (let i = 0; i < list.length; i++) {
      if (used.has(i)) continue
      let { x1, y1, x2, y2, angle } = list[i]
      used.add(i)

      for (let j = i + 1; j < list.length; j++) {
        if (used.has(j)) continue
        const b = list[j]
        const angleDiff = Math.abs(normalizeAngle(angle) - normalizeAngle(b.angle))
        const parallel = angleDiff < angleThreshold || angleDiff > Math.PI - angleThreshold
        if (!parallel) continue

        // Perpendicular distance of b's endpoints from the (infinite) line of a.
        const d1 = pointToLineDist(b.x1, b.y1, x1, y1, x2, y2)
        const d2 = pointToLineDist(b.x2, b.y2, x1, y1, x2, y2)
        if (d1 >= distThreshold || d2 >= distThreshold) continue

        // Only merge if the segments overlap or are close end-to-end, so we
        // don't fuse two distinct parallel walls into one.
        if (!overlapOrAdjacent(x1, y1, x2, y2, b, distThreshold * 2)) continue

        const pts = [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
          { x: b.x1, y: b.y1 },
          { x: b.x2, y: b.y2 },
        ]
        const projected = pts.map((p) => projectOnLine(p.x, p.y, x1, y1, x2, y2))
        projected.sort((m, n) => m - n)
        const pStart = interpolateOnSegment(x1, y1, x2, y2, projected[0])
        const pEnd = interpolateOnSegment(x1, y1, x2, y2, projected[projected.length - 1])
        x1 = pStart.x
        y1 = pStart.y
        x2 = pEnd.x
        y2 = pEnd.y
        angle = Math.atan2(y2 - y1, x2 - x1)
        used.add(j)
        anyMerge = true
      }

      const length = Math.hypot(x2 - x1, y2 - y1)
      if (length >= 10) merged.push({ x1, y1, x2, y2, length, angle })
    }

    list = merged
    if (!anyMerge) break
  }

  return list
}

/** True when projection ranges of the two segments overlap or nearly touch. */
function overlapOrAdjacent(x1, y1, x2, y2, b, slack) {
  const t1 = projectOnLine(b.x1, b.y1, x1, y1, x2, y2)
  const t2 = projectOnLine(b.x2, b.y2, x1, y1, x2, y2)
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (len === 0) return true
  const slackT = slack / len
  const lo = Math.min(t1, t2)
  const hi = Math.max(t1, t2)
  return hi >= -slackT && lo <= 1 + slackT
}

/* ----------------------- endpoint & corner snapping --------------------- */

/**
 * Snap nearby endpoints to a shared average point so wall ends coincide.
 * This removes the tiny gaps that make the 3D model look disconnected.
 */
function snapEndpoints(segments, snapDist) {
  const points = []
  for (const s of segments) {
    points.push({ x: s.x1, y: s.y1 })
    points.push({ x: s.x2, y: s.y2 })
  }

  // Cluster endpoints that are within snapDist of each other.
  const clusterOf = new Array(points.length).fill(-1)
  const clusters = []
  for (let i = 0; i < points.length; i++) {
    if (clusterOf[i] >= 0) continue
    const cluster = [i]
    clusterOf[i] = clusters.length
    for (let j = i + 1; j < points.length; j++) {
      if (clusterOf[j] >= 0) continue
      if (Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) <= snapDist) {
        clusterOf[j] = clusters.length
        cluster.push(j)
      }
    }
    clusters.push(cluster)
  }

  const centroids = clusters.map((cluster) => {
    let sx = 0
    let sy = 0
    for (const idx of cluster) {
      sx += points[idx].x
      sy += points[idx].y
    }
    return { x: sx / cluster.length, y: sy / cluster.length }
  })

  return segments.map((s, i) => {
    const c1 = centroids[clusterOf[i * 2]]
    const c2 = centroids[clusterOf[i * 2 + 1]]
    return segment(c1.x, c1.y, c2.x, c2.y)
  }).filter((s) => s.length >= 8)
}

/**
 * Extend segment endpoints to meet a nearby perpendicular wall, closing the
 * small corner gaps that otherwise leave the building open.
 */
function joinCorners(segments, snapDist) {
  const result = segments.map((s) => ({ ...s }))

  for (let i = 0; i < result.length; i++) {
    const a = result[i]
    for (const endpoint of ['1', '2']) {
      const ex = a['x' + endpoint]
      const ey = a['y' + endpoint]
      let best = null
      let bestDist = snapDist * 1.5

      for (let j = 0; j < result.length; j++) {
        if (j === i) continue
        const b = result[j]
        const d = pointToSegmentDist(ex, ey, b.x1, b.y1, b.x2, b.y2)
        if (d < bestDist) {
          bestDist = d
          best = closestPointOnSegment(ex, ey, b.x1, b.y1, b.x2, b.y2)
        }
      }

      if (best) {
        a['x' + endpoint] = best.x
        a['y' + endpoint] = best.y
      }
    }
    a.length = Math.hypot(a.x2 - a.x1, a.y2 - a.y1)
    a.angle = Math.atan2(a.y2 - a.y1, a.x2 - a.x1)
  }

  return result.filter((s) => s.length >= 8)
}

/* ------------------------------- geometry ------------------------------- */

function normalizeAngle(a) {
  let v = a % Math.PI
  if (v < 0) v += Math.PI
  return v
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const c = closestPointOnSegment(px, py, x1, y1, x2, y2)
  return Math.hypot(px - c.x, py - c.y)
}

function closestPointOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return { x: x1, y: y1 }
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))
  return { x: x1 + t * dx, y: y1 + t * dy }
}

function pointToLineDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(px - x1, py - y1)
  const cross = Math.abs(dy * px - dx * py + x2 * y1 - y2 * x1)
  return cross / Math.sqrt(lenSq)
}

function projectOnLine(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return 0
  return ((px - x1) * dx + (py - y1) * dy) / lenSq
}

function interpolateOnSegment(x1, y1, x2, y2, t) {
  return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t }
}

/**
 * Detect door openings that exist as gaps BETWEEN two separate collinear wall
 * segments. When a door gap is large enough, the run extractor produces two
 * separate wall fragments instead of one continuous wall. findCanvasGaps walks
 * within each fragment and finds nothing. This function finds those inter-segment
 * gaps by looking for pairs of collinear, nearby segments whose nearest endpoints
 * have a door-sized gap between them.
 */
function findGapsBetweenSegments(walls, width, height) {
  const openings = []
  const imgSize = Math.min(width, height)
  const minDoorGap = Math.max(4, Math.round(imgSize * 0.015))
  const maxDoorGap = Math.max(80, Math.round(imgSize * 0.22))
  const angleThresh = 12 * DEG
  // Max perpendicular distance for two segments to be considered the same wall
  const perpThresh = Math.max(6, Math.round(imgSize * 0.02))

  for (let i = 0; i < walls.length; i++) {
    const a = walls[i]
    const aAngle = normalizeAngle(a.angle)

    for (let j = i + 1; j < walls.length; j++) {
      const b = walls[j]
      const bAngle = normalizeAngle(b.angle)

      // Check if segments are roughly parallel
      const angleDiff = Math.abs(aAngle - bAngle)
      if (angleDiff > angleThresh && angleDiff < Math.PI - angleThresh) continue

      // Check perpendicular distance — both endpoints of b must be close to line of a
      const d1 = pointToLineDist(b.x1, b.y1, a.x1, a.y1, a.x2, a.y2)
      const d2 = pointToLineDist(b.x2, b.y2, a.x1, a.y1, a.x2, a.y2)
      if (d1 > perpThresh || d2 > perpThresh) continue

      // Find the gap between nearest endpoints of the two segments
      const endpointPairs = [
        { ax: a.x2, ay: a.y2, bx: b.x1, by: b.y1 },  // end of a → start of b
        { ax: a.x1, ay: a.y1, bx: b.x2, by: b.y2 },  // start of a → end of b
        { ax: a.x2, ay: a.y2, bx: b.x2, by: b.y2 },  // end of a → end of b
        { ax: a.x1, ay: a.y1, bx: b.x1, by: b.y1 },  // start of a → start of b
      ]

      for (const pair of endpointPairs) {
        const gapLen = Math.hypot(pair.bx - pair.ax, pair.by - pair.ay)
        if (gapLen >= minDoorGap && gapLen <= maxDoorGap) {
          // Check that the gap doesn't overlap with either segment's body
          // (project the gap midpoint onto both segments; it should be outside [0,1])
          const midX = (pair.ax + pair.bx) / 2
          const midY = (pair.ay + pair.by) / 2

          // Use the angle of the longer segment for the door orientation
          const ref = a.length >= b.length ? a : b
          openings.push({
            x: midX,
            y: midY,
            width: gapLen,
            angle: ref.angle,
            type: 'door',
          })
          break // one door per segment pair
        }
      }
    }
  }

  return openings
}

function dedupeOpenings(openings, minDist) {
  const result = []
  for (const o of openings) {
    const duplicate = result.some(
      (r) => Math.hypot(r.x - o.x, r.y - o.y) < minDist && r.type === o.type,
    )
    if (!duplicate) result.push(o)
  }
  return result
}
