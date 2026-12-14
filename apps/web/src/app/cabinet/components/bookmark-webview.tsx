"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import type { PDFDocumentProxy } from "pdfjs-dist"
import { usePdfDocument } from "@/hooks/use-pdf-document"
import { useQuery } from "@tanstack/react-query"
import { AXIOS_INSTANCE } from "@/lib/api-client"
import {
  ArrowClockwise,
  ArrowSquareOut,
  CaretLeft,
  CaretRight,
  DotsThree,
  SidebarSimple,
  X,
  DownloadSimple,
  FilePdf,
  FileImage,
  MagnifyingGlassPlus,
  MagnifyingGlassMinus,
  ArrowsIn,
  Printer,
  PencilSimple,
  ArrowUUpLeft,
  ArrowUUpRight,
} from "@phosphor-icons/react"
import { useProxiedImageUrl, useProxiedPageUrl } from "@/lib/signed-proxy"
import {
  DIRECT_FRAME_SANDBOX,
  PROXIED_FRAME_SANDBOX,
  PREVIEW_ERROR_MESSAGE,
  PREVIEW_READY_MESSAGE,
  PREVIEW_NAVIGATE_MESSAGE,
  getYouTubeEmbedUrl,
} from "@/lib/bookmark-page"
import { isImageBookmark, isPdfBookmark } from "@/lib/bookmark-kind"
import { Spinner } from "@/components/ui/spinner"
import { Button } from "@/components/ui/button"
import { ButtonGroup, ButtonGroupSeparator } from "@/components/ui/button-group"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { safeHttpUrl } from "@/lib/shared-collection"
import { cn } from "@/lib/utils"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"

type PreviewBookmark = {
  id: string
  url: string
  title?: string
  description?: string | null
  imageUrl?: string | null
  contentType?: string | null
  type?: string | null
}

