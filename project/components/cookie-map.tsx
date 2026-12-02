'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RotateCcw } from 'lucide-react'
import { regionOf, type DiaryEntry } from '@/lib/diary'
import { cn } from '@/lib/utils'

type CookieMapProps = {
  entries: DiaryEntry[]
  activeEntry?: DiaryEntry
  hopKey: string
  hasSelectedCard: boolean
  onSelectEntry: (id: string) => void
}

type CityConfig = {
  key: string
  label: string
  // 精准对应原画 dessert-map.png 上的 3D 坐标 [x, z]
  pos: [number, number]
  radius: number
  forkColor: number
}

const CITIES: CityConfig[] = [
  { key: '广州', label: '🍓 广州', pos: [-0.15, -1.65], radius: 1.05, forkColor: 0xf43f5e },
  { key: '佛山', label: '🍮 佛山顺德', pos: [-1.75, -0.25], radius: 0.95, forkColor: 0xd97706 },
  { key: '深圳', label: '🫐 深圳', pos: [1.15, 1.05], radius: 1.05, forkColor: 0x2563eb },
  { key: '珠海', label: '🍑 珠海 · 东澳岛', pos: [-0.65, 1.45], radius: 1.15, forkColor: 0xfb7185 },
  { key: '汕头', label: '🍵 汕头 · 南澳岛', pos: [1.85, -0.65], radius: 1.15, forkColor: 0x16a34a },
]

