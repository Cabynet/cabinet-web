import Link from "next/link"
import { ArrowUpRight, FilePdf, FileText, LinkSimple, Scribble } from "@phosphor-icons/react/ssr"

const formats = [
  { label: "Links", format: "links", icon: LinkSimple, detail: "Pages saved from the web" },
  { label: "Notes", format: "notes", icon: FileText, detail: "Writing and saved quotes" },
  { label: "PDFs", format: "documents", icon: FilePdf, detail: "Documents to read and revisit" },
  { label: "Drawings", format: "drawings", icon: Scribble, detail: "Sketches and visual references" },
] as const

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col px-5 sm:px-8">
      <header className="flex min-h-20 items-center justify-between gap-4">
        <Link href="/" className="font-serif text-3xl">Cabinet</Link>
        <Link href="/login" className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline">
          Sign in
        </Link>
      </header>

      <div className="grid flex-1 items-center gap-10 pb-12 pt-6 md:grid-cols-2 md:gap-12 md:pb-20">
        <section className="flex flex-col items-start">
          <h1 className="max-w-[12ch] font-serif text-[clamp(2.75rem,6vw,5rem)] leading-[0.98] tracking-tight">
            Your saved library
          </h1>
          <p className="mt-8 max-w-[34ch] text-base leading-relaxed sm:text-lg">
            Save links, write notes, and organize PDFs and drawings in folders you can share.
          </p>
          <Link href="/cabinet" prefetch={false} className="mt-6 inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4">
            Open Cabinet
          </Link>
        </section>

        <section aria-labelledby="browse-library" className="bg-muted/60 px-5 py-6 sm:p-8 lg:p-10">
          <h2 id="browse-library" className="mb-4 text-lg font-medium">Browse by format</h2>
          <ul className="flex flex-col gap-1">
            {formats.map(({ label, format, icon: Icon, detail }) => (
              <li key={format}>
                <Link href={`/cabinet?format=${format}`} prefetch={false} className="group grid min-h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-2 py-2 transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-ring">
                  <Icon className="size-5" aria-hidden="true" />
                  <span>
                    <span className="block font-medium">{label}</span>
                    <span className="block text-sm text-muted-foreground">{detail}</span>
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