function ImageViewer({ src, title }: { src: string; title?: string }) {
  const [zoom, setZoom] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const zoomIn = () => setZoom((z) => Math.min(z + 0.5, 4))
  const zoomOut = () => setZoom((z) => Math.max(z - 0.5, 0.5))
  const resetZoom = () => setZoom(1)

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-neutral-950 text-white select-none">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
        {loading && !error && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground" role="status">
            <Spinner className="size-6 text-neutral-400" />
          </div>
        )}
        {error ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <FileImage className="size-12 text-neutral-500" />
            <p className="text-sm text-neutral-400">Could not display image preview.</p>
            <Button variant="outline" asChild>
              <a href={src} target="_blank" rel="noopener noreferrer">
                <ArrowSquareOut data-icon="inline-start" /> Open original
              </a>
            </Button>
          </div>
        ) : (
          <img
            src={src}
            alt={title || "Image"}
            draggable={false}
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false)
              setError(true)
            }}
            style={{
              transform: `scale(${zoom})`,
              transition: "transform 0.15s ease-out",
            }}
            className={cn(
              "max-h-full max-w-full object-contain transition-opacity duration-150",
              loading ? "opacity-0" : "opacity-100",
              zoom > 1 ? "cursor-zoom-out" : "cursor-zoom-in"
            )}
            onClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
          />
        )}
      </div>

      {/* Floating Zoom Bar */}
      {!error && (
        <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border border-neutral-800 bg-neutral-900/95 px-2.5 py-1">
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={zoom <= 0.5 || loading}
            onClick={zoomOut}
            aria-label="Zoom out"
            title="Zoom out (-)"
            className="text-neutral-300 hover:bg-neutral-800 hover:text-white"
          >
            <MagnifyingGlassMinus className="size-3.5" />
          </Button>
          <button
            type="button"
            disabled={loading}
            onClick={resetZoom}
            className="px-2 text-xs font-medium tabular-nums text-neutral-300 hover:text-white"
            title="Reset zoom (100%)"
          >
            {Math.round(zoom * 100)}%
          </button>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={zoom >= 4 || loading}
            onClick={zoomIn}
            aria-label="Zoom in"
            title="Zoom in (+)"
            className="text-neutral-300 hover:bg-neutral-800 hover:text-white"
          >
            <MagnifyingGlassPlus className="size-3.5" />
          </Button>
          {zoom !== 1 && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={resetZoom}
              aria-label="Fit to screen"
              title="Fit to screen"
              className="text-neutral-300 hover:bg-neutral-800 hover:text-white"
            >
              <ArrowsIn className="size-3.5" />
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function PdfPageCanvas({ pdf, pageNumber, zoom = 1, rotation = 0, thumbnail = false }: { pdf: PDFDocumentProxy; pageNumber: number; zoom?: number; rotation?: number; thumbnail?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let cancelled = false
    let cancelRender: (() => void) | undefined
    setError(false)
    void (async () => {
      try {
        const page = await pdf.getPage(pageNumber)
        if (cancelled || !canvasRef.current) return
        const scale = (thumbnail ? 0.28 : zoom * 1.5) * Math.min(window.devicePixelRatio || 1, 2)
        const viewport = page.getViewport({ scale, rotation })
        const canvas = canvasRef.current
        const context = canvas.getContext("2d")
        if (!context) throw new Error("Canvas is unavailable")
        canvas.width = viewport.width
        canvas.height = viewport.height
        const task = page.render({ canvas, canvasContext: context, viewport })
        cancelRender = () => task.cancel()
        await task.promise
      } catch { if (!cancelled) setError(true) }
    })()
    return () => { cancelled = true; cancelRender?.() }
  }, [pdf, pageNumber, zoom, rotation, thumbnail])
  return <>
    <canvas ref={canvasRef} aria-label={thumbnail ? undefined : `PDF page ${pageNumber}`} aria-hidden={thumbnail || undefined} className={cn(thumbnail ? "block h-full w-full object-contain" : "block h-auto w-full bg-white", error && "hidden")} />
    {error && <span className="flex min-h-16 items-center justify-center gap-2 p-2 text-xs text-muted-foreground" role="status"><FilePdf />Page {pageNumber} unavailable</span>}
  </>
}

function PdfViewer({ url, title, isMobile }: { url: string; title?: string; isMobile: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [page, setPage] = useState(1)
  const { document: pdf, error: documentError } = usePdfDocument(url)
  const pageCount = pdf?.numPages ?? 0
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [pageThumbnails, setPageThumbnails] = useState<boolean | null>(null)
  const showPages = pageThumbnails ?? !isMobile
  const [continuous, setContinuous] = useState(true)
  const [drawing, setDrawing] = useState(false)
  const [strokes, setStrokes] = useState<string[]>([])
  const [redoStrokes, setRedoStrokes] = useState<string[]>([])
  const activeStrokeRef = useRef("")
  const activeStrokeElementRef = useRef<SVGPathElement>(null)
  const [loading, setLoading] = useState(true)
  const [renderError, setLoadError] = useState(false)
  const loadError = documentError || renderError

  const finishStroke = () => {
    const completedStroke = activeStrokeRef.current
    if (!completedStroke) return
    activeStrokeRef.current = ""
    activeStrokeElementRef.current?.setAttribute("d", "")
    setStrokes((current) => [...current, completedStroke])
    setRedoStrokes([])
  }

  useEffect(() => {
    if (!pdf) return
    if (continuous) { setLoading(false); return }
    let cancelled = false
    let cancelRender: (() => void) | undefined

    void (async () => {
      setLoading(true)
      setLoadError(false)
      try {
        const pdfPage = await pdf.getPage(page)
        if (cancelled || !canvasRef.current) return

        const viewport = pdfPage.getViewport({ scale: zoom * 1.5 * Math.min(window.devicePixelRatio || 1, 2), rotation })
        const canvas = canvasRef.current
        const context = canvas.getContext("2d")
        if (!context) throw new Error("Canvas is unavailable")
        canvas.width = viewport.width
        canvas.height = viewport.height
        const task = pdfPage.render({ canvas, canvasContext: context, viewport })
        cancelRender = () => task.cancel()
        await task.promise
        if (!cancelled) setLoading(false)
      } catch {
        if (!cancelled) {
          setLoading(false)
          setLoadError(true)
        }
      }
    })()

    return () => {
      cancelled = true
      cancelRender?.()
    }
  }, [pdf, page, zoom, rotation, continuous])

  useEffect(() => {
    if (continuous) document.getElementById(`pdf-page-${page}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [continuous, page])

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-muted/40 text-foreground dark:bg-neutral-950 dark:text-neutral-100">
      <div className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-3 text-foreground dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ButtonGroup aria-label="Page navigation" className="shrink-0">
            <Button variant="ghost" size="icon-sm" aria-label="Toggle page thumbnails" title="Thumbnails" aria-pressed={showPages} onClick={() => setPageThumbnails(!showPages)} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><SidebarSimple /></Button>
            <ButtonGroupSeparator className="bg-border dark:bg-neutral-700" />
            <Button variant="ghost" size="icon-sm" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage((n) => n - 1)} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><CaretLeft /></Button>
            <span aria-live="polite" className="flex h-8 min-w-[4.5rem] items-center justify-center px-1 text-xs tabular-nums text-foreground dark:text-neutral-100">{pageCount ? `${page} / ${pageCount}` : "— / —"}</span>
            <Button variant="ghost" size="icon-sm" aria-label="Next page" disabled={page >= pageCount || loading} onClick={() => setPage((n) => n + 1)} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><CaretRight /></Button>
          </ButtonGroup>

          <ButtonGroup aria-label="Zoom controls" className="shrink-0">
            <Button variant="ghost" size="icon-sm" aria-label="Zoom out" disabled={zoom <= 0.5 || loading} onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><MagnifyingGlassMinus /></Button>
            <span className="flex h-8 min-w-11 items-center justify-center px-1 text-xs tabular-nums text-foreground dark:text-neutral-100">{Math.round(zoom * 100)}%</span>
            <Button variant="ghost" size="icon-sm" aria-label="Zoom in" disabled={zoom >= 2 || loading} onClick={() => setZoom((z) => Math.min(2, z + 0.25))} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><MagnifyingGlassPlus /></Button>
            <ButtonGroupSeparator className="bg-border dark:bg-neutral-700" />
            <Button variant="ghost" size="icon-sm" aria-label="Fit page" title="Fit page" disabled={loading} onClick={() => setZoom(1)} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><ArrowsIn /></Button>
          </ButtonGroup>

          <ToggleGroup type="single" value={continuous ? "continuous" : "single"} onValueChange={(value) => { if (value) setContinuous(value === "continuous") }} aria-label="Page layout" variant="outline" size="sm" spacing={0} className="hidden h-8 shrink-0 rounded-md border border-border bg-muted/60 p-0.5 text-muted-foreground dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 lg:flex">
            <ToggleGroupItem value="single" className="h-7 min-w-0 rounded px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white dark:data-[state=on]:bg-neutral-800 dark:data-[state=on]:text-white">Single page</ToggleGroupItem>
            <ToggleGroupItem value="continuous" className="h-7 min-w-0 rounded px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white dark:data-[state=on]:bg-neutral-800 dark:data-[state=on]:text-white">Continuous</ToggleGroupItem>
          </ToggleGroup>

          <ButtonGroup aria-label="Annotations" className="shrink-0">
            <Button variant={drawing ? "secondary" : "ghost"} size="icon-sm" aria-label="Draw on page" title="Draw on page" disabled={loading} onClick={() => setDrawing((value) => !value)} className="text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white dark:aria-pressed:bg-neutral-800 dark:aria-pressed:text-white" aria-pressed={drawing}><PencilSimple /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Undo drawing" title="Undo" disabled={!strokes.length} onClick={() => { const previous = strokes.at(-1); if (previous) { setStrokes(strokes.slice(0, -1)); setRedoStrokes([...redoStrokes, previous]) } }} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><ArrowUUpLeft /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Redo drawing" title="Redo" disabled={!redoStrokes.length} onClick={() => { const next = redoStrokes.at(-1); if (next) { setRedoStrokes(redoStrokes.slice(0, -1)); setStrokes([...strokes, next]) } }} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><ArrowUUpRight /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Rotate clockwise" title="Rotate clockwise" disabled={loading} onClick={() => setRotation((r) => (r + 90) % 360)} className="text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"><ArrowClockwise /></Button>
          </ButtonGroup>
        </div>
        <div className="hidden shrink-0 items-center gap-1 border-l border-border pl-3 lg:flex dark:border-neutral-700">
          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white" asChild><a href={url} download={title || "document.pdf"}><DownloadSimple data-icon="inline-start" />Download</a></Button>
          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white" onClick={() => window.open(url, "_blank", "noopener,noreferrer")}><Printer data-icon="inline-start" />Open</Button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        {showPages && !loadError && <aside aria-label="PDF pages" className="w-24 shrink-0 overflow-y-auto border-r border-border bg-card/60 p-2 sm:w-36 dark:border-neutral-800 dark:bg-neutral-900">
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
            <button key={pageNumber} type="button" onClick={() => setPage(pageNumber)} aria-label={`Go to page ${pageNumber}`} aria-current={page === pageNumber ? "page" : undefined} className={cn("mb-2 flex w-full flex-col items-center gap-1 rounded-md border p-1.5 text-xs transition-colors", page === pageNumber ? "border-primary bg-primary/10 text-foreground font-medium" : "border-border/60 bg-card/80 text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground dark:border-neutral-800 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 dark:hover:text-neutral-100")}>
              <span className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-xs border border-border/80 bg-white dark:border-neutral-700">{pdf && <PdfPageCanvas pdf={pdf} pageNumber={pageNumber} thumbnail />}</span>{pageNumber}
            </button>
          ))}
        </aside>}
        <div className="relative flex min-h-0 min-w-0 flex-1 justify-center overflow-auto bg-muted/30 p-2 sm:p-6 dark:bg-neutral-950/90">
          {loading && !loadError && <div className="absolute inset-0 z-10 flex items-center justify-center bg-background"><Spinner className="size-6" /></div>}
          {loadError ? (
            <div className="flex flex-col items-center justify-center gap-3 text-center">
              <FilePdf className="size-10 text-muted-foreground/70 dark:text-neutral-400" />
              <p className="text-sm text-foreground dark:text-neutral-300">Couldn’t render this PDF preview.</p>
              <Button variant="outline" asChild><a href={url} target="_blank" rel="noopener noreferrer"><ArrowSquareOut data-icon="inline-start" /> Open original</a></Button>
            </div>
          ) : continuous ? (
            <div className="flex w-full flex-col items-center gap-3">
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => <div id={`pdf-page-${pageNumber}`} key={pageNumber} className="w-full max-w-5xl rounded-xs border border-border/70 bg-white dark:border-neutral-800">{pdf && <PdfPageCanvas pdf={pdf} pageNumber={pageNumber} zoom={zoom} rotation={rotation} />}</div>)}
            </div>
          ) : <div className="relative h-fit shrink-0 rounded-xs border border-border/70 bg-white dark:border-neutral-800" style={{ width: `${zoom * 100}%` }}>
            <canvas ref={canvasRef} aria-label={`${title || "PDF"}, page ${page}`} className="block h-auto w-full bg-white" />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={cn("absolute inset-0 h-full w-full", drawing ? "touch-none cursor-crosshair" : "pointer-events-none")} onPointerDown={(event) => { if (!drawing || (event.pointerType === "mouse" && event.button !== 0)) return; event.currentTarget.setPointerCapture(event.pointerId); const rect = event.currentTarget.getBoundingClientRect(); activeStrokeRef.current = `M ${(event.clientX - rect.left) / rect.width * 100} ${(event.clientY - rect.top) / rect.height * 100}`; activeStrokeElementRef.current?.setAttribute("d", activeStrokeRef.current) }} onPointerMove={(event) => { if (!drawing || !activeStrokeRef.current) return; const rect = event.currentTarget.getBoundingClientRect(); activeStrokeRef.current += ` L ${(event.clientX - rect.left) / rect.width * 100} ${(event.clientY - rect.top) / rect.height * 100}`; activeStrokeElementRef.current?.setAttribute("d", activeStrokeRef.current) }} onPointerUp={finishStroke} onPointerCancel={finishStroke}>
              {strokes.map((path, index) => <path key={`${index}-${path.slice(0, 12)}`} d={path} fill="none" stroke="#e11d48" strokeWidth="0.7" strokeLinecap="round" strokeLinejoin="round" />)}
              <path ref={activeStrokeElementRef} fill="none" stroke="#e11d48" strokeWidth="0.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>}
        </div>
      </div>
    </div>
  )
}

export function BookmarkWebview({
  bookmark,
  onClose,
  detailsClosing = false,
  onDetailsClosed,
  onPrevious,
  onNext,
  inspector,
  showDetails = true,
  onToggleDetails,
}: {
  bookmark: PreviewBookmark
  onClose: () => void
  detailsClosing?: boolean
  onDetailsClosed?: () => void
  onPrevious?: () => void
  onNext?: () => void
  inspector?: ReactNode
  showDetails?: boolean
  onToggleDetails?: () => void
}) {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean | null>(null)
  const [reload, setReload] = useState(0)
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading")
  const [contentConfirmed, setContentConfirmed] = useState(false)
  // The site refused the proxy (bot protection), so retrying the live preview cannot help.
  const [siteBlocked, setSiteBlocked] = useState(false)
  const [isSafari, setIsSafari] = useState(false)
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)")
    const update = () => setIsMobileViewport(media.matches)
    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  const website = safeHttpUrl(bookmark.url)
  const isGoogleDocs = website?.hostname === "docs.google.com" || website?.hostname.endsWith(".docs.google.com")
  const safariGoogleDocs = isSafari && isGoogleDocs
  const youtubeEmbedUrl = getYouTubeEmbedUrl(website?.href)

  const isImage = isImageBookmark(bookmark)
  const isPdf = isPdfBookmark(bookmark)
  const isMediaAsset = isImage || isPdf

  // Browsers report a normal load even when a site forbids framing, so ask the server first for generic websites.
  const embedCheck = useQuery({
    queryKey: ["/v1/bookmarks/embeddable", website?.href],
    queryFn: async () => {
      const response = await AXIOS_INSTANCE.get("/v1/bookmarks/embeddable", { params: { url: website?.href } })
      return Boolean(response.data?.embeddable ?? true)
    },
    enabled: !!website && !youtubeEmbedUrl && !isMediaAsset && (!inspector || isMobileViewport === false),
    staleTime: 24 * 60 * 60 * 1000,
    retry: false,
  })

  const blocked = !youtubeEmbedUrl && !isMediaAsset && embedCheck.data === false
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [frameUrl, setFrameUrl] = useState<string | null>(null)
  const [showSummary, setShowSummary] = useState(false)
  const thumbnail = useProxiedImageUrl(bookmark.imageUrl)
  const proxiedPageUrl = useProxiedPageUrl(blocked && website ? frameUrl ?? website.href : null)
  const [thumbnailFailed, setThumbnailFailed] = useState(false)
  const unavailable = status === "error"
  const showReference = safariGoogleDocs || unavailable || showSummary
  const showFrame = !isMediaAsset && !!website && !showReference && (!!youtubeEmbedUrl || !embedCheck.isPending)

  useEffect(() => {
    setIsSafari(/^((?!chrome|android).)*safari/i.test(navigator.userAgent))
  }, [])

  useEffect(() => {
    if (isMediaAsset) return
    // A direct frame load clears the spinner; a proxied frame waits for the proxy to confirm rendered content.
    if (!showFrame || (blocked ? contentConfirmed : status !== "loading")) return
    const timeout = window.setTimeout(() => setStatus("error"), 15000)
    return () => window.clearTimeout(timeout)
  }, [showFrame, blocked, contentConfirmed, status, reload, frameUrl, isMediaAsset])

  useEffect(() => {
    if (isMediaAsset || !blocked || !showFrame) return
    const onMessage = (event: MessageEvent) => {
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return
      const data = event.data as { type?: unknown; url?: unknown; reason?: unknown } | null
      if (data?.type === PREVIEW_ERROR_MESSAGE) {
        setSiteBlocked(data.reason === "blocked")
        setStatus("error")
      }
      if (data?.type === PREVIEW_READY_MESSAGE) {
        setContentConfirmed(true)
        setStatus("loaded")
      }
      if (data?.type === PREVIEW_NAVIGATE_MESSAGE && typeof data.url === "string") {
        const next = safeHttpUrl(data.url)
        if (!next) return
        setStatus("loading")
        setContentConfirmed(false)
        setFrameUrl(next.href)
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [blocked, showFrame, isMediaAsset])

  const mediaSourceUrl = bookmark.url || bookmark.imageUrl || ""
  const canDownload = isMediaAsset && !!mediaSourceUrl
  const canReload = showFrame && !showSummary
  const reloadPreview = () => {
    setStatus("loading")
    setContentConfirmed(false)
    setReload((value) => value + 1)
  }

  // Mobile details are a standalone drawer, rather than a second dialog on top
  // of the website preview. Desktop keeps its preview and side-by-side inspector.
  if (inspector && isMobileViewport === null) return null
  if (inspector && isMobileViewport) {
    return (
      <Drawer open={!detailsClosing} onOpenChange={(open) => { if (!open) onClose() }}>
        <DrawerContent
          className="h-[90dvh] max-h-[90dvh] overflow-hidden rounded-t-xl border-t border-border bg-card pb-[calc(env(safe-area-inset-bottom)+0.5rem)] lg:hidden"
          onCloseAutoFocus={() => { if (detailsClosing) onDetailsClosed?.() }}
        >
          <DrawerHeader className="sr-only">
            <DrawerTitle>Bookmark details</DrawerTitle>
            <DrawerDescription>View and edit this saved bookmark.</DrawerDescription>
          </DrawerHeader>
          {inspector}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        showCloseButton={false}
        className="flex h-dvh max-h-dvh max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 pb-[env(safe-area-inset-bottom)] sm:max-w-none lg:h-[94dvh] lg:max-h-[calc(100dvh-2rem)] lg:max-w-[calc(100%-3rem)] lg:rounded-xl lg:pb-0"
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
          if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable], [aria-label="Bookmark inspector"], [role="combobox"], [role="menu"], [role="listbox"]')) return
          const navigate = event.key === "ArrowLeft" ? onPrevious : event.key === "ArrowRight" ? onNext : undefined
          if (navigate) {
            event.preventDefault()
            navigate()
          }
        }}
      >
        <header className="relative flex min-h-12 shrink-0 flex-wrap items-center gap-1 border-b bg-card px-3 pb-1.5 pt-[calc(env(safe-area-inset-top)+0.25rem)] lg:gap-3 lg:px-4 lg:py-2">
          <div className="flex min-h-11 min-w-0 basis-full items-center gap-2 pr-12 lg:min-h-0 lg:flex-1 lg:pr-0">
            <DialogTitle className="line-clamp-2 min-w-0 text-base leading-5 font-medium [overflow-wrap:anywhere] lg:block lg:truncate lg:leading-normal">
              {bookmark.title || (isPdf ? "PDF Document" : isImage ? "Image preview" : website?.hostname || "Website preview")}
            </DialogTitle>
            <DialogDescription className="sr-only lg:not-sr-only lg:truncate lg:text-xs">
              {isPdf ? "PDF Document" : isImage ? "Image" : website?.hostname || "Invalid website URL"}
            </DialogDescription>
          </div>
          <div className={cn("flex items-center lg:gap-1", !onPrevious && !onNext && "hidden lg:flex")} aria-label="Bookmark navigation">
            <Button variant="ghost" size="icon-sm" className="max-lg:size-11" aria-label="Previous item (Left arrow)" title="Previous (←)" disabled={!onPrevious} onClick={onPrevious}>
              <CaretLeft />
            </Button>
            <Button variant="ghost" size="icon-sm" className="max-lg:size-11" aria-label="Next item (Right arrow)" title="Next (→)" disabled={!onNext} onClick={onNext}>
              <CaretRight />
            </Button>
          </div>
          {canReload && (
            <Button variant="ghost" size="icon-sm" className="hidden lg:inline-flex" aria-label="Reload website" title="Reload" onClick={reloadPreview}>
              <ArrowClockwise />
            </Button>
          )}
          {canDownload && (
            <Button variant="outline" size="sm" className="hidden lg:inline-flex" asChild>
              <a href={mediaSourceUrl} download={bookmark.title || (isPdf ? "document.pdf" : "image")}>
                <DownloadSimple data-icon="inline-start" />
                Download
              </a>
            </Button>
          )}
          {website && (
            <Button size="sm" className="hidden lg:inline-flex" asChild>
              <a href={website.href} target="_blank" rel="noopener noreferrer">
                <ArrowSquareOut data-icon="inline-start" />
                Open original
              </a>
            </Button>
          )}
          {inspector && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={showDetails ? "Hide details panel" : "Show details panel"}
              title={showDetails ? "Hide details" : "Show details"}
              aria-expanded={showDetails}
              aria-pressed={showDetails}
              onClick={onToggleDetails}
              className="hidden aria-pressed:bg-muted aria-pressed:text-foreground lg:inline-flex"
            >
              {/* Mirrored so the highlighted panel sits on the right, where the details open. */}
              <SidebarSimple className="-scale-x-100" weight={showDetails ? "fill" : "regular"} />
            </Button>
          )}
          {(website || canDownload) && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className={cn("size-11 lg:hidden", !inspector && "ml-auto")} aria-label="Preview actions">
                  <DotsThree className="size-5" weight="bold" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 lg:hidden">
                {website && (
                  <DropdownMenuItem asChild className="min-h-11">
                    <a href={website.href} target="_blank" rel="noopener noreferrer"><ArrowSquareOut />Open original</a>
                  </DropdownMenuItem>
                )}
                {canDownload && (
                  <DropdownMenuItem asChild className="min-h-11">
                    <a href={mediaSourceUrl} download={bookmark.title || (isPdf ? "document.pdf" : "image")}><DownloadSimple />Download</a>
                  </DropdownMenuItem>
                )}
                {canReload && !(inspector && showDetails) && (
                  <DropdownMenuItem className="min-h-11" onSelect={reloadPreview}><ArrowClockwise />Reload preview</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <DialogClose asChild>
            <Button variant="ghost" size="icon-sm" className="max-lg:absolute max-lg:right-3 max-lg:top-[calc(env(safe-area-inset-top)+0.25rem)] max-lg:size-11" aria-label="Close preview" title="Close (Esc)">
              <X />
            </Button>
          </DialogClose>
        </header>
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <section className="flex min-h-0 min-w-0 flex-1 flex-col">
            {isImage ? (
              <ImageViewer src={mediaSourceUrl} title={bookmark.title} />
            ) : isPdf ? (
              <PdfViewer key={mediaSourceUrl} url={mediaSourceUrl} title={bookmark.title} isMobile={isMobileViewport === true} />
            ) : (
              <>
                {website && !youtubeEmbedUrl && embedCheck.isPending && (
                  <div className="flex flex-1 items-center justify-center gap-2 text-muted-foreground" role="status">
                    <Spinner aria-hidden="true" /> Preparing preview…
                  </div>
                )}
                {showFrame && (
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">
                    {status === "loading" ? <span role="status" className="flex items-center gap-2"><Spinner aria-hidden="true" /> Loading website…</span> : <span>Live page</span>}
                    {/* Cross-origin frames can report a load even when their content is blank. */}
                    <span className="flex items-center gap-1">
                      <span className="hidden sm:inline">Page blank or blocked?</span>
                      <Button variant="link" size="xs" className="h-auto px-0 text-foreground" onClick={() => setShowSummary(true)}>Show saved details instead</Button>
                    </span>
                  </div>
                )}
                {website && showReference && (
                  <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto bg-muted/30 p-4 sm:items-center">
                    <Card role="region" aria-label="Saved details" className="w-full max-w-xl shrink-0">
                      {thumbnail && !thumbnailFailed && (
                        <img
                          src={thumbnail}
                          alt=""
                          onError={() => setThumbnailFailed(true)}
                          className="aspect-[1.91/1] w-full border-b border-border bg-muted object-cover"
                        />
                      )}
                      <CardHeader className="gap-1 p-4">
                        <CardTitle className="line-clamp-2 break-words">{bookmark.title || website.hostname}</CardTitle>
                        <CardDescription>{website.hostname}</CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-col items-start gap-3 px-4 pb-4">
                        {safariGoogleDocs ? (
                          <p className="text-sm text-muted-foreground">
                            Google Docs preview is not reliable in Safari because of browser privacy restrictions. Open the document directly to use your Google sign-in.
                          </p>
                        ) : unavailable && (
                          <p className="text-sm text-muted-foreground">
                            {siteBlocked
                              ? `${website.hostname} blocks previews from other apps, so it can only be read on the original site.`
                              : "This preview could not be loaded. Open the original to read it."}
                          </p>
                        )}
                        <p className="line-clamp-4 text-sm">{bookmark.description || "No description saved for this link."}</p>
                        {siteBlocked && !bookmark.description && (
                          <p className="text-xs text-muted-foreground">Saving this page with the Cabinet browser extension keeps its title, description, and image.</p>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <Button asChild><a href={website.href} target="_blank" rel="noopener noreferrer"><ArrowSquareOut data-icon="inline-start" />Open original</a></Button>
                          {!siteBlocked && <Button variant="outline" onClick={() => { setShowSummary(false); setStatus("loading"); setContentConfirmed(false); setReload((value) => value + 1) }}>Try the live preview</Button>}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
                {showFrame && (
                  <div className="relative flex min-h-0 flex-1 flex-col">
                    <iframe
                      key={reload}
                      ref={frameRef}
                      src={youtubeEmbedUrl ?? (blocked ? proxiedPageUrl || undefined : website.href)}
                      title={bookmark.title || website.hostname}
                      // A proxied page can render and then break while its scripts start, so keep it hidden until the proxy confirms it.
                      className={cn("min-h-0 w-full flex-1 border-0 bg-white", blocked && !contentConfirmed && "invisible")}
                      sandbox={blocked ? PROXIED_FRAME_SANDBOX : DIRECT_FRAME_SANDBOX}
                      referrerPolicy={youtubeEmbedUrl ? "strict-origin-when-cross-origin" : "no-referrer"}
                      allow={youtubeEmbedUrl ? "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" : undefined}
                      onLoad={() => { if (!blocked) setStatus("loaded") }}
                      onError={() => { setStatus("error"); setShowSummary(true) }}
                      allowFullScreen
                    />
                    {blocked && !contentConfirmed && (
                      <div className="absolute inset-0 flex items-center justify-center bg-muted/30 text-muted-foreground" aria-hidden="true">
                        <Spinner />
                      </div>
                    )}
                  </div>
                )}
                {!website && <p role="alert" className="p-6">Only valid HTTP and HTTPS websites can be previewed.</p>}
              </>
            )}
          </section>
          {inspector && !isMobileViewport && (
            <div className={cn("hidden min-h-0 w-full flex-1 overflow-hidden lg:h-full lg:w-96 lg:flex-none lg:border-l", showDetails && "lg:block")}>
              {inspector}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
