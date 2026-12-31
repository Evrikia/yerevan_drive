// Load the actual static output on two mount paths. No dev-only inspection API.
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import assert from 'node:assert/strict'
const root = resolve('dist')
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
}
const server = createServer((req, res) => {
  let path = new URL(req.url, 'http://localhost').pathname.replace(/^\/city\//, '/')
  if (path === '/') path = '/index.html'
  const file = resolve(root, '.' + path)
  if (!file.startsWith(root + '/')) {
    res.writeHead(403).end()
    return
  }
  try {
    const bytes = readFileSync(file)
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' })
    res.end(bytes)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const origin = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 580, height: 380 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e)
    errors.push(e.message)
  })
  page.setDefaultTimeout(180000)
  await page.addInitScript(() => {
    localStorage.setItem('yerevan-drive:v1', JSON.stringify({ quality: 'Low', muted: true }))
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (url) => {
          window.copy = url
        },
      },
    })
  })
  // Avoid external map traffic in this static-assets test.
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort())
  for (const path of ['/', '/city/']) {
    const url = origin + path + '?lat=40.177600&lng=44.512600&heading=90.0'
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelector('#loading')?.hidden)
    assert.equal(await page.evaluate(() => typeof window.drive), 'undefined')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.body.dataset.mode === 'drive')
    await page.keyboard.press('i')
    await page.keyboard.press('u')
    assert.equal(await page.locator('#gauge').isVisible(), false)
    assert.equal(await page.locator('footer').isVisible(), true)
    await page.mouse.click(290, 187)
    assert.equal(await page.locator('#gauge').isVisible(), true)
    await page.keyboard.press('c')
    await page.evaluate(() => document.querySelector('[data-act=share]').click())
    await page.waitForFunction(() => window.copy)
    assert.equal(await page.evaluate(() => window.copy), url)
    console.log('PASS production worker, start, and location roundtrip', path)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
