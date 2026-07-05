# AI-Powered 2D to 3D Floor Plan Generator

Aplikasi web untuk mengubah denah rumah 2D (gambar garis hitam putih) menjadi model rumah 3D interaktif — dirancang untuk industri properti dan arsitektur.

## Fitur

- **Unggah denah 2D** — drag & drop atau pilih file (PNG, JPG, WebP)
- **Pemrosesan gambar** — OpenCV.js (Hough Lines, Canny, morfologi) dengan fallback Canvas client-side
- **Deteksi otomatis** — dinding (garis hitam), pintu & jendela (celah pada dinding)
- **Rendering 3D instan** — Three.js: ekstrusi dinding, placeholder pintu & jendela
- **Tur virtual** — kamera Orbit + mode Walkthrough (first-person, WASD)
- **Kustomisasi** — slider tinggi & ketebalan dinding
- **UI dark mode** — layout split-screen profesional

## Tech Stack

| Layer | Teknologi |
|-------|-----------|
| Frontend | React 19 + Vite |
| Styling | Tailwind CSS v4 |
| 3D | Three.js |
| Vision | OpenCV.js (CDN) + Canvas fallback |

## Struktur Proyek

```
src/
├── App.jsx
├── main.jsx
├── index.css
├── components/
│   ├── Layout/DashboardLayout.jsx
│   ├── Upload/FloorPlanUpload.jsx
│   ├── Controls/CustomizationPanel.jsx
│   ├── Loading/TransformLoading.jsx
│   └── Scene3D/Scene3DViewport.jsx
├── hooks/
│   └── useFloorPlanProcessor.js
├── lib/
│   ├── imageProcessing/
│   │   ├── opencvLoader.js
│   │   └── floorPlanDetector.js
│   └── three/
│       ├── buildFloorPlan3D.js
│       └── sceneManager.js
└── utils/
    └── constants.js
```

## Menjalankan

```bash
npm install
npm run dev
```

Buka http://localhost:5173

## Build Production

```bash
npm run build
npm run preview
```

## Tips Denah Terbaik

1. Gambar garis **hitam** di latar **putih**
2. Resolusi minimal 800×800 px
3. Hindari bayangan, gradien, atau watermark
4. Celah kecil pada garis dinding akan dideteksi sebagai pintu

## Lisensi

MIT
