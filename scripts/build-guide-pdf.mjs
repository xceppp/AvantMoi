/**
 * Render an HTML file from docs/ to PDF.
 * Usage: node scripts/build-guide-pdf.mjs [input.html] [output.pdf]
 * Defaults to the full guide response.
 */
import { chromium } from 'playwright'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DOCS = path.resolve(__dirname, '..', 'docs')
const SRC = path.join(DOCS, process.argv[2] ?? 'AvantMoi_Reponse_Guide.html')
const OUT = path.join(DOCS, process.argv[3] ?? 'AvantMoi_Reponse_Guide_Projet.pdf')

const browser = await chromium.launch()
const page = await browser.newPage()
await page.goto(pathToFileURL(SRC).href, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.pdf({
  path: OUT,
  format: 'A4',
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate:
    '<div style="width:100%;font-family:Arial;font-size:7.5px;color:#8a8f9c;padding:0 15mm;display:flex;justify-content:space-between">' +
    '<span>AvantMoi · Amine Boutahar &amp; Yassine Mahmoudi · Pr SLIMANI</span>' +
    '<span style="letter-spacing:1.5px">Made by <b style="color:#c1121f">ROYAL AMINE</b></span>' +
    '<span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
})
await browser.close()
console.log(OUT)
