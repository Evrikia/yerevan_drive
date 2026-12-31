import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
const output = process.argv[2] || 'test-results/Mashtots-Review.html'
const json = (p) => JSON.parse(readFileSync(p, 'utf8'))
const docs = 'docs/mashtots/'
const bench = json(docs + 'pilot-benchmark.json')
const refs = [...json('audit/mashtots.json'), ...json('audit/references.json')]
const jpg = (p) => 'data:image/jpeg;base64,' + readFileSync(p).toString('base64')
const pairs = [
  [
    'axis',
    'mashtots.jpg',
    'The avenue looking northeast',
    'The double white line follows the gap between the two mapped directions. The hill, canopy and overhead lines are approximate. The new crossing and signals use later map data. The event crowd is absent.',
  ],
  [
    'front',
    'mashtots-27.jpg',
    'Number 27 at Pushkin Street',
    'Red and pale masonry, projecting balconies and the stepped roof follow this historic view. The camera pose, material colours and dimensions are estimates. The storefronts remain blank.',
  ],
  [
    'portal',
    'mashtots-entry.jpg',
    'A closer look at the entrance',
    'The arch, fan relief, stair glazing and cornice were modelled by hand. The extent of the shop glazing, balcony spacing and wiring still need straight-on reference photos.',
  ],
]
const shots = [
  ['chase', 'Chase'],
  ['road', 'Driver'],
  ['cockpit', 'Cockpit'],
  ['wet', 'Wet road'],
  ['pushkin', 'Pushkin approach'],
]
const pairMarkup = pairs
  .map(([id, file, title, note], i) => {
    const ref = refs.find((r) => r.file === file)
    return `<section><div class="title"><h2><em>0${i + 1}</em>${title}</h2><button class="compare" aria-pressed="false">Overlay</button></div>
  <div class="pair"><figure><img src="${jpg('audit/photos/' + file)}" alt="Historical photo of ${title}"><figcaption>Reference · ${ref.capture.slice(0, 10)}</figcaption></figure><figure><img src="${jpg(docs + id + '.jpg')}" alt="Game view of ${title}"><figcaption>Game · Medium</figcaption></figure></div>
  <input aria-label="Move the comparison divider" type="range" min="0" max="100" value="50">
  <p>${note}</p><small>Photo by <a href="${ref.url}">${ref.author}</a> · <a href="${ref.license}">${id === 'axis' ? 'CC0' : 'CC BY-SA 4.0'}</a> · ${id === 'portal' ? 'resized and recompressed' : 'pedestrian and vehicle areas blurred'}</small></section>`
  })
  .join('')
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mashtots Avenue · Yerevan Drive</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#12171a;color:#f6f3e9;font:16px/1.55 Arial,sans-serif}
main{width:min(1380px,93%);margin:42px auto 72px}header,section,footer{padding:28px 0;border-bottom:1px solid #3b4347}
header{padding-top:0}header b,em,a{color:#ffb373}header b,figcaption,.stat label{font:bold 12px/1.4 monospace;text-transform:uppercase;letter-spacing:.1em}
h1,h2,h3{margin:0;line-height:1.1;letter-spacing:-.045em}h1{font-size:clamp(36px,6vw,82px);margin-top:13px}h2{font-size:clamp(23px,2.6vw,36px)}
em{margin-right:16px;font:normal 15px monospace;letter-spacing:0}p{max-width:90ch;color:#ced5d7;margin:13px 0 5px}
small,footer{color:#9ba8af}a{text-underline-offset:3px}.title,nav,.stats{display:flex;flex-wrap:wrap;align-items:center;gap:12px}.title{justify-content:space-between;margin:0 0 16px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);margin-top:22px}.stat{border-left:2px solid #ffb373;padding:3px 15px}.stat strong{font-size:clamp(22px,2.6vw,39px);display:block;line-height:1.2}.stat label{color:#bdc8cd}
button{background:#232d32;border:1px solid #45535b;color:inherit;padding:9px 15px;border-radius:5px;cursor:pointer;font-weight:bold}button:hover,button[aria-pressed=true]{background:#ffb373;border-color:#ffb373;color:#161411}
.pair{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:10px;--split:50%}
figure{margin:0;position:relative}img{display:block;width:100%;height:auto;border-radius:4px}
figcaption{position:absolute;top:12px;left:12px;background:#101519d9;padding:6px 12px;border-radius:3px}
figure+figure figcaption{left:auto;right:12px}
input{display:none;accent-color:#ffb373;width:100%;margin:14px auto}
.overlay .pair,.drive{max-width:960px;margin:auto}.overlay .pair{display:block}.overlay figure+figure{position:absolute;inset:0;clip-path:inset(0 0 0 var(--split))}
.overlay .pair:after{position:absolute;content:'';left:var(--split);top:0;bottom:0;width:2px;background:#ffb373}.overlay input{display:block;max-width:960px}
.drive[hidden]{display:none}footer{font-size:14px;border:0}summary{cursor:pointer;color:#ffb373}
@media(max-width:770px){.pair{grid-template-columns:1fr}.stats{grid-template-columns:1fr 1fr}main{margin:24px auto}figure+figure figcaption{left:12px;right:auto}.overlay figure+figure figcaption{left:auto;right:12px}figcaption{font-size:10px}.stat label{font-size:10px}nav{gap:5px}button{padding:8px}}
</style>
<main>
<header><b>Yerevan Drive &nbsp; / &nbsp; Street study 01 &nbsp; / &nbsp; Kentron</b>
<h1>Mashtots Avenue</h1>
<p>Մեսրոպ Մաշտոցի պողոտա &nbsp;·&nbsp; Pushkin Street, Yerevan</p>
<div class="stats"><div class="stat"><strong>293.5 m</strong><label>Test section</label></div><div class="stat"><strong>18</strong><label>Mapped footprints</label></div><div class="stat"><strong>1 of 18</strong><label>Address with photos</label></div><div class="stat"><strong>${bench.meanFPS.toFixed(2)} FPS</strong><label>Low · software renderer</label></div></div>
<p>The camera positions are estimates. The photos are historical and do not establish current conditions. Select Overlay to move a divider between each reference and game capture.</p></header>
${pairMarkup}
<section><div class="title"><h2>Drive the test section</h2><nav>${shots.map(([, label], i) => `<button aria-pressed="${i === 0}">${label}</button>`).join('')}</nav></div>
${shots.map(([key, label], i) => `<img class="drive" alt="${label}" ${i ? 'hidden' : ''} src="${jpg(docs + key + '.jpg')}">`).join('')}
<p>Press K for the cockpit, I for the unobstructed left seat, N for wet pavement and F for frame rate. Press C to return to chase view. The gameplay captures use Medium quality.</p></section>
<section><h2>Performance and open checks</h2><p>Chromium rendered ${bench.frames} frames in ${(bench.durationMs / 1000).toFixed(1)} s at ${bench.buffer.join(' × ')} pixels on Low. The car travelled ${bench.travelMetres.toFixed(1)} m under throttle. This cloud computer used SwiftShader, a CPU renderer. A separate fixed-step test covered the full street. The 1080p, 60 FPS target needs a dedicated GPU test.</p>
<p>Seventeen façades are placeholders. The highest priority for new photos is the other three corners of Pushkin Street at numbers 25, 36 and 38. Views of both sidewalks, house numbers, storefront lettering and crossings would establish current placement.</p></section>
<footer>Roads and building footprints © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>. Terrain from USGS and NOAA via Tilezen. Materials and HDR lighting from Poly Haven, CC0. Photographs remain under the licenses linked above. No photographs are used as game textures.<details><summary>Sources for the 2015 observations</summary>${refs
  .filter((r) => r.site)
  .map(
    (r) =>
      `<div><a href="${r.url}">${r.evidence}</a> · ${r.author} · <a href="${r.license}">CC BY-SA 4.0</a></div>`,
  )
  .join('')}</details></footer>
</main>
<script>
for(const button of document.querySelectorAll('.compare')){
 const box=button.closest('section'),pair=box.querySelector('.pair')
 button.onclick=()=>{const overlay=box.classList.toggle('overlay');button.setAttribute('aria-pressed',overlay);button.textContent=overlay?'Side by side':'Overlay'}
 box.querySelector('input').oninput=e=>pair.style.setProperty('--split',e.target.value+'%')
}
const buttons=[...document.querySelectorAll('nav button')]
buttons.forEach((b,i)=>b.onclick=()=>{buttons.forEach((p,j)=>p.setAttribute('aria-pressed',i===j));document.querySelectorAll('.drive').forEach((p,j)=>p.hidden=i!==j)})
</script></html>`
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, html)
