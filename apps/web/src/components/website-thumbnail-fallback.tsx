import { useState } from "react"
import { Globe } from "@phosphor-icons/react"
import { useProxiedImageUrl } from "@/lib/signed-proxy"
import { cn } from "@/lib/utils"

export function WebsiteThumbnailFallback({ label, faviconUrl, className }: {
  label?: string
  faviconUrl?: string
  className?: string
}) {
  const src = useProxiedImageUrl(faviconUrl)
  const [loadedSrc, setLoadedSrc] = useState("")
  const [failedSrc, setFailedSrc] = useState("")
  const hasIcon = !!src && src === loadedSrc && src !== failedSrc

  return (
    <div data-website-thumbnail-fallback className={cn("flex aspect-[4/3] min-h-28 w-full flex-col items-center justify-center gap-2 bg-muted/50 px-3 py-4 text-center", className)}>
      <span aria-hidden="true" className="relative grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-card text-muted-foreground">
        <Globe className={cn("size-6", hasIcon && "invisible")} />
        {src && (
          <img
            key={src}
            src={src}
            alt=""
            width={24}
            height={24}
            loading="lazy"
            decoding="async"
            draggable={false}
            hidden={src === failedSrc}
            onLoad={() => setLoadedSrc(src)}
            onError={() => setFailedSrc(src)}
            className={cn("absolute size-6 object-contain", !hasIcon && "opacity-0")}
          />
        )}
      </span>
      {label && <span dir="auto" className="max-w-full truncate text-xs font-medium text-muted-foreground" title={label}>{label}</span>}
    </div>
  )
}
