# Floor Planner

A browser-based floor planner with a 2D plan editor and 3D views. You can import floor plans from Danish property brochures and estate-agent listings (PDF or image) and turn each one into an editable model.

## Features

- **Plan view:** walls, doors (with swings), windows, sliders and openings, plus rooms with areas, furniture symbols, chain dimensions, a scale bar and a north arrow. Multiple floors (Stueplan / 1. sal / Kælder…) with a ghost of the floor below.
- **Tools:** select, wall, room (draw or click-to-fill), door, window, furniture, measure and calibrate. Snapping to endpoints, walls, alignments and 45° angles. Undo/redo.
- **3D views:**
  - *3D* is an orbiting dollhouse of one floor or all floors.
  - *Exterior* adds a facade material (brick, render, black boards…) and a gable or hip roof.
  - *Interior* is a room-level view with ceilings and lamps.
  - *Walk* is first person (WASD + drag).
  - A time-of-day slider moves the sun.
- **Rooms:** automatic room detection from walls, Danish room-name recognition (Stue, Køkken/alrum, Værelse, Bad, Bryggers, Entré…), and auto-furnishing per room type.
- **Projects** are saved in the browser (localStorage). You can export/import JSON and export a PNG.

## Importing a brochure plan

Click **Import** and drop a PDF, an image or a screenshot (pasting works too). Phone screenshots of listings on boligsiden, nybolig, edc and similar sites work. The wizard finds the drawing and pre-selects the crop, which you can adjust. By default each import becomes **a new project**, so every listing gets its own model. You can also add it as a floor of the current project. Then pick a method:

| Method | What it does |
|---|---|
| **Claude chat (no API key)** | Uses your Claude subscription instead of API credits. Click *Copy prompt* and *Copy image* (or *Download image*), paste both into a Claude chat (claude.ai, the desktop/mobile app or Claude Code) and paste Claude's JSON reply back into the wizard. The image is resized so no chat app rescales it, which keeps the pixel coordinates in the reply valid. |
| **AI extraction** | Sends the cropped image to Claude (`claude-opus-5-5` by default) and returns walls, openings, labelled rooms and the scale. Needs an Anthropic API key, which you enter in the wizard or in Settings. |
| **Trace (offline)** | Computer-vision tracing that runs entirely in the browser. It finds wall strokes and merges them into walls. It recognises doors by their swing arc and leaf (which also gives the hinge and swing side) and windows by the glazing lines. Glazed facades are closed across the window bands. Use the threshold and thickness sliders, then press *Detect*. It also reads the plan's labels with offline OCR (tesseract.js with the Danish model, self-hosted under `public/ocr`, no network needed). Room names (Stue, Køkken, Værelse, Bad…) name and type the rooms. Printed dimensions ("3,45m") are matched with the wall-to-wall spans through them to set the scale automatically. "H:2,59m" sets the ceiling height. |
| **Underlay only** | Places the image under the plan so you can trace it by hand. |

**Scale:** the trace sets it from the printed dimensions when enough of them agree. Otherwise enter the gross floor area from the brochure (e.g. "Boligareal 134 m²") or click two points with a known distance. You can also recalibrate later with the calibrate tool. Alt+drag moves the underlay.

After the import, rename rooms if needed. Danish names set the room type automatically. Then use **Furnish all** and switch to 3D.

### About the API key

The key is stored only in your browser's localStorage. It is sent directly from the browser to `api.anthropic.com`, using the SDK's `dangerouslyAllowBrowser` mode. That is fine for personal or local use, but don't deploy this publicly with a shared key.

## Development

```bash
npm install
npm run dev        # http://localhost:5173 (copies the OCR engine into public/ocr first)
npm run build      # typecheck + production build into dist/
npm run preview
```

Stack: Vite + TypeScript, three.js, pdf.js and `@anthropic-ai/sdk`. There is no backend.