export function CookieMap({ entries, activeEntry, hasSelectedCard, onSelectEntry }: CookieMapProps) {
  const mountRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const [labelsPos, setLabelsPos] = useState<Record<string, { x: number; y: number; visible: boolean }>>({})

  const activeRegion = activeEntry ? regionOf(activeEntry.place) : null
  const activeRegionRef = useRef<string | null>(activeRegion)
  const hoveredRef = useRef<string | null>(hoveredKey)
  const isHomeRef = useRef<boolean>(Boolean(activeEntry?.isHome))

  useEffect(() => {
    activeRegionRef.current = activeRegion
    isHomeRef.current = Boolean(activeEntry?.isHome)
  }, [activeRegion, activeEntry?.isHome])

  useEffect(() => {
    hoveredRef.current = hoveredKey
  }, [hoveredKey])

  const visitedRegions = useMemo(() => {
    const map = new Map<string, string>()
    for (const e of entries) map.set(regionOf(e.place), e.id)
    return map
  }, [entries])

  const visitedRef = useRef(visitedRegions)
  useEffect(() => {
    visitedRef.current = visitedRegions
  }, [visitedRegions])

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, container.clientWidth / container.clientHeight, 0.1, 100)
    camera.position.set(0, 6.4, 6.8)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.maxPolarAngle = Math.PI / 2.3
    controls.minPolarAngle = 0.2
    controls.minDistance = 5.2
    controls.maxDistance = 12
    controls.enablePan = false
    controlsRef.current = controls

    // 温暖午后斜阳三点布光
    scene.add(new THREE.AmbientLight(0xfff8eb, 1.85))
    const sunLight = new THREE.DirectionalLight(0xffe9c4, 1.35)
    sunLight.position.set(-4.5, 8.5, 4.5)
    sunLight.castShadow = true
    sunLight.shadow.mapSize.set(1024, 1024)
    sunLight.shadow.bias = -0.0005
    scene.add(sunLight)

                // 1. 营造原画同款“午后斜阳法式木桌与光影窗棂”背景氛围
    const tableCanvas = document.createElement('canvas')
    tableCanvas.width = 512
    tableCanvas.height = 512
    const tCtx = tableCanvas.getContext('2d')!
    const bgGrad = tCtx.createLinearGradient(0, 0, 512, 512)
    bgGrad.addColorStop(0, '#f8ebd2')
    bgGrad.addColorStop(0.5, '#f4e2c2')
    bgGrad.addColorStop(1, '#ebd2a8')
    tCtx.fillStyle = bgGrad
    tCtx.fillRect(0, 0, 512, 512)
    // 斜阳窗户暖光束
    tCtx.save()
    tCtx.rotate(-0.42)
    tCtx.fillStyle = 'rgba(255, 250, 235, 0.45)'
    tCtx.fillRect(-120, 60, 760, 75)
    tCtx.fillRect(-120, 185, 760, 95)
    tCtx.fillRect(-120, 330, 760, 65)
    tCtx.restore()
    const tableTex = new THREE.CanvasTexture(tableCanvas)
    tableTex.colorSpace = THREE.SRGBColorSpace
    const tableMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.85 }),
    )
    tableMesh.rotation.x = -Math.PI / 2
    tableMesh.position.y = -0.18
    tableMesh.receiveShadow = true
    scene.add(tableMesh)

    // 2. 高密度 3D 浮雕艺术画板（160x160 细分网格，直接贴上你的宫崎骏水彩原画并立体凸起）
    const PLANE_SIZE = 6.6
    const SEGMENTS = 160
    const reliefGeo = new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE, SEGMENTS, SEGMENTS)
    reliefGeo.rotateX(-Math.PI / 2)

    const baseHeights = new Float32Array((SEGMENTS + 1) * (SEGMENTS + 1))
    const posAttr = reliefGeo.attributes.position as THREE.BufferAttribute

    const loader = new THREE.TextureLoader()
    loader.load('/dessert-map.png', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
      reliefMat.map = tex
      reliefMat.bumpMap = tex
      reliefMat.needsUpdate = true

      // 读取原图像素，自动生成真实 3D 浮雕高度（瓷盘边缘与 5 款甜品立体凸起）
      const img = tex.image as HTMLImageElement
      const c = document.createElement('canvas')
      c.width = SEGMENTS + 1
      c.height = SEGMENTS + 1
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0, c.width, c.height)
      const data = ctx.getImageData(0, 0, c.width, c.height).data

      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i)
        const vz = posAttr.getZ(i)
        const distFromCenter = Math.hypot(vx, vz)
        const idx = i * 4
        const r = data[idx] / 255
        const g = data[idx + 1] / 255
        const b = data[idx + 2] / 255
        const sat = Math.max(r, g, b) - Math.min(r, g, b)
        const luma = 0.299 * r + 0.587 * g + 0.114 * b

        // 瓷盘立体厚度 + 甜品高饱和度区域真实 3D 拔高
        let h = distFromCenter < 3.05 ? 0.14 + Math.max(0, (3.05 - distFromCenter) * 0.02) : 0
        if (distFromCenter < 2.75) {
          h += sat * 0.42 + (1 - luma) * 0.12
        }
        baseHeights[i] = h
        posAttr.setY(i, h)
      }
      posAttr.needsUpdate = true
      reliefGeo.computeVertexNormals()
    })

    const reliefMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.02,
      bumpScale: 0.06,
    })
    const reliefMesh = new THREE.Mesh(reliefGeo, reliefMat)
    reliefMesh.castShadow = true
    reliefMesh.receiveShadow = true
    scene.add(reliefMesh)

    // 3. 3D 定制甜品餐叉与回家指示器
    const pinGroup = new THREE.Group()
    const forkMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.25, metalness: 0.35 })
    const forkShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.95, 16), forkMat)
    forkShaft.position.y = 0.65
    const forkHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), forkMat)
    forkHead.position.y = 1.18
    pinGroup.add(forkShaft, forkHead)
    pinGroup.visible = false
    scene.add(pinGroup)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()

    const findCityAtPoint = (pt: THREE.Vector3) => {
      for (const cfg of CITIES) {
        if (Math.hypot(pt.x - cfg.pos[0], pt.z - cfg.pos[1]) <= cfg.radius) return cfg.key
      }
      return null
    }

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    }

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e)
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObject(reliefMesh, false)
      const key = hits[0] ? findCityAtPoint(hits[0].point) : null
      setHoveredKey(key)
      renderer.domElement.style.cursor = key ? 'pointer' : 'grab'
    }

    const onClick = (e: PointerEvent) => {
      updatePointer(e)
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObject(reliefMesh, false)
      const key = hits[0] ? findCityAtPoint(hits[0].point) : null
      if (key) {
        const entryId = visitedRef.current.get(key)
        if (entryId) onSelectEntry(entryId)
      }
    }

    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('click', onClick)

    const onResize = () => {
      if (!container) return
      camera.aspect = container.clientWidth / container.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(container.clientWidth, container.clientHeight)
    }
    window.addEventListener('resize', onResize)

    let frameId = 0
    const clock = new THREE.Clock()
    const hoverLift = new Record<string, number>({})

    const animate = () => {
      frameId = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()
      controls.update()

      let dirty = false
      for (const cfg of CITIES) {
        const isRaised = hoveredRef.current === cfg.key || activeRegionRef.current === cfg.key
        const target = isRaised ? 0.34 : 0
        const cur = hoverLift[cfg.key] ?? 0
        if (Math.abs(target - cur) > 0.002) {
          hoverLift[cfg.key] = cur + (target - cur) * 0.14
          dirty = true
        }
      }

      if (dirty) {
        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i)
          const vz = posAttr.getZ(i)
          let extra = 0
          for (const cfg of CITIES) {
            const lift = hoverLift[cfg.key] ?? 0
            if (lift > 0.001) {
              const d = Math.hypot(vx - cfg.pos[0], vz - cfg.pos[1])
              if (d < cfg.radius) {
                extra += lift * Math.cos((d / cfg.radius) * (Math.PI / 2))
              }
            }
          }
          posAttr.setY(i, baseHeights[i] + extra)
        }
        posAttr.needsUpdate = true
        reliefGeo.computeVertexNormals()
      }

      const nextLabels: Record<string, { x: number; y: number; visible: boolean }> = {}
      for (const cfg of CITIES) {
        const lift = hoverLift[cfg.key] ?? 0
        const worldPos = new THREE.Vector3(cfg.pos[0], 0.32 + lift, cfg.pos[1] + 0.65)
        worldPos.project(camera)
        nextLabels[cfg.key] = {
          x: (worldPos.x * 0.5 + 0.5) * container.clientWidth,
          y: (-worldPos.y * 0.5 + 0.5) * container.clientHeight,
          visible: worldPos.z < 1,
        }
      }

      const activeKey = activeRegionRef.current
      if (activeKey) {
        const cfg = CITIES.find((c) => c.key === activeKey)
        if (cfg) {
          const lift = hoverLift[cfg.key] ?? 0
          pinGroup.visible = true
          pinGroup.position.x += (cfg.pos[0] - pinGroup.position.x) * 0.16
          pinGroup.position.z += (cfg.pos[1] - pinGroup.position.z) * 0.16
          pinGroup.position.y = 0.42 + lift + Math.sin(t * 4) * 0.04
          forkMat.color.setHex(isHomeRef.current ? 0xf97316 : cfg.forkColor)
        }
      } else {
        pinGroup.visible = false
      }

      setLabelsPos(nextLabels)
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', onResize)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('click', onClick)
      renderer.dispose()
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement)
    }
  }, [onSelectEntry])

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 6.4, 6.8)
      controlsRef.current.target.set(0, 0, 0)
      controlsRef.current.update()
    }
  }

  return (
    <div className="relative h-full w-full select-none overflow-hidden rounded-[2rem]">
      <div ref={mountRef} className="h-full w-full" aria-label="3D 浮雕手绘甜品舞台" />
      {CITIES.map((cfg) => {
        const pos = labelsPos[cfg.key]
        if (!pos || !pos.visible) return null
        const entryId = visitedRegions.get(cfg.key)
        const isRaised = hoveredKey === cfg.key || (hasSelectedCard && activeRegion === cfg.key)
        return (
          <button
            key={cfg.key}
            type="button"
            onMouseEnter={() => setHoveredKey(cfg.key)}
            onMouseLeave={() => setHoveredKey(null)}
            onClick={entryId ? () => onSelectEntry(entryId) : undefined}
            style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
            className={cn(
              'pointer-events-auto absolute z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-3 py-0.5 font-display text-xs shadow-md transition-colors',
              isRaised ? 'strawberry-icing text-white' : 'icing text-choco opacity-95',
              entryId ? 'cursor-pointer' : 'cursor-default',
            )}
          >
            {cfg.label}
          </button>
        )
      })}
      <div className="absolute bottom-3 left-3 flex flex-col gap-2">
        <button type="button" onClick={resetCamera} aria-label="重置3D视角" title="重置 3D 视角" className="cookie cookie-press flex size-8 items-center justify-center rounded-full text-choco">
