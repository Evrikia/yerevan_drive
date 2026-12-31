// Apply the reviewed masks to the original Commons thumbnails. Sources are
// read from a private directory. Only the sanitized copies go into the audit.
import { chromium } from 'playwright'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { join } from 'node:path'
const root = process.argv[2]
assert(root, 'Pass a directory containing the original thumbnails in the reference manifests')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const digest = (b) => createHash('sha256').update(b).digest('hex')
try {
  const page = await browser.newPage()
  for (const file of ['audit/references.json', 'audit/mashtots.json']) {
    const refs = JSON.parse(readFileSync(file, 'utf8'))
    for (const ref of refs) {
      if (!ref.file) continue
      const bytes = readFileSync(join(root, ref.file))
      assert.equal(digest(bytes), ref.originalSha256, ref.file)
      const jpeg = await page.evaluate(
        async ({ source, masks }) => {
          const image = new Image()
          image.src = 'data:image/jpeg;base64,' + source
          await image.decode()
          const canvas = document.createElement('canvas')
          const w = (canvas.width = image.width),
            h = (canvas.height = image.height)
          const ctx = canvas.getContext('2d')
          ctx.drawImage(image, 0, 0)
          for (const [x, y, width, height] of masks) {
            ctx.save()
            ctx.beginPath()
            ctx.rect(x * w, y * h, width * w, height * h)
            ctx.clip()
            // Include context on all sides so the edges of the masked area
            // cannot reveal an unblurred partial plate.
            ctx.fillStyle = '#494845'
            ctx.fillRect(0, 0, w, h)
            ctx.filter = 'blur(11px)'
            ctx.drawImage(image, 0, 0)
            ctx.restore()
          }
          return canvas.toDataURL('image/jpeg', 0.94).split(',')[1]
        },
        { source: bytes.toString('base64'), masks: ref.masks },
      )
      const safe = Buffer.from(jpeg, 'base64')
      writeFileSync(join('audit/photos', ref.file), safe)
      ref.sha256 = digest(safe)
    }
    writeFileSync(file, JSON.stringify(refs, null, 2) + '\n')
  }
} finally {
  await browser.close()
}
