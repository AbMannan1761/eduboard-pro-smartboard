# 🎓 EduBoard Pro — Interactive SmartBoard & Lecture Recording Studio

**EduBoard Pro** is a modern, interactive digital whiteboard and lecture-recording SaaS designed for educators, tutors, and online academies. It combines smooth canvas drawing, PDF slide annotation, QR-based session sharing, real-time peer-to-peer collaboration, and lecture export in a fast browser-based studio.

- **Live Deployment:** https://eduboard-pro-smartboard.vercel.app
- **GitHub Repository:** https://github.com/AbMannan1761/eduboard-pro-smartboard

---

## 🛠️ Main Technologies Used

- **Frontend & UI:** React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Build & Tooling:** Vite 8, Oxlint
- **Real-Time & Collaboration:** PeerJS (WebRTC), MQTT (`mqtt`)
- **Document & Media Export:** `pdfjs-dist` (PDF rendering), `jspdf` (PDF export), `qrcode` (session QR sharing)
- **Deployment:** Vercel

### Why These Technologies Were Chosen
- **React 19 + TypeScript:** Ensures predictable state management for complex canvas tools, undo/redo stacks, and multi-page slide navigation with compile-time type safety.
- **Tailwind CSS v4 + Vite 8:** Delivers ultra-fast HMR during development and minimal CSS/JS bundles in production.
- **PeerJS & MQTT:** Enables low-latency peer-to-peer streaming and lightweight real-time board synchronization without heavy backend infrastructure.
- **PDF.js + jsPDF:** Lets instructors import multi-page PDF lecture slides directly onto the canvas and export annotated boards back to PDF offline in the browser.

---

## ✨ Main Features

- **Interactive Digital Canvas:** Multi-tool drawing (pen, highlighter, shapes, text, eraser) with responsive pointer support.
- **PDF Slide Import & Annotation:** Load PDFs via `pdfjs-dist`, annotate directly over slides, and export annotated notes as PDF (`jspdf`).
- **Lecture Recording Studio:** Record screen/canvas and audio sessions directly in the browser for asynchronous student review.
- **Real-Time Sync & QR Join:** Share live classroom sessions via generated QR codes (`qrcode`) with PeerJS WebRTC & MQTT messaging.
- **Multi-Page Board Management:** Organize lectures across pages with fast switching and clean studio controls.

---

## 📦 Dependencies

### Production Dependencies
- `react` (`^19.3.1`), `react-dom` (`^19.3.1`) — UI library
- `lucide-react` (`^1.91.0`) — Crisp vector icons
- `peerjs` (`^1.5.5`) — WebRTC peer-to-peer connections
- `mqtt` (`^5.17.0`) — Lightweight real-time pub/sub messaging
- `pdfjs-dist` (`^6.5.438`) — Client-side PDF parsing and rendering
- `jspdf` (`^4.2.1`) — Client-side PDF generation and export
- `qrcode` (`^1.5.4`) — QR code generation for instant session sharing

### Development Dependencies
- `vite`, `@vitejs/plugin-react`, `typescript`, `@tailwindcss/vite`, `tailwindcss`, `oxlint`, `@types/react`, `@types/react-dom`, `@types/node`, `@types/qrcode`

---

## 🚀 How to Run Locally

1. **Clone the repository:**
   ```bash
   git clone https://github.com/AbMannan1761/eduboard-pro-smartboard.git
   cd eduboard-pro-smartboard
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Build for production:**
   ```bash
   npm run build
   npm run preview
   ```

---

## 🧩 Challenges Faced & Solved

- **Challenge 1 — Smooth High-DPI Canvas & PDF Rendering:** Rendering high-resolution PDF pages underneath live vector strokes without lag or blurriness on Retina/HiDPI screens.
  - **Solution:** Scaled canvas backing stores by `window.devicePixelRatio` and separated PDF background rendering from active annotation layers.
- **Challenge 2 — Real-Time Board State Sync:** Keeping drawing events and page changes synchronized across connected devices with minimal bandwidth.
  - **Solution:** Combined lightweight MQTT topic messages for control/stroke events with PeerJS WebRTC channels for media streams.
- **Challenge 3 — Exporting Annotated Multi-Page Lectures:** Preserving both the underlying PDF slide and user annotations cleanly into a downloadable PDF.
  - **Solution:** Composited each board page onto an offscreen canvas and stitched pages sequentially using `jspdf`.

---

## 🔗 Relevant Links

- **Live App:** https://eduboard-pro-smartboard.vercel.app
- **GitHub Repository:** https://github.com/AbMannan1761/eduboard-pro-smartboard
