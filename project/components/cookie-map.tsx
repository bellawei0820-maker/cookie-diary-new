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
  pos: [number, number]
  forkColor: number
}

const CITIES: CityConfig[] = [
  { key: '广州', label: '🍓 广州', pos: [0, -1.75], forkColor: 0xf43f5e },
  { key: '佛山', label: '🍮 佛山顺德', pos: [-1.85, -0.25], forkColor: 0xd97706 },
  { key: '深圳', label: '🫐 深圳', pos: [1.35, 1.15], forkColor: 0x2563eb },
  { key: '珠海', label: '🍑 珠海 · 东澳岛', pos: [-0.85, 1.55], forkColor: 0xfb7185 },
  { key: '汕头', label: '🍵 汕头 · 南澳岛', pos: [1.85, -0.75], forkColor: 0x16a34a },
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
    const camera = new THREE.PerspectiveCamera(36, container.clientWidth / container.clientHeight, 0.1, 100)
    camera.position.set(0, 6.8, 7.6)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.maxPolarAngle = Math.PI / 2.25
    controls.minPolarAngle = 0.25
    controls.minDistance = 5.5
    controls.maxDistance = 14
    controls.enablePan = false
    controlsRef.current = controls

    scene.add(new THREE.AmbientLight(0xfff5e4, 1.35))
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.65)
    sun.position.set(4.5, 9, 5.5)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.bias = -0.0005
    scene.add(sun)

    const rim = new THREE.DirectionalLight(0xffd6e0, 0.65)
    rim.position.set(-5, 4, -4)
    scene.add(rim)

    // 1. 3D 法式雕花白瓷金边托盘
    const plateGroup = new THREE.Group()
    const plateBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.85, 3.35, 0.22, 64),
      new THREE.MeshStandardMaterial({ color: 0xfffcf5, roughness: 0.25, metalness: 0.05 }),
    )
    plateBase.position.y = -0.11
    plateBase.receiveShadow = true
    plateGroup.add(plateBase)

    const goldRim = new THREE.Mesh(
      new THREE.TorusGeometry(3.72, 0.045, 16, 64),
      new THREE.MeshStandardMaterial({ color: 0xe2b866, roughness: 0.3, metalness: 0.65 }),
    )
    goldRim.rotation.x = Math.PI / 2
    goldRim.position.y = 0.01
    plateGroup.add(goldRim)

    const innerRim = new THREE.Mesh(
      new THREE.TorusGeometry(3.32, 0.025, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xe8cda6, roughness: 0.4 }),
    )
    innerRim.rotation.x = Math.PI / 2
    innerRim.position.y = 0.01
    plateGroup.add(innerRim)
    scene.add(plateGroup)

                const dessertGroups = new Map<string, THREE.Group>()
    const hitMeshes: THREE.Object3D[] = []

    const registerItem = (key: string, group: THREE.Group, x: number, z: number) => {
      group.position.set(x, 0, z)
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true
          obj.receiveShadow = true
          obj.userData.cityKey = key
          hitMeshes.push(obj)
        }
      })
      scene.add(group)
      dessertGroups.set(key, group)
    }

    // 2. 广州：3D 草莓奶油泡芙塔
    const gz = new THREE.Group()
    const puffMat = new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.42 })
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.35 })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 20), puffMat)
      puff.scale.set(1, 0.82, 1)
      puff.position.set(Math.cos(a) * 0.44, 0.25, Math.sin(a) * 0.44)
      gz.add(puff)
      const cream = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), creamMat)
      cream.position.set(Math.cos(a + 0.5) * 0.42, 0.48, Math.sin(a + 0.5) * 0.42)
      gz.add(cream)
    }
    const topPuff = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 20), puffMat)
    topPuff.scale.set(1, 0.85, 1)
    topPuff.position.y = 0.65
    gz.add(topPuff)
    const topCream = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), creamMat)
    topCream.scale.set(1.1, 0.7, 1.1)
    topCream.position.y = 0.94
    gz.add(topCream)
    const berry = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.42, 20),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.28 }),
    )
    berry.rotation.x = Math.PI
    berry.position.y = 1.22
    gz.add(berry)
    const leaf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.02, 0.06, 6),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }),
    )
    leaf.position.y = 1.43
    gz.add(leaf)
    registerItem('广州', gz, 0, -1.75)

    // 3. 佛山顺德：3D 焦糖双皮奶布丁碗
    const fs = new THREE.Group()
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.62, 0.46, 36),
      new THREE.MeshStandardMaterial({ color: 0xfffdf9, roughness: 0.22 }),
    )
    bowl.position.y = 0.23
    fs.add(bowl)
    const pudding = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.56, 0.42, 32),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.25 }),
    )
    pudding.position.y = 0.52
    fs.add(pudding)
    const caramel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.465, 0.47, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.15 }),
    )
    caramel.position.y = 0.74
    fs.add(caramel)
    registerItem('佛山', fs, -1.85, -0.25)

    // 4. 深圳：3D 海盐蓝莓芝士挞
    const sz = new THREE.Group()
    const crust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.72, 0.34, 32),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 }),
    )
    crust.position.y = 0.17
    sz.add(crust)
    const cheese = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 0.06, 32),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.3 }),
    )
    cheese.position.y = 0.34
    sz.add(cheese)
    const bbMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.28 })
    const bbOffsets = [[0, 0], [0.28, 0.12], [-0.26, 0.16], [0.1, -0.28], [-0.22, -0.22], [0.34, -0.18], [-0.04, 0.34]]
    for (const [bx, bz] of bbOffsets) {
      const bb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), bbMat)
      bb.position.set(bx, 0.44, bz)
      sz.add(bb)
    }
    registerItem('深圳', sz, 1.35, 1.15)

    // 5. 珠海 + 东澳岛：3D 白桃奶油杯子蛋糕 + 粉色马卡龙
    const zh = new THREE.Group()
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.64, 0.48, 0.48, 24),
      new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.6 }),
    )
    cup.position.y = 0.24
    zh.add(cup)
    const swirl1 = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.18, 16, 32), new THREE.MeshStandardMaterial({ color: 0xffcdd5, roughness: 0.35 }))
    swirl1.rotation.x = Math.PI / 2
    swirl1.position.y = 0.54
    zh.add(swirl1)
    const swirl2 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffe4e6, roughness: 0.35 }))
    swirl2.position.y = 0.72
    zh.add(swirl2)
    const peach = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.28 }))
    peach.scale.set(1.2, 0.7, 0.8)
    peach.position.set(0.06, 0.96, 0)
    zh.add(peach)
    const macPink1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.35 }))
    macPink1.position.set(0.95, 0.08, 0.35)
    const macPinkFill = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 24), creamMat)
    macPinkFill.position.set(0.95, 0.15, 0.35)
    const macPink2 = macPink1.clone()
    macPink2.position.set(0.95, 0.22, 0.35)
    zh.add(macPink1, macPinkFill, macPink2)
    registerItem('珠海', zh, -0.85, 1.55)

    // 6. 汕头 + 南澳岛：3D 抹茶生椰蛋糕卷 + 绿色马卡龙
    const st = new THREE.Group()
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 1.05, 32),
      new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.55 }),
    )
    roll.rotation.z = Math.PI / 2
    roll.rotation.y = 0.45
    roll.position.y = 0.48
    st.add(roll)
    const rollCream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.07, 28),
      creamMat,
    )
    rollCream.rotation.z = Math.PI / 2
    rollCream.rotation.y = 0.45
    rollCream.position.y = 0.48
    st.add(rollCream)
    const macGreen1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.35 }))
    macGreen1.position.set(0.75, 0.08, 0.65)
    const macGreenFill = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 24), creamMat)
    macGreenFill.position.set(0.75, 0.15, 0.65)
    const macGreen2 = macGreen1.clone()
    macGreen2.position.set(0.75, 0.22, 0.65)
    st.add(macGreen1, macGreenFill, macGreen2)
    registerItem('汕头', st, 1.85, -0.75)

    // 7. 3D 甜品餐叉与回家小房子指示器
    const pinGroup = new THREE.Group()
    const forkMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.25, metalness: 0.4 })
    const forkShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 1.1, 16), forkMat)
    forkShaft.position.y = 0.75
    const forkHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 16), forkMat)
    forkHead.position.y = 1.35
    pinGroup.add(forkShaft, forkHead)
    pinGroup.visible = false
    scene.add(pinGroup)

                const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    }

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e)
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(hitMeshes, false)
      const key = hits[0]?.object.userData.cityKey ?? null
      setHoveredKey(key)
      renderer.domElement.style.cursor = key ? 'pointer' : 'grab'
    }

    const onClick = (e: PointerEvent) => {
      updatePointer(e)
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(hitMeshes, false)
      const key = hits[0]?.object.userData.cityKey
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

    const animate = () => {
      frameId = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()
      controls.update()

      const nextLabels: Record<string, { x: number; y: number; visible: boolean }> = {}

      for (const cfg of CITIES) {
        const group = dessertGroups.get(cfg.key)
        if (!group) continue
        const isRaised = hoveredRef.current === cfg.key || activeRegionRef.current === cfg.key
        const targetY = isRaised ? 0.52 + Math.sin(t * 3.5) * 0.06 : 0
        group.position.y += (targetY - group.position.y) * 0.14
        if (isRaised) group.rotation.y += 0.012
        else group.rotation.y += (0 - group.rotation.y) * 0.1

        const worldPos = new THREE.Vector3(cfg.pos[0], group.position.y + 0.05, cfg.pos[1] + 0.85)
        worldPos.project(camera)
        nextLabels[cfg.key] = {
          x: (worldPos.x * 0.5 + 0.5) * container.clientWidth,
          y: (-worldPos.y * 0.5 + 0.5) * container.clientHeight,
          visible: worldPos.z < 1,
        }
      }

      const activeKey = activeRegionRef.current
      if (activeKey && dessertGroups.has(activeKey)) {
        const targetGroup = dessertGroups.get(activeKey)!
        const cfg = CITIES.find((c) => c.key === activeKey)!
        pinGroup.visible = true
        pinGroup.position.x += (targetGroup.position.x - pinGroup.position.x) * 0.16
        pinGroup.position.z += (targetGroup.position.z - pinGroup.position.z) * 0.16
        pinGroup.position.y = targetGroup.position.y + 1.15 + Math.sin(t * 4) * 0.05
        forkMat.color.setHex(isHomeRef.current ? 0xf97316 : cfg.forkColor)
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
      cameraRef.current.position.set(0, 6.8, 7.6)
      controlsRef.current.target.set(0, 0, 0)
      controlsRef.current.update()
    }
  }

  return (
    <div className="relative h-full w-full select-none overflow-hidden">
      <div ref={mountRef} className="h-full w-full" aria-label="3D 甜品下午茶建模地图" />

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
          <RotateCcw className="size-4" />
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-white/75 px-3 py-1 text-[11px] text-caramel shadow-sm">
        按住拖拽可 360° 旋转 3D 甜品盘 · 滚轮缩放
      </p>
    </div>
  )
}
