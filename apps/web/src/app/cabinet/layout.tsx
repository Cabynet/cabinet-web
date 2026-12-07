import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { Providers } from "../providers"

export const metadata: Metadata = {
  title: "Your library — Cabinet",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { viewportFit: "cover" }

export default function CabinetLayout({ children }: { children: ReactNode }) {
  return <Providers>{children}</Providers>
}
