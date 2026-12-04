// Start the local dev server, then run node test/cabinet-stress.browser.mjs [--interactive].
import { mkdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect } from "@playwright/test"
import { longEmail, longFolder, longTag, modes, stressResponse } from "./fixtures/cabinet-stress.mjs"

const origin = new URL(process.env.WEB_URL || "http://localhost:3000").origin
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) throw new Error("Use a local Cabinet server")
const interactive = process.argv.includes("--interactive")
const output = join(tmpdir(), "cabinet-ui-stress")
const browser = await chromium.launch({ headless: !interactive })
const pages = {
  library: ["/cabinet", "All items"],
  folders: ["/cabinet/folders", "Folders"],
  more: ["/cabinet/more", "More"],
  account: ["/cabinet/settings?tab=account", "Your account"],
  tags: ["/cabinet/settings?tab=tags", "Tags"],
}

async function open({ width, dark = false, large = false, rtl = false }) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: dark ? "dark" : "light", hasTouch: width < 768, serviceWorkers: "block" })
  await context.addCookies([{ name: "cabinet_session", value: "stress-test", url: origin }])
  await context.addInitScript(({ modes, large, rtl }) => {
    if (window.top !== window) return
    addEventListener("load", () => {
      if (large) document.documentElement.style.fontSize = "200%"
      if (rtl) document.documentElement.dir = "rtl"
      const toolbar = document.createElement("nav")
      toolbar.setAttribute("aria-label", "Stress test data")
      toolbar.style.cssText = "position:fixed;bottom:70px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;max-width:95vw;gap:2px;background:#dedede;padding:3px;border-radius:6px"
      const url = new URL(location.href)
      const selected = url.searchParams.get("data") || sessionStorage.getItem("cabinet-stress-data") || "demo"
      sessionStorage.setItem("cabinet-stress-data", selected)
      for (const [value, label] of Object.entries(modes)) {
        const link = document.createElement("a")
        const target = new URL(location.href)
        target.searchParams.set("data", value)
        link.href = target.href
        link.textContent = label
        if (value === selected) link.setAttribute("aria-current", "true")
        link.style.cssText = `font:12px system-ui;padding:4px;color:#111;border-radius:4px;background:${value === selected ? "white" : "transparent"}`
        toolbar.append(link)
      }
      document.body.append(toolbar)
    }, { once: true })
  }, { modes, large, rtl })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  let mode = "demo"
  await context.route("**/*", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.isNavigationRequest() && url.origin === origin && url.searchParams.has("data")) mode = url.searchParams.get("data")
    if (url.pathname.startsWith("/v1/")) {
      const headers = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" }
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers })
      if (url.pathname.endsWith("/proxy-image/sign") && request.method() === "POST") {
        const { urls } = request.postDataJSON()
        return route.fulfill({ headers, json: { items: urls.map((url) => ({
          url,
          signedUrl: url.startsWith("https://images.test/") ? url : "https://images.test/demo.svg",
        })) } })
      }
      if (request.method() === "GET") return route.fulfill({ json: stressResponse(url, mode), headers })
      return route.fulfill({ status: 403, headers })
    }
    if (url.origin === origin) return route.continue()
    if (url.hostname === "images.test" && url.pathname.endsWith(".svg")) {
      const size = url.pathname.includes("tall") ? 'width="200" height="4000"' :
        url.pathname.includes("panorama") ? 'width="4000" height="200"' : 'width="400" height="240"'
      return route.fulfill({ contentType: "image/svg+xml", body: `<svg xmlns="http://www.w3.org/2000/svg" ${size}><rect width="100%" height="100%" fill="slategray"/></svg>` })
    }
    if (url.hostname === "images.test") return route.fulfill({ status: 404 })
    return route.abort()
  })
  return { context, page, errors }
}

function urlFor(path, mode) {
  const url = new URL(path, origin)
  url.searchParams.set("data", mode)
  return url.href
}

async function checkNameLimits() {
  const { context, page } = await open({ width: 320 })
  const submitted = []
  await page.route(/\/v1\/(?:folders|tags\/tag-0)$/, async (route) => {
    const request = route.request()
    if (!["POST", "PATCH"].includes(request.method())) return route.fallback()
    submitted.push(request.postDataJSON().name)
    const json = request.method() === "POST"
      ? stressResponse(new URL("/v1/folders", origin), "worst")[0]
      : { success: true }
    return route.fulfill({ json, headers: {
      "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true",
    } })
  })
  try {
    await page.goto(urlFor(pages.folders[0], "worst"))
    await page.getByRole("button", { name: "New folder", exact: true }).click()
    const folderName = page.getByLabel("Folder Name", { exact: true })
    const folderLimit = "文".repeat(119) + "𠮷"
    await folderName.fill(folderLimit + "x")
    await page.getByRole("button", { name: "Save Folder" }).click()
    await expect(page.getByText("Folder name must be at most 120 characters")).toBeVisible()
    expect(submitted).toEqual([])
    await folderName.fill(folderLimit)
    await page.getByRole("button", { name: "Save Folder" }).click()
    await expect.poll(() => submitted.slice()).toEqual([folderLimit])

    await page.goto(urlFor(pages.tags[0], "worst"))
    await page.getByRole("button", { name: `Actions for #${longTag}`, exact: true }).click()
    await page.getByRole("menuitem", { name: "Rename", exact: true }).click()
    const tagName = page.getByLabel("Tag name", { exact: true })
    const tagLimit = "文".repeat(63) + "𠮷"
    await tagName.fill(tagLimit + "x")
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect(page.getByText("Use at most 64 characters for a tag.")).toBeVisible()
    expect(submitted).toEqual([folderLimit])
    await tagName.fill(tagLimit)
    await page.getByRole("button", { name: "Save", exact: true }).click()
    await expect.poll(() => submitted.slice()).toEqual([folderLimit, tagLimit])
  } finally {
    await context.close()
  }
}

