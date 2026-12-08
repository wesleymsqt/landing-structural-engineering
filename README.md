# Structural Engineering · Tirante Engenharia Estrutural

**[View live](https://wesleymsqt.github.io/landing-structural-engineering/)**

Landing page for a structural engineering office. **Tirante Engenharia Estrutural is a fictional client**: the name, engineer, CREA number, stats, projects and testimonials are placeholders until a real client is confirmed. No contact data is invented; the contact fields in `CONFIG` start empty.

The office sells structural design in reinforced concrete and steel, foundations, inspection reports, retrofitting and on-site follow-up. The site copy is in Brazilian Portuguese.

The hero is a 7-storey reinforced-concrete frame drawn like a blueprint. On load, the piles, pile caps and ground-floor columns assemble while a tower crane climbs with the building. While the hero is pinned, scrolling finishes the floors, then shows the **load path** (orange pulses running down the columns into the piles) and finally the **wind action**, where the frame deflects and is colored by displacement. A title-block card ("carimbo") names each stage. Clicking the hero blows a gust of wind.

| Desktop | Mobile |
| --- | --- |
| ![Hero on desktop](assets/preview-desktop.jpg) | ![Hero on mobile](assets/preview-mobile.jpg) |

![The finished frame after scrolling](assets/preview-wind.jpg)

## Sections

1. **Interactive 3D hero**: value proposition ("Projeto estrutural sem surpresa na obra"), "Pedir orçamento" and "Ver projetos", three highlights (ART, NBR codes, 3D model) and the live title block.
2. **Stats band**: years, projects, area and quote turnaround (illustrative).
3. **Services**: concrete, steel, foundations, reports, retrofitting and site follow-up, each linking to the form with the service preselected.
4. **Projects**: four projects with blueprint SVG drawings that draw themselves on scroll; real photos replace them when available.
5. **Process**: five steps with an orange line driven by scroll.
6. **About / differentiators**: the engineer who signs the project, with a photo fallback.
7. **Testimonials** (illustrative).
8. **FAQ**: native `<details>`, one open at a time.
9. **Final CTA**: orange pitch plus a form (name, city, service, area, message) that opens WhatsApp or e-mail with the message ready.
10. Footer with the client's © and the "Designed & developed by wm." credit; floating WhatsApp button.

## Visual identity

Based on the user's references (dark construction/engineering homepages with orange and yellow accents, strong condensed type, service cards, stats bands, project cards and a split CTA).

- **Palette:** steel night `#0d1621` / panel `#132131`, blueprint line `#9cc4ea`, safety orange `#ff6a13` (`#b84300` for orange text on light), amber `#ffb81c`, concrete `#e7e6e2`.
- **Typography:** Archivo at 72% width (condensed uppercase headings), IBM Plex Sans (body) and IBM Plex Mono for drawing annotations (dimensions, sheet numbers, specs).
- **Details:** blueprint grids, dimension lines, a drawing title block, square markers, thin-rule service grid.
- **Mark:** a truss inside an orange block (`assets/favicon.svg`, inline `#logo-mark`).

## Techniques

- Fully procedural scene (no GLB). Every member (pile, cap, column, beam, slab, brace) is an oriented box merged into **one** `LineSegments` (edges) and **one** `Mesh` (faint fill), with per-vertex attributes for build order, pivot and kind. The assembly, the "weld" glow on fresh members, the load-path pulses and the wind deflection all happen in the vertex/fragment shaders, so the CPU only updates a few uniforms.
- Wind deflection uses a cantilever-like profile (`(y/H)²`) and a displacement heat map (blue → amber → orange).
- Joints are `Points` with a square shader; annotations ("P1 30×60", "V204 20×50", "fck 30 MPa") are canvas sprites redrawn once IBM Plex Mono loads.
- The crane mast scales with the built height and its jib slowly slews.
- The camera's view offset moves the building from the right side (next to the copy) to the center as the copy fades out.
- Lenis is synced with ScrollTrigger on a single `gsap.ticker` loop.

## Performance and accessibility

- `pixelRatio` capped at 2 (1.5 on mobile or ≤4-core CPUs); lite mode uses a smaller frame (6 floors, 4×3 grid) and no antialiasing.
- Rendering pauses when the hero leaves the viewport or the tab is hidden. Measured at ~60 FPS in headless Chromium (software GL) on desktop and mobile viewports.
- `prefers-reduced-motion`: no Lenis, no pinning, no animation; the finished building renders once, on demand.
- Static SVG drawing as a fallback when WebGL is unavailable.
- `dispose()` of geometries, materials, textures and renderer, `ScrollTrigger.kill()` and `lenis.destroy()` on `pagehide`.
- All text is real HTML; the title block is an `aria-live` region; form, chips and FAQ work with the keyboard; visible focus rings.

## Placeholders to fill in

Everything to edit is in [`main.js`](main.js) (`CONFIG`) and [`index.html`](index.html).

| What | Where | Status |
| --- | --- | --- |
| Company name | `CONFIG.company`, `index.html` (title, meta, header, footer, about) | Fictional ("Tirante Engenharia Estrutural"). |
| Engineer and CREA | `CONFIG.engineer`, `CONFIG.crea` | Placeholders (`Eng. Civil Nome Sobrenome`, `CREA 000000000-0`). |
| WhatsApp | `CONFIG.whatsapp` | Empty. Digits only with country and area code; enables the form and the floating button. |
| E-mail, Instagram, LinkedIn | `CONFIG.email`, `CONFIG.instagram`, `CONFIG.linkedin` | Empty. They show in the footer only when filled in. |
| Photos | `assets/fotos/engenheiro.jpg`, `projeto-1.jpg` … `projeto-4.jpg` + `CONFIG.photos = true` | Empty. The page shows the mark and the blueprint drawings meanwhile. |
| Stats | `index.html`, stats band | Illustrative (12 years, 340 projects, 210k m², 48 h). |
| Projects | `index.html`, projects | Illustrative. |
| Testimonials | `index.html`, testimonials | Illustrative. Replace only with real reviews, with permission. |
| Quote turnaround, deadlines, service area | Stats, FAQ, CTA | 48 business hours, 2–4 weeks for a house, nationwide online. Confirm with the client. |
| Demo notes | `CONFIG.demo` | `true` shows "ilustrativo" notes under stats, projects and testimonials. Set to `false` with real content. |

## Structure

```
index.html      markup, SEO/OG tags, inline SVG icons and blueprint drawings
style.css       styles and responsive rules
main.js         CONFIG, Lenis + GSAP/ScrollTrigger timelines, form, cleanup
scene.js        Three.js scene (building, crane, annotations, shaders)
assets/         favicon.svg, og-image.jpg (1200×630), previews, fotos/
```

## Run locally

No build step. Serve the folder with any static server:

```bash
npx serve .
# or
python -m http.server 8080
```

Three.js 0.170 (importmap), GSAP 3.12.5 (ScrollTrigger) and Lenis 1.1.13 load from jsDelivr.

## Deploy (GitHub Pages)

Push to `main`, then in **Settings → Pages** choose "Deploy from a branch", branch `main`, folder `/ (root)`. The `.nojekyll` file skips Jekyll. The Open Graph image uses the absolute URL `https://wesleymsqt.github.io/landing-structural-engineering/assets/og-image.jpg`.

## Credits

Design and development by [wm.](https://wesleymsqt.github.io/my-portfolio/). Licensed under [MIT](LICENSE).
