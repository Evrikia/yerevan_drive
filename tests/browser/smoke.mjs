import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
const mode = process.argv[2] || 'smoke'
const folder = process.env.CAPTURES || 'test-results'
mkdirSync(folder, { recursive: true })
const base = process.env.BASE_PATH || '/'
const port = Number(process.env.TEST_PORT || 5177)
const server = await createServer({ base, server: { port, host: '127.0.0.1', strictPort: true } })
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const width = +(process.env.WIDTH || 960),
  height = +(process.env.HEIGHT || 540),
  quality = process.env.QUALITY || 'Low'
const page = await browser.newPage({
  viewport: { width, height },
  hasTouch: mode === 'mobile',
  isMobile: mode === 'mobile',
})
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) {
    console.error(m.text())
    errors.push(m.text())
  }
})
let tiles = 0
if (process.env.LIVE_CURL) {
  // Optional transport for test hosts where Chromium lacks the system proxy CA.
  await page.route('https://tiles.openfreemap.org/**', async (route) => {
    try {
      const url = route.request().url()
      const body = execFileSync('curl', ['-fsS', '--compressed', '--max-time', '15', url], {
        maxBuffer: 5000000,
      })
      if (url.endsWith('.pbf')) tiles++
      await route.fulfill({
        body,
        contentType: url.endsWith('.pbf') ? 'application/x-protobuf' : 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
      })
    } catch {
      await route.abort()
    }
  })
}
const goto = 'http://127.0.0.1:' + port + base
await page.addInitScript(
  (q) => localStorage.setItem('yerevan-drive:v1', JSON.stringify({ quality: q })),
  quality,
)
const wait = () =>
  page.waitForFunction(() => window.drive?.layer?.ready && document.querySelector('#loading').hidden)
async function action(key) {
  await page.evaluate((k) => window.drive.act(k), key)
}
async function snapshot(name) {
  const image = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const { map } = window.drive
        map.once('render', () => resolve(map.getCanvas().toDataURL('image/jpeg', 0.94)))
        map.triggerRepaint()
      }),
  )
  writeFileSync(folder + '/' + name + '.jpg', Buffer.from(image.split(',')[1], 'base64'))
  console.log('saved', name, await page.evaluate(() => window.drive.layer.stats()))
}
const settle = () =>
  page.waitForFunction(
    () =>
      window.drive.playing() &&
      !window.drive.camera.reset &&
      Math.cos(window.drive.camera.bearing - window.drive.game.current.heading) > 0.9998 &&
      window.drive.layer.ready,
  )
