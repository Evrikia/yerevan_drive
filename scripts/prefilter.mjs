// Bake Three.js 0.182's PMREM layout once to avoid a synchronous GPU conversion at startup.
import { chromium } from 'playwright'
import { gzipSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'
const server = await createServer({ configFile: false, server: { port: 5190 } })
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.route('**/prefilter', (r) => r.fulfill({ contentType: 'text/html', body: '<html></html>' }))
  await page.goto('http://localhost:5190/prefilter')
  const data = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { HDRLoader } = await import('/node_modules/three/examples/jsm/loaders/HDRLoader.js')
    const r = new T.WebGLRenderer({ antialias: false })
    const hdr = await new HDRLoader().loadAsync('/textures/venice_sunset_1k.hdr')
    const env = new T.PMREMGenerator(r).fromEquirectangular(hdr)
    const pixels = new Uint16Array(env.width * env.height * 4)
    r.readRenderTargetPixels(env, 0, 0, env.width, env.height, pixels)
    const bytes = new Uint8Array(pixels.buffer)
    let s = ''
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return { w: env.width, h: env.height, payload: btoa(s) }
  })
  const raw = Buffer.from(data.payload, 'base64')
  if (!raw.some((x) => x)) throw Error('Texture readback failed')
  console.log('Baked', data.w, data.h, raw.length)
  writeFileSync('public/textures/reflection.bin', gzipSync(raw))
} finally {
  await browser.close()
  await server.close()
}
