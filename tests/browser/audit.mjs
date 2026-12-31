import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { resolve } from 'node:path'
const port = Number(process.env.TEST_PORT || 5188),
  origin = 'http://127.0.0.1:' + port
const server = await createServer({ base: '/', server: { port, host: '127.0.0.1', strictPort: true } })
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 790 } })
  page.setDefaultTimeout(150000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.warn(e)
  })
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort())
  if (process.argv[2]) {
    for (const name of ['Yerevan-Coverage.html', 'Yerevan-Comparisons.html']) {
      await page.route(origin + '/standalone/' + name, (r) =>
        r.fulfill({ path: resolve(process.argv[2], name), contentType: 'text/html; charset=utf-8' }),
      )
    }
  }
  for (const mode of process.argv[2] ? ['offline', 'dev'] : ['dev']) {
    const url = (name, file) => (mode === 'dev' ? origin + '/audit/' + name : origin + '/standalone/' + file)
    await page.goto(url('index.html', 'Yerevan-Coverage.html'))
    await page.waitForFunction(() => document.querySelector('#totals')?.textContent.includes('194,395'))
    await page.selectOption('#status', 'missing')
    assert.match(await page.textContent('#totals'), /^3 parts/)
    await page.selectOption('#status', 'suspect')
    assert.match(await page.textContent('#totals'), /^4 parts/)
    await page.selectOption('#status', '')
    await page.fill('#search', '307787275/0/0')
    await page.press('#search', 'Enter')
    await page.getByText('Reverse view').click()
    assert.match(await page.textContent('#detail'), /222.7°/)
    console.log('PASS map', mode)
    await page.goto(url('camera.html', 'Yerevan-Comparisons.html'))
    await page.selectOption('#preset', 'residential')
    await page.waitForFunction(
      () =>
        document.querySelector('#ref').naturalWidth > 0 && document.querySelector('#game').naturalWidth > 0,
    )
    await page.click('#blend')
    assert.equal(await page.locator('#overlay').evaluate((e) => e.style.opacity), '0.5')
    await page.click('#pair')
    console.log('PASS camera', mode)
    if (mode === 'dev') {
      await page.fill('#width', '512')
      await page.fill('#height', '384')
      await page.click('#run')
      await page.waitForFunction(() => !document.querySelector('#run').disabled)
      assert.equal(await page.textContent('#msg'), 'Captured')
      assert.match(await page.textContent('#caption'), /512 × 384/)
      assert.equal(await page.evaluate(() => localStorage.getItem('yerevan-drive:v1')), null)
      console.log('PASS live camera and isolated settings')
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
