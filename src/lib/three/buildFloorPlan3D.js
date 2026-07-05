import * as THREE from 'three'

const WALL_COLOR = 0xe2e8f0
const FLOOR_COLOR = 0x1e293b
const DOOR_COLOR = 0x34d399
const WINDOW_COLOR = 0x7dd3fc
const DOOR_FRAME_COLOR = 0x0f766e

/**
 * Build or rebuild 3D floor plan inside a parent Group.
 * @param {THREE.Group} group
 * @param {import('../imageProcessing/floorPlanDetector.js').FloorPlanData} data
 * @param {{ wallHeight: number, wallThickness: number }} options
 */
export function buildFloorPlan3D(group, data, options) {
  disposeGroup(group)
  group.clear()

  const { doors, windows, width, height } = data
  let walls = data.walls.slice(0, 250)

  if (walls.length === 0) {
    const margin = 20
    walls = [
      segment(margin, margin, width - margin, margin),
      segment(width - margin, margin, width - margin, height - margin),
      segment(width - margin, height - margin, margin, height - margin),
      segment(margin, height - margin, margin, margin),
    ].map((s) => ({
      ...s,
      length: Math.hypot(s.x2 - s.x1, s.y2 - s.y1),
      angle: Math.atan2(s.y2 - s.y1, s.x2 - s.x1),
    }))
  }
  const { wallHeight, wallThickness } = options

  const scale = 10 / Math.max(width, height)
  const centerX = width / 2
  const centerY = height / 2

  const toWorld = (x, y) => ({
    x: (x - centerX) * scale,
    z: (y - centerY) * scale,
  })

  const floorW = width * scale + 2
  const floorD = height * scale + 2
  const floorGeo = new THREE.PlaneGeometry(floorW, floorD)
  const floorMat = new THREE.MeshStandardMaterial({
    color: FLOOR_COLOR,
    roughness: 0.85,
    metalness: 0.05,
  })
  const floor = new THREE.Mesh(floorGeo, floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0.01
  floor.receiveShadow = true
  group.add(floor)

  const grid = new THREE.GridHelper(
    Math.max(floorW, floorD),
    20,
    0x334155,
    0x1e293b,
  )
  grid.position.y = 0.02
  group.add(grid)

  const wallMat = new THREE.MeshStandardMaterial({
    color: WALL_COLOR,
    roughness: 0.7,
    metalness: 0.1,
  })

  // --- Handle doors: trim/split walls to create openings ---
  // First, collect doors that lie WITHIN a wall segment
  const doorAssignments = assignDoorsToWalls(walls, doors, scale, centerX, centerY)
  // Track which doors were assigned
  const assignedDoors = new Set()
  for (const wallDoors of doorAssignments) {
    for (const d of wallDoors) assignedDoors.add(d)
  }
  // Unassigned doors are likely between two wall segments — trim endpoints
  const unassignedDoors = (doors || []).filter(d => !assignedDoors.has(d))
  const wallTrims = trimWallsForBetweenDoors(walls, unassignedDoors)

  for (let wi = 0; wi < walls.length; wi++) {
    const wall = walls[wi]
    const wallDoors = doorAssignments[wi]
    const trim = wallTrims[wi]

    // Apply endpoint trims from between-segment doors
    let effectiveWall = wall
    if (trim) {
      effectiveWall = {
        x1: trim.x1 !== undefined ? trim.x1 : wall.x1,
        y1: trim.y1 !== undefined ? trim.y1 : wall.y1,
        x2: trim.x2 !== undefined ? trim.x2 : wall.x2,
        y2: trim.y2 !== undefined ? trim.y2 : wall.y2,
      }
    }

    if (wallDoors.length === 0) {
      // No within-wall doors — render as a single (possibly trimmed) wall
      const a = toWorld(effectiveWall.x1, effectiveWall.y1)
      const b = toWorld(effectiveWall.x2, effectiveWall.y2)
      const mesh = createWallMesh(a.x, a.z, b.x, b.z, wallHeight, wallThickness, wallMat)
      if (mesh) group.add(mesh)
    } else {
      // Split the wall around within-wall door openings
      const fragments = splitWallAroundDoors(effectiveWall, wallDoors, scale)
      for (const frag of fragments) {
        const a = toWorld(frag.x1, frag.y1)
        const b = toWorld(frag.x2, frag.y2)
        const mesh = createWallMesh(a.x, a.z, b.x, b.z, wallHeight, wallThickness, wallMat)
        if (mesh) group.add(mesh)
      }
    }
  }

  for (const win of windows) {
    const p = toWorld(win.x, win.y)
    const winMesh = createWindowPlaceholder(
      p.x,
      p.z,
      win.width * scale,
      wallHeight * 0.5,
      win.angle,
    )
    group.add(winMesh)
  }

  const bounds = new THREE.Box3().setFromObject(group)
  group.userData.bounds = bounds
  group.userData.scale = scale

  return group
}

function segment(x1, y1, x2, y2) {
  return { x1, y1, x2, y2 }
}

function createWallMesh(x1, z1, x2, z2, height, thickness, material) {
  const dx = x2 - x1
  const dz = z2 - z1
  const length = Math.hypot(dx, dz)
  if (length < 0.05) return null

  // Extend each wall by half its thickness on both ends so adjacent walls
  // overlap at corners — this hides any hairline gaps and makes the building
  // read as a solid, connected structure.
  const extendedLength = length + thickness

  const geo = new THREE.BoxGeometry(extendedLength, height, thickness)
  const mesh = new THREE.Mesh(geo, material)
  mesh.castShadow = true
  mesh.receiveShadow = true

  const midX = (x1 + x2) / 2
  const midZ = (z1 + z2) / 2
  mesh.position.set(midX, height / 2, midZ)
  mesh.rotation.y = Math.atan2(dz, dx)
  return mesh
}

function createDoorPlaceholder(x, z, width, height, angle) {
  const group = new THREE.Group()
  const doorW = Math.max(width, 0.9)
  const doorH = height * 0.85
  const frameT = 0.06

  const frameMat = new THREE.MeshStandardMaterial({
    color: DOOR_FRAME_COLOR,
    roughness: 0.5,
    metalness: 0.2,
  })
  const panelMat = new THREE.MeshStandardMaterial({
    color: DOOR_COLOR,
    roughness: 0.4,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
  })

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(doorW + frameT * 2, frameT, frameT),
    frameMat,
  )
  top.position.y = doorH
  group.add(top)

  const left = new THREE.Mesh(
    new THREE.BoxGeometry(frameT, doorH, frameT),
    frameMat,
  )
  left.position.set(-doorW / 2, doorH / 2, 0)
  group.add(left)

  const right = new THREE.Mesh(
    new THREE.BoxGeometry(frameT, doorH, frameT),
    frameMat,
  )
  right.position.set(doorW / 2, doorH / 2, 0)
  group.add(right)

  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(doorW * 0.85, doorH * 0.92, 0.04),
    panelMat,
  )
  panel.position.set(0, doorH / 2, 0.02)
  group.add(panel)

  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 }),
  )
  knob.position.set(doorW * 0.35, doorH * 0.45, 0.06)
  group.add(knob)

  group.position.set(x, 0, z)
  // The door's width runs along its local X axis. Align that with the wall by
  // rotating to the wall's world angle. World Z maps from image Y with the same
  // sign (via scale), so the rotation equals the wall angle directly.
  group.rotation.y = angle
  return group
}