try {
  if (interactive) {
    const { page } = await open({ width: 320 })
    await page.goto(urlFor(pages.library[0], "worst"))
    console.log("Cabinet stress browser is open. Close it to stop.")
    await new Promise((resolve) => browser.on("disconnected", resolve))
  } else {
    await mkdir(output, { recursive: true })
    await checkNameLimits()
    for (const [label, config] of Object.entries({
      phone: { width: 320 }, tablet: { width: 768 }, desktop: { width: 1280 }, wide: { width: 2560 },
      large: { width: 320, large: true }, dark: { width: 320, dark: true }, rtl: { width: 320, rtl: true },
    })) {
      const { context, page, errors } = await open(config)
      for (const [name, [path, heading]] of Object.entries(pages)) {
        if (config.width >= 768 && ["folders", "more"].includes(name)) continue
        for (const mode of label === "phone" ? Object.keys(modes) : ["demo", "worst"]) {
          await page.goto(urlFor(path, mode), { waitUntil: "load" })
          await expect(page.getByRole("heading", { name: heading, exact: true }).first()).toBeVisible({ timeout: 12000 })
          if (mode === "worst" && name === "account") await expect(page.getByText(longEmail, { exact: true }).first()).toBeVisible()
          if (mode === "worst" && name === "folders") await expect(page.getByText(longFolder, { exact: true }).first()).toBeVisible()
          if (mode === "worst" && name === "tags") await expect(page.getByText(longTag, { exact: true }).first()).toBeAttached()
          if (name === "library" && mode === "empty") await expect(page.getByText("Your library is empty")).toBeVisible()
          if (name === "library" && mode === "many") await expect(page.getByText(/1,?284 items/).first()).toBeVisible()
          if (name === "library" && mode === "one") {
            await expect(page.getByText("1 item", { exact: true }).first()).toBeVisible()
            const selected = page.getByRole("navigation", { name: "Stress test data" }).getByRole("link", { name: "One" })
            await selected.click()
            await page.reload()
            await expect(selected).toHaveAttribute("aria-current", "true")
          }
          const metrics = await page.evaluate(({ longEmail, longTag }) => ({
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            clipped: Array.from(document.querySelectorAll("main p, main span, main button, main a")).filter((el) =>
              el.getClientRects().length > 0 && el.scrollWidth > el.clientWidth + 2 &&
              [longEmail, longTag].includes(el.textContent?.trim()) &&
              (getComputedStyle(el).overflowX === "hidden" || getComputedStyle(el).textOverflow === "ellipsis"))
              .map((el) => ({ text: el.textContent.trim(), width: el.clientWidth })),
            invalidInitial: Array.from(document.querySelectorAll("main span")).some((el) =>
              el.textContent?.length === 1 && /^[\uD800-\uDBFF]$/.test(el.textContent)),
          }), { longEmail, longTag })
          await page.screenshot({ path: join(output, `${label}-${name}-${mode}.png`), animations: "disabled", timeout: 10000 })
          if (name === "account" && mode === "worst") {
            await page.getByRole("button", { name: "Delete account", exact: true }).click()
            const dialog = page.getByRole("dialog")
            const email = dialog.getByText(longEmail, { exact: true })
            await expect(email).toBeVisible()
            await page.screenshot({ path: join(output, `${label}-account-delete.png`), animations: "disabled" })
            metrics.dialog = await dialog.evaluate((el) => ({
              overflowX: el.scrollWidth - el.clientWidth,
              overflowY: el.scrollHeight - el.clientHeight,
              scrollStyle: getComputedStyle(el).overflowY,
            }))
            const submit = dialog.getByRole("button", { name: "Delete account", exact: true })
            await submit.scrollIntoViewIfNeeded()
            await expect(submit).toBeInViewport()
          }
          console.log(JSON.stringify({ label, name, mode, ...metrics, errors: errors.splice(0) }))
          expect(metrics.clipped).toEqual([])
          expect(metrics.invalidInitial).toBe(false)
          if (metrics.dialog) expect(metrics.dialog.overflowX).toBe(0)
        }
      }
      await context.close()
    }
    console.log(output)
  }
} finally {
  await browser.close()
}