try {
  await page.goto(goto, { waitUntil: 'domcontentloaded' })
  await wait()
  console.log(
    'Ready',
    browser.version(),
    width,
    height,
    quality,
    await page.evaluate(() => window.drive.layer.stats()),
  )
  if (mode === 'captures' || mode === 'all')
    await page.screenshot({ path: folder + '/opening.jpg', quality: 95 })
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.drive.playing())
  await page.waitForTimeout(1500)
  if (mode === 'replay') {
    // Pause real-time integration. Advance the actual game in small input
    // steps between sampled frames, so software WebGL can replay a long drive.
    await action('pause')
    await page.evaluate(async () => {
      const { routeDriver } = await import('/tests/unit/route-driver.ts')
      window.routeStep = routeDriver(window.drive.game)
    })
    for (const metres of [44, 76, 116, 184, 269, 342, 510, 682, 705, 750]) {
      const sample = await page.evaluate(async (target) => {
        const d = window.drive
        const result = await window.routeStep(target)
        d.camera.reset = true
        return { x: d.game.current.x, y: d.game.current.y, ...result }
      }, metres)
      assert.ok(sample.distanceMetres >= metres && sample.offRoad === 0)
      console.log('sample', sample)
      await page.waitForFunction(() => {
        const d = window.drive,
          roads = d.layer.streets
        return (
          !d.camera.reset &&
          !roads.busy &&
          !roads.current &&
          Math.hypot(roads.center.x - d.game.current.x, roads.center.y - d.game.current.y) <= 75
        )
      })
      await snapshot('drive-' + metres)
    }
    for (const reverse of [false, true]) {
      await page.evaluate((reverse) => {
        const { game } = window.drive
        const input = { gas: false, brake: true, left: false, right: false, drift: false, horn: false }
        for (let i = 0; i < (reverse ? 50 : 1); i++) game.advance(0.05, input, 'Sports Coupe')
      }, reverse)
      await page.waitForFunction((reverse) => {
        const { game, layer } = window.drive
        const { stop, back } = layer.car
        return reverse
          ? game.current.speed < 0 && back.emissiveIntensity > 1 && stop.emissiveIntensity < 1
          : game.current.braking && stop.emissiveIntensity > 1 && back.emissiveIntensity < 1
      }, reverse)
      await snapshot(reverse ? 'reversing' : 'braking')
    }
    console.log('PASS continuous simulation through a tile boundary and brake and reverse lamps')
  } else if (mode === 'bench') {
    await page.waitForTimeout(5000)
    await page.keyboard.down('w')
    const report = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const times = [],
            d = window.drive,
            canvas = d.map.getCanvas(),
            gl = canvas.getContext('webgl2')
          const ext = gl.getExtension('WEBGL_debug_renderer_info')
          let last = performance.now(),
            start = last
          function measure(t) {
            if (t > last) times.push(t - last)
            last = t
            if (t - start < 60000) {
              requestAnimationFrame(measure)
              return
            }
            times.sort((a, b) => a - b)
            const at = (p) => times[Math.min(times.length - 1, Math.floor(times.length * p))]
            resolve({
              elapsedMs: t - start,
              frames: times.length,
              medianFPS: 1000 / at(0.5),
              p95ms: at(0.95),
              pixelRatio: d.map.getPixelRatio(),
              buffer: [canvas.width, canvas.height],
              renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
              distanceM: d.game.current.distance,
              stats: d.layer.stats(),
            })
          }
          requestAnimationFrame(measure)
        }),
    )
    await page.keyboard.up('w')
    const data = { browser: browser.version(), width, height, quality, ...report }
    console.log(data)
    writeFileSync(folder + '/benchmark.json', JSON.stringify(data, null, 2))
  } else if (mode === 'captures' || mode === 'all') {
    for (const [id, name, t] of [
      [0, 'square', 'Golden Hour'],
      [1, 'cascade', 'Morning'],
      [null, 'residential', 'Golden Hour'],
      [5, 'gorge', 'Dusk'],
      [7, 'airport', 'Night'],
    ]) {
      if (id === null) await page.evaluate(() => window.drive.travel({ x: 318.51, y: 4133.2 }))
      else if (id) await action('travel:' + id)
      await wait()
      await action('time:' + t)
      await page.waitForFunction(
        () =>
          Math.abs(
            window.drive.layer.atmosphere.night -
              { Morning: 0, 'Golden Hour': 0, Dusk: 0.58, Night: 1 }[window.drive.prefs.time],
          ) < 0.08,
      )
      await settle()
      await snapshot(name + '-chase')
      await action('camera')
      await action('camera')
      await page.waitForFunction(() => window.drive.layer.frame.hood)
      await snapshot(name + '-hood')
      await action('camera')
    }
  }
  if (mode === 'all') {
    await action('travel:0')
    await wait()
    await action('time:Golden Hour')
  }
  if (mode === 'mobile' || mode === 'all') {
    if (mode === 'all') await page.setViewportSize({ width: 740, height: 390 })
    const control = page.locator('[data-held=gas]')
    const gas = await control.boundingBox(),
      left = await page.locator('[data-held=left]').boundingBox()
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    const pts = [gas, left].map(({ x, y, width, height }, id) => ({
      x: x + width / 2,
      y: y + height / 2,
      id,
    }))
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts })
    await page.waitForFunction(() => window.drive.input.values.left && window.drive.input.values.gas)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await page.waitForFunction(() => !window.drive.input.values.left && !window.drive.input.values.gas)
    await page.setViewportSize({ width: 390, height: 740 })
    await page.waitForFunction(() => innerHeight > innerWidth)
    await page.screenshot({ path: folder + '/portrait.jpg' })
    console.log('PASS touch and resize')
    if (mode === 'all') {
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
      await page.setViewportSize({ width, height })
    }
  }
  if (mode === 'smoke' || mode === 'all') {
    await page.keyboard.down('w')
    await page.waitForFunction(() => window.drive.game.current.speed > 1)
    await page.keyboard.down('a')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => window.drive.input.values.drift)
    await page.keyboard.up('Space')
    assert.equal(await page.evaluate(() => window.drive.input.values.drift), false)
    await page.waitForFunction(() => window.drive.game.current.steer < -0.1)
    await page.keyboard.up('a')
    await page.keyboard.up('w')
    await page.keyboard.down('s')
    await page.waitForFunction(() => window.drive.game.current.speed < 0)
    await page.keyboard.up('s')
    await page.keyboard.down('h')
    assert.equal(await page.evaluate(() => window.drive.input.values.horn), true)
    await page.keyboard.up('h')
    for (const key of ['l', 'c', 'c', 'c', 'm', 'v', 'r']) await page.keyboard.press(key)
    await wait()
    assert.equal(await page.evaluate(() => window.drive.game.current.speed), 0)
    await action('settings')
    for (const quality of ['Medium', 'High', 'Auto', 'Low']) {
      await page.locator('[data-act="quality:' + quality + '"]').click()
      assert.equal(await page.evaluate(() => window.drive.prefs.quality), quality)
    }
    console.log('PASS graphics presets')
    await page.locator('[data-act="model:SUV"]').click()
    await page.locator('[data-act="time:Night"]').click()
    await page.keyboard.press('Escape')
    await page.waitForFunction(
      () => window.drive.layer.frame.model === 'SUV' && window.drive.layer.frame.time === 'Night',
    )
    await action('model:Sedan')
    await action('places')
    await page.locator('[data-act="travel:1"]').click()
    await wait()
    await page.waitForFunction(() => window.drive.game.current.y > 1000)
    await snapshot('smoke')
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('#panel').isVisible())
    console.log('PASS keyboard, travel, vehicle, sound, lights and pause controls')
    await page.keyboard.press('Escape')
    await action('model:Sports Coupe')
    await action('time:Golden Hour')
    await action('radar')
    await page.evaluate(() => window.drive.travel({ x: 0, y: 0 }, Math.PI / 2))
    await wait()
    const pose = await page.evaluate(() => window.drive.game.current)
    assert.ok(Math.hypot(pose.x, pose.y) < 1 && Math.abs(pose.heading - Math.PI / 2) < Math.PI / 180)
    await page.evaluate(() => {
      window.dispatchEvent(new Event('blur'))
    })
    assert.equal(await page.evaluate(() => window.drive.playing()), false)
    await action('close')
    if (mode === 'all') {
      // Evict the airport from the bounded LRU cache after the captures.
      await page.evaluate(async () => {
        const { world, game } = window.drive
        await world.load({ x: 3120, y: 3120 })
        await world.load({ x: 3120, y: -3120 })
        await world.load(game.current)
      })
    }
    await page.route('**/data/-12_-4.bin', (r) => r.abort())
    await action('travel:7')
    await page.locator('#alert').waitFor({ state: 'visible', timeout: 30000 })
    assert.match(await page.locator('#alert').textContent(), /Restored your safe position/)
    await page.unroute('**/data/-12_-4.bin')
    await page.locator('#alert button').click()
    await wait()
    assert.ok(await page.evaluate(() => window.drive.game.current.x < -9000))
    console.log('PASS blur, interrupted travel and retry')
  }
  if (mode === 'smoke' || mode === 'all' || mode === 'recovery') {
    if (!process.env.SKIP_CONTEXT) {
      const safe = await page.evaluate(() => window.drive.game.safe)
      await page.evaluate(() => {
        const gl = window.drive.map.getCanvas().getContext('webgl2')
        const ext = gl.getExtension('WEBGL_lose_context')
        window.addEventListener('webglcontextrestored', () => (window.restored = true), {
          capture: true,
          once: true,
        })
        ext.loseContext()
        setTimeout(() => ext.restoreContext(), 500)
      })
      await page.waitForFunction(() => window.restored === true)
      await wait()
      await page.waitForFunction(() => window.drive.playing())
      const actual = await page.evaluate(() => window.drive.game.current)
      assert.ok(Math.hypot(actual.x - safe.x, actual.y - safe.y) < 1)
      assert.ok(Math.cos(actual.heading - safe.heading) > 0.99984)
      assert.equal(actual.speed, 0)
      console.log('PASS WebGL recovery')
    }
    if (process.env.LIVE_CURL) assert.ok(tiles > 0)
  }
  assert.deepEqual(errors, [])
  console.log('PASS', mode, 'live tiles', tiles)
} finally {
  await browser.close()
  await server.close()
}