function createWindowPlaceholder(x, z, width, sillHeight, angle) {
  const winW = Math.max(width, 0.6)
  const winH = sillHeight
  const group = new THREE.Group()

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.6,
  })
  const glassMat = new THREE.MeshStandardMaterial({
    color: WINDOW_COLOR,
    roughness: 0.1,
    metalness: 0.3,
    transparent: true,
    opacity: 0.55,
  })

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(winW + 0.08, winH + 0.08, 0.08),
    frameMat,
  )
  frame.position.y = 1.2 + winH / 2
  group.add(frame)

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(winW, winH, 0.02),
    glassMat,
  )
  glass.position.y = 1.2 + winH / 2
  group.add(glass)

  group.position.set(x, 0, z)
  // Align window width with the wall (see door note above).
  group.rotation.y = angle
  return group
}

/**
 * For each wall, collect the doors that lie on (or very near) it.
 * A door is assigned to the wall whose infinite line is closest to the door
 * center AND whose projection t falls within [0, 1] (i.e. the door is between
 * the wall's endpoints).
 */
function assignDoorsToWalls(walls, doors, scale, centerX, centerY) {
  const assignments = walls.map(() => [])
  if (!doors || doors.length === 0) return assignments

  for (const door of doors) {
    let bestIdx = -1
    let bestDist = Infinity

    for (let wi = 0; wi < walls.length; wi++) {
      const wall = walls[wi]
      const dx = wall.x2 - wall.x1
      const dy = wall.y2 - wall.y1
      const lenSq = dx * dx + dy * dy
      if (lenSq === 0) continue

      // Project door center onto the wall line — generous t range to catch
      // doors near corners where endpoint snapping shifted things
      const t = ((door.x - wall.x1) * dx + (door.y - wall.y1) * dy) / lenSq
      if (t < -0.1 || t > 1.1) continue

      // Perpendicular distance
      const projX = wall.x1 + t * dx
      const projY = wall.y1 + t * dy
      const dist = Math.hypot(door.x - projX, door.y - projY)

      if (dist < bestDist) {
        bestDist = dist
        bestIdx = wi
      }
    }

    // Only assign if the door is reasonably close to a wall
    const maxDist = Math.max(25, (walls[0]?.length || 50) * 0.4)
    if (bestIdx >= 0 && bestDist < maxDist) {
      assignments[bestIdx].push(door)
    }
  }

  return assignments
}

/**
 * For doors that lie BETWEEN two wall segments (not within any single wall),
 * compute endpoint trims. Each unassigned door is matched to the two nearest
 * wall endpoints. Those endpoints are pulled inward by half the door width to
 * create a visible gap.
 *
 * Returns an array parallel to `walls` where each entry is either null (no trim)
 * or an object with optional x1/y1/x2/y2 overrides for that wall's endpoints.
 */
