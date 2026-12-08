"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import {
  BookmarkSimple, FilePdf, FileText, FolderSimple, LinkSimple, MagnifyingGlass, Scribble, X,
} from "@phosphor-icons/react"
import styles from "./landing.module.css"

const entries = [
  { title: "A walk along the Kamo River", format: "Link", detail: "Kyoto · Places to visit", icon: LinkSimple, color: "olive" },
  { title: "Coffee stops in Kyoto", format: "Note", detail: "Kyoto · Notes for the trip", icon: FileText, color: "sand" },
  { title: "Kyoto rail map", format: "PDF", detail: "Kyoto · Getting around", icon: FilePdf, color: "rose" },
  { title: "A sketch of the guesthouse", format: "Drawing", detail: "Kyoto · Things to remember", icon: Scribble, color: "blue" },
]

const subscribeToHydration = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

export function LibraryDemo() {
  const [query, setQuery] = useState("")
  const interactive = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot)
  const terms = query.trim().toLowerCase().split(/\s+/)
  const results = entries.filter(({ title, format, detail }) => {
    const searchable = `${title} ${format} ${detail}`.toLowerCase()
    return terms.every((term) => searchable.includes(term))
  })

  return (
    <div className={styles.demo} data-ui>
      <div className={styles.demoHeader}>
        <span><BookmarkSimple aria-hidden="true" /> Sample library</span>
        <span><FolderSimple aria-hidden="true" /> Japan trip</span>
      </div>
      <div className={styles.demoBody}>
        <div className={styles.demoTop}>
          <p>Kyoto</p>
          <div className={styles.search}>
            <MagnifyingGlass aria-hidden="true" />
            <input type="search" disabled={!interactive} aria-label="Search the sample library" placeholder="Search this folder…" value={query} onChange={(event) => setQuery(event.target.value)} />
            {query && <button type="button" aria-label="Clear sample search" onClick={() => setQuery("")}><X aria-hidden="true" /></button>}
          </div>
        </div>
        <p className={styles.resultCount} aria-live="polite">{results.length} {results.length === 1 ? "item" : "items"}</p>
        {results.length > 0 ? (
          <ul className={styles.results} aria-label="Sample items">
            {results.map(({ title, format, detail, icon: Icon, color }) => (
              <li key={title}>
                <span className={styles.formatIcon} data-color={color}><Icon aria-hidden="true" /></span>
                <span className={styles.resultText}><strong>{title}</strong><span>{detail}</span></span>
                <span className={styles.formatLabel}>{format}</span>
              </li>
            ))}
          </ul>
        ) : <p className={styles.empty}>No matches. Try “map”, “note”, or “Kyoto”.</p>}
      </div>
    </div>
  )
}

export function LandingMotion() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.setAttribute("data-landing-visible", "")
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.12 })

    document.querySelectorAll("[data-landing] [data-landing-reveal]").forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  return null
}
