import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'
import { buildFloorPlan3D, fitCameraToFloorPlan } from './buildFloorPlan3D.js'

const MARKER_COLOR = 0x38bdf8
const MARKER_GLOW_COLOR = 0x0ea5e9

/**
 * Manages Three.js renderer, scene, cameras, and controls.
 */
export class SceneManager {
  constructor(container) {
    this.container = container
    this.width = Math.max(container.clientWidth, 320)
    this.height = Math.max(container.clientHeight, 420)

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0a0e17)
    this.scene.fog = new THREE.Fog(0x0a0e17, 25, 80)

    this.camera = new THREE.PerspectiveCamera(
      55,
      this.width / this.height,
      0.1,
      200,
    )
    this.camera.position.set(8, 6, 8)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setSize(this.width, this.height)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    container.appendChild(this.renderer.domElement)

    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement)
    this.orbitControls.enableDamping = true
    this.orbitControls.dampingFactor = 0.06
    this.orbitControls.maxPolarAngle = Math.PI / 2 - 0.05
    this.orbitControls.minDistance = 2
    this.orbitControls.maxDistance = 60

    this.fpsControls = new PointerLockControls(this.camera, this.renderer.domElement)
    this.fpsVelocity = new THREE.Vector3()
    this.fpsDirection = new THREE.Vector3()
    this.fpsMove = { forward: false, backward: false, left: false, right: false }
    this.fpsSpeed = 12
    this.fpsEnabled = false
    this.clock = new THREE.Clock()

    // Placing mode: user clicks floor to set walkthrough start position
    this.placingMode = false
    this.raycaster = new THREE.Raycaster()
    this.mouse = new THREE.Vector2()
    this.spawnMarker = null
    this.spawnPosition = null
    this._onPlacingClick = null
    this._onPlacingMove = null
    this._onSpawnConfirmed = null

    this.floorPlanGroup = new THREE.Group()
    this.scene.add(this.floorPlanGroup)

    this._setupLights()
    this._setupHelpers()
    this._bindEvents()
    this.resizeObserver = new ResizeObserver(() => this._onResize())
    this.resizeObserver.observe(container)
    this._animate = this._animate.bind(this)
    this._animationId = requestAnimationFrame(this._animate)
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(0x404060, 0.6)
    this.scene.add(ambient)

    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.5)
    this.scene.add(hemi)

    const sun = new THREE.DirectionalLight(0xfff5e6, 1.2)
    sun.position.set(12, 18, 8)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.near = 0.5
    sun.shadow.camera.far = 50
    sun.shadow.camera.left = -20
    sun.shadow.camera.right = 20
    sun.shadow.camera.top = 20
    sun.shadow.camera.bottom = -20
    this.scene.add(sun)

    const fill = new THREE.DirectionalLight(0x38bdf8, 0.35)
    fill.position.set(-8, 6, -6)
    this.scene.add(fill)
  }

  _setupHelpers() {
    const axes = new THREE.AxesHelper(2)
    axes.visible = false
    this.scene.add(axes)
  }

  _bindEvents() {
    this._onResize = () => {
      this.width = Math.max(this.container.clientWidth, 320)
      this.height = Math.max(this.container.clientHeight, 420)
      this.camera.aspect = this.width / this.height
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(this.width, this.height)
    }
    window.addEventListener('resize', this._onResize)

    this._onKeyDown = (e) => {
      if (!this.fpsEnabled) return
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.fpsMove.forward = true
          break
        case 'KeyS':
        case 'ArrowDown':
          this.fpsMove.backward = true
          break
        case 'KeyA':
        case 'ArrowLeft':
          this.fpsMove.left = true
          break
        case 'KeyD':
        case 'ArrowRight':
          this.fpsMove.right = true
          break
        default:
          break
      }
    }

    this._onKeyUp = (e) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.fpsMove.forward = false
          break
        case 'KeyS':
        case 'ArrowDown':
          this.fpsMove.backward = false
          break
        case 'KeyA':
        case 'ArrowLeft':
          this.fpsMove.left = false
          break
        case 'KeyD':
        case 'ArrowRight':
          this.fpsMove.right = false
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', this._onKeyDown)
    window.addEventListener('keyup', this._onKeyUp)
  }

  setFloorPlanData(data, options) {
    buildFloorPlan3D(this.floorPlanGroup, data, options)
    this._onResize()
    fitCameraToFloorPlan(this.camera, this.orbitControls, this.floorPlanGroup)
  }

  setCameraMode(mode) {
    if (mode === 'placing') {
      this.fpsEnabled = false
      this.placingMode = true
      this.orbitControls.enabled = true
      if (this.fpsControls.isLocked) this.fpsControls.unlock()
      this._removeSpawnMarker()
      this._createSpawnMarker()
      this._enablePlacingListeners()
      this.renderer.domElement.style.cursor = 'crosshair'
    } else if (mode === 'fps') {
      this.placingMode = false
      this._disablePlacingListeners()
      this.renderer.domElement.style.cursor = ''
      this.fpsEnabled = true
      this.orbitControls.enabled = false
      if (this.spawnPosition) {
        this.camera.position.set(
          this.spawnPosition.x,
          1.6,
          this.spawnPosition.z,
        )
      }
      this._removeSpawnMarker()
      this.fpsControls.lock()
    } else {
      // orbit
      this.placingMode = false
      this.fpsEnabled = false
      this._disablePlacingListeners()
      this.renderer.domElement.style.cursor = ''
      this.orbitControls.enabled = true
      if (this.fpsControls.isLocked) this.fpsControls.unlock()
      this._removeSpawnMarker()
    }
  }

  getCameraMode() {
    if (this.placingMode) return 'placing'
    return this.fpsEnabled ? 'fps' : 'orbit'
  }

  // --- Spawn marker (glowing ring + pillar on the floor) ---

  _createSpawnMarker() {
    this.spawnMarker = new THREE.Group()
    this.spawnMarker.visible = false

    const ringGeo = new THREE.RingGeometry(0.25, 0.35, 32)
    const ringMat = new THREE.MeshBasicMaterial({
      color: MARKER_COLOR,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.05
    this.spawnMarker.add(ring)

    const glowGeo = new THREE.CircleGeometry(0.5, 32)
    const glowMat = new THREE.MeshBasicMaterial({
      color: MARKER_GLOW_COLOR,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
    })
    const glow = new THREE.Mesh(glowGeo, glowMat)
    glow.rotation.x = -Math.PI / 2
    glow.position.y = 0.04
    this.spawnMarker.add(glow)

    const pillarGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.0, 8)
    const pillarMat = new THREE.MeshBasicMaterial({
      color: MARKER_COLOR,
      transparent: true,
      opacity: 0.5,
    })
    const pillar = new THREE.Mesh(pillarGeo, pillarMat)
    pillar.position.y = 1.0
    this.spawnMarker.add(pillar)

    const headGeo = new THREE.SphereGeometry(0.12, 12, 12)
    const headMat = new THREE.MeshBasicMaterial({
      color: MARKER_COLOR,
      transparent: true,
      opacity: 0.7,
    })
    const head = new THREE.Mesh(headGeo, headMat)
    head.position.y = 1.6
    this.spawnMarker.add(head)

    this.scene.add(this.spawnMarker)
  }

  _removeSpawnMarker() {
    if (this.spawnMarker) {
      this.spawnMarker.traverse((child) => {
        if (child.isMesh) {
          child.geometry?.dispose()
          child.material?.dispose()
        }
      })
      this.scene.remove(this.spawnMarker)
      this.spawnMarker = null
    }
    this.spawnPosition = null
  }

  // --- Placing mode listeners ---

  _enablePlacingListeners() {
    this._disablePlacingListeners()

    this._onPlacingMove = (e) => {
      const rect = this.renderer.domElement.getBoundingClientRect()
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

      this.raycaster.setFromCamera(this.mouse, this.camera)
      const hits = this.raycaster.intersectObjects(
        this.floorPlanGroup.children, true,
      )
      const floorHit = hits.find((h) => {
        if (!h.face) return false
        const normal = h.face.normal.clone()
        h.object.localToWorld(normal.add(h.object.position)).sub(h.object.position)
        return Math.abs(normal.y) > 0.5
      }) || hits[0]

      if (floorHit && this.spawnMarker) {
        this.spawnMarker.visible = true
        this.spawnMarker.position.set(floorHit.point.x, 0, floorHit.point.z)
      }
    }

    this._onPlacingClick = (e) => {
      if (e.button !== 0) return
      const rect = this.renderer.domElement.getBoundingClientRect()
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

      this.raycaster.setFromCamera(this.mouse, this.camera)
      const hits = this.raycaster.intersectObjects(
        this.floorPlanGroup.children, true,
      )
      const floorHit = hits.find((h) => {
        if (!h.face) return false
        const normal = h.face.normal.clone()
        h.object.localToWorld(normal.add(h.object.position)).sub(h.object.position)
        return Math.abs(normal.y) > 0.5
      }) || hits[0]

      if (floorHit) {
        this.spawnPosition = {
          x: floorHit.point.x,
          z: floorHit.point.z,
        }
        if (this._onSpawnConfirmed) this._onSpawnConfirmed()
      }
    }

    this.renderer.domElement.addEventListener('mousemove', this._onPlacingMove)
    this.renderer.domElement.addEventListener('click', this._onPlacingClick)
  }

  _disablePlacingListeners() {
    if (this._onPlacingMove) {
      this.renderer.domElement.removeEventListener('mousemove', this._onPlacingMove)
      this._onPlacingMove = null
    }
    if (this._onPlacingClick) {
      this.renderer.domElement.removeEventListener('click', this._onPlacingClick)
      this._onPlacingClick = null
    }
  }

  /**
   * Register a callback for when the user confirms a spawn position.
   */
  onSpawnConfirmed(cb) {
    this._onSpawnConfirmed = cb
  }

  _updateFps(delta) {
    if (!this.fpsControls.isLocked) return

    this.fpsVelocity.x -= this.fpsVelocity.x * 12 * delta
    this.fpsVelocity.z -= this.fpsVelocity.z * 12 * delta

    this.fpsDirection.z = Number(this.fpsMove.forward) - Number(this.fpsMove.backward)
    this.fpsDirection.x = Number(this.fpsMove.right) - Number(this.fpsMove.left)
    this.fpsDirection.normalize()

    if (this.fpsMove.forward || this.fpsMove.backward) {
      this.fpsVelocity.z -= this.fpsDirection.z * this.fpsSpeed * delta
    }
    if (this.fpsMove.left || this.fpsMove.right) {
      this.fpsVelocity.x -= this.fpsDirection.x * this.fpsSpeed * delta
    }

    this.fpsControls.moveRight(-this.fpsVelocity.x * delta)
    this.fpsControls.moveForward(-this.fpsVelocity.z * delta)

    const pos = this.camera.position
    pos.y = Math.max(1.6, Math.min(pos.y, 3.5))
  }

  _updateSpawnMarker() {
    if (!this.spawnMarker || !this.spawnMarker.visible) return
    const t = performance.now() * 0.003
    const scale = 1 + Math.sin(t) * 0.15
    this.spawnMarker.scale.setScalar(scale)
  }

  _animate() {
    this._animationId = requestAnimationFrame(this._animate)
    const delta = this.clock.getDelta()

    if (this.fpsEnabled) {
      this._updateFps(delta)
    } else {
      this.orbitControls.update()
    }
    this._updateSpawnMarker()

    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this._animationId)
    this.resizeObserver?.disconnect()
    window.removeEventListener('resize', this._onResize)
    window.removeEventListener('keydown', this._onKeyDown)
    window.removeEventListener('keyup', this._onKeyUp)
    this._disablePlacingListeners()
    this._removeSpawnMarker()
    this.orbitControls.dispose()
    this.fpsControls.dispose()
    this.renderer.dispose()
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement)
    }
  }
}