function trimWallsForBetweenDoors(walls, unassignedDoors) {
  const trims = walls.map(() => null)
  if (!unassignedDoors || unassignedDoors.length === 0) return trims

  for (const door of unassignedDoors) {
    // Find the two closest wall endpoints to the door center
    const candidates = []
    for (let wi = 0; wi < walls.length; wi++) {
      const wall = walls[wi]
      const d1 = Math.hypot(door.x - wall.x1, door.y - wall.y1)
      const d2 = Math.hypot(door.x - wall.x2, door.y - wall.y2)
      candidates.push({ wi, end: '1', dist: d1, x: wall.x1, y: wall.y1 })
      candidates.push({ wi, end: '2', dist: d2, x: wall.x2, y: wall.y2 })
    }
    candidates.sort((a, b) => a.dist - b.dist)

    // Take the two closest endpoints (from different walls if possible)
    const best = []
    for (const c of candidates) {
      if (best.length >= 2) break
      // Avoid picking both endpoints of the same wall
      if (best.length === 1 && best[0].wi === c.wi) continue
      best.push(c)
    }

    // Trim each matched endpoint inward along the wall direction
    const halfDoor = door.width * 0.55
    for (const match of best) {
      const wall = walls[match.wi]
      const wdx = wall.x2 - wall.x1
      const wdy = wall.y2 - wall.y1
      const wlen = Math.hypot(wdx, wdy)
      if (wlen === 0) continue

      const ux = wdx / wlen
      const uy = wdy / wlen

      if (!trims[match.wi]) trims[match.wi] = {}

      if (match.end === '2') {
        // Trim the x2,y2 endpoint inward (toward x1,y1)
        trims[match.wi].x2 = wall.x2 - ux * halfDoor
        trims[match.wi].y2 = wall.y2 - uy * halfDoor
      } else {
        // Trim the x1,y1 endpoint inward (toward x2,y2)
        trims[match.wi].x1 = wall.x1 + ux * halfDoor
        trims[match.wi].y1 = wall.y1 + uy * halfDoor
      }
    }
  }

  return trims
}

/**
 * Split a wall segment into fragments, leaving gaps where doors are.
 * Each door's center position and width define the gap to cut from the wall.
 * Returns an array of wall-like objects { x1, y1, x2, y2 } for the remaining
 * solid portions.
 */
function splitWallAroundDoors(wall, doors, scale) {
  const dx = wall.x2 - wall.x1
  const dy = wall.y2 - wall.y1
  const wallLen = Math.hypot(dx, dy)
  if (wallLen === 0) return []

  const ux = dx / wallLen
  const uy = dy / wallLen

  // Project each door onto the wall to get cut intervals (as t in [0,1])
  const cuts = []
  for (const door of doors) {
    const t = ((door.x - wall.x1) * ux + (door.y - wall.y1) * uy) / wallLen
    const halfW = (door.width * 0.55) / wallLen // slightly wider cut for clearance
    cuts.push({ lo: Math.max(0, t - halfW), hi: Math.min(1, t + halfW) })
  }

  // Sort cuts by start position and merge overlapping intervals
  cuts.sort((a, b) => a.lo - b.lo)
  const merged = []
  for (const c of cuts) {
    if (merged.length > 0 && c.lo <= merged[merged.length - 1].hi) {
      merged[merged.length - 1].hi = Math.max(merged[merged.length - 1].hi, c.hi)
    } else {
      merged.push({ lo: c.lo, hi: c.hi })
    }
  }

  // Build fragments from the remaining solid portions
  const fragments = []
  let cursor = 0
  for (const cut of merged) {
    if (cut.lo > cursor + 0.01) {
      fragments.push({
        x1: wall.x1 + ux * wallLen * cursor,
        y1: wall.y1 + uy * wallLen * cursor,
        x2: wall.x1 + ux * wallLen * cut.lo,
        y2: wall.y1 + uy * wallLen * cut.lo,
      })
    }
    cursor = cut.hi
  }
  if (cursor < 0.99) {
    fragments.push({
      x1: wall.x1 + ux * wallLen * cursor,
      y1: wall.y1 + uy * wallLen * cursor,
      x2: wall.x2,
      y2: wall.y2,
    })
  }

  return fragments
}

function disposeGroup(group) {
  group.traverse((child) => {
    if (child.isMesh) {
      child.geometry?.dispose()
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose())
      } else {
        child.material?.dispose()
      }
    }
  })
}

/**
 * Fit camera to floor plan bounds.
 */
export function fitCameraToFloorPlan(camera, controls, group) {
  const bounds = group.userData.bounds
  if (!bounds || bounds.isEmpty()) return

  const center = new THREE.Vector3()
  const size = new THREE.Vector3()
  bounds.getCenter(center)
  bounds.getSize(size)

  const maxDim = Math.max(size.x, size.y, size.z)
  const distance = maxDim * 1.8

  camera.position.set(
    center.x + distance * 0.7,
    distance * 0.55,
    center.z + distance * 0.7,
  )
  controls.target.copy(center)
  controls.update()
}
