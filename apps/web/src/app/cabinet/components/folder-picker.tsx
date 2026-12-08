"use client"

import { Fragment, useMemo, useState, type ReactNode } from "react"
import { CaretDown, CaretRight, FolderSimple } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { folderOptions, type PickerFolder } from "@/lib/organization-picker"
import { cn } from "@/lib/utils"

const RECENT_KEY = "cabinet:recent-folder-ids:v1"
const MAX_RESULTS = 50

export function FolderPicker({
  id, folders, value, onChange, invalid, disabled, excludeId, unfiledLabel = "Unfiled",
  placeholder, className, "aria-label": ariaLabel,
}: {
  id: string
  folders: PickerFolder[]
  value: string | null
  onChange: (id: string) => void
  invalid?: boolean
  disabled?: boolean
  excludeId?: string
  unfiledLabel?: string
  placeholder?: string
  className?: string
  "aria-label"?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [recent, setRecent] = useState<string[]>([])
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const options = useMemo(() => folderOptions(folders, excludeId), [folders, excludeId])
  const selected = options.find((folder) => folder.id === value)
  const search = query.trim().toLowerCase()
  const matches = options.filter((folder) => folder.path.toLowerCase().includes(search))
  const recentOptions = recent.flatMap((id) => options.find((folder) => folder.id === id) ?? [])
  const folderById = new Map(folders.map((folder) => [folder.id, folder]))
  const childrenByParent = new Map<string, typeof options>()
  for (const option of options) {
    const parentId = folderById.get(option.id)?.parentId
    if (!parentId || !options.some((candidate) => candidate.id === parentId)) continue
    childrenByParent.set(parentId, [...(childrenByParent.get(parentId) ?? []), option])
  }
  const roots = options.filter((option) => {
    const parentId = folderById.get(option.id)?.parentId
    return !parentId || !options.some((candidate) => candidate.id === parentId)
  })
  const choose = (next: string) => {
    if (next !== value) onChange(next)
    if (next) {
      const ids = [next, ...recent.filter((id) => id !== next)].slice(0, 5)
      setRecent(ids)
      // Store IDs only; names are resolved against the current account's accessible folders.
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(ids)) } catch { /* Selection still works without storage. */ }
    }
    setOpen(false)
    setQuery("")
  }

  const renderFolder = (folder: { id: string; path: string }) => <CommandItem
    key={folder.id} value={folder.id} data-checked={folder.id === value} onSelect={() => choose(folder.id)}
    className="min-h-10 gap-2" title={folder.path}
  >
    <FolderSimple aria-hidden="true" className="shrink-0 text-muted-foreground" />
    <span className="min-w-0 flex-1 truncate">{folder.path}</span>
  </CommandItem>
  const renderTree = (folder: (typeof options)[number], depth = 0): ReactNode => {
    const children = childrenByParent.get(folder.id) ?? []
    const isExpanded = expanded.has(folder.id)
    return <Fragment key={folder.id}>
      <div className="flex min-w-0 items-center gap-1" style={{ paddingLeft: depth * 16 }}>
        {children.length ? <button type="button" aria-label={`${isExpanded ? "Collapse" : "Expand"} ${folder.path}`}
          aria-expanded={isExpanded} onClick={() => setExpanded((current) => {
            const next = new Set(current)
            if (next.has(folder.id)) next.delete(folder.id)
            else next.add(folder.id)
            return next
          })} className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
          {isExpanded ? <CaretDown aria-hidden="true" className="size-4" /> : <CaretRight aria-hidden="true" className="size-4" />}
        </button> : <span className="size-8 shrink-0" aria-hidden="true" />}
        <CommandItem value={folder.id} data-checked={folder.id === value} onSelect={() => choose(folder.id)} className="min-w-0 min-h-10 flex-1 gap-2" title={folder.path}>
          <FolderSimple aria-hidden="true" className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{folder.path.split(" / ").at(-1)}</span>
        </CommandItem>
      </div>
      {isExpanded && children.map((child) => renderTree(child, depth + 1))}
    </Fragment>
  }

  return <Popover open={open} onOpenChange={(next) => {
    setOpen(next)
    if (next) {
      setQuery("")
      try {
        const stored: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]")
        setRecent(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string" && options.some((folder) => folder.id === id)).slice(0, 5) : [])
      } catch { setRecent([]) }
    }
  }}>
    <PopoverTrigger asChild>
      <Button id={id} type="button" role="combobox" aria-label={ariaLabel} aria-expanded={open} aria-invalid={invalid} disabled={disabled} variant="outline" className={cn("h-10 w-full justify-between gap-2 px-3 text-base font-normal md:text-sm", className)}>
        <span className="min-w-0 truncate">{selected?.path ?? placeholder ?? unfiledLabel}</span>
        <CaretDown aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" aria-label="Choose a folder" collisionPadding={8} className="max-h-[min(60dvh,var(--radix-popover-content-available-height))] w-[max(12rem,var(--radix-popover-trigger-width))] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-xl border border-border/70 p-0 shadow-md">
      <Command shouldFilter={false} loop className="min-h-0 rounded-xl *:data-[slot=command-input-wrapper]:sticky *:data-[slot=command-input-wrapper]:top-0 *:data-[slot=command-input-wrapper]:z-10 *:data-[slot=command-input-wrapper]:bg-popover *:data-[slot=command-input-wrapper]:px-2 *:data-[slot=command-input-wrapper]:py-1">
        <CommandInput aria-label="Search folders" placeholder="Search folders…" value={query} onValueChange={setQuery} />
        <CommandList className="min-h-0 max-h-64 overscroll-contain">
          <CommandEmpty>No folders found.</CommandEmpty>
          {!search && <>
            <CommandGroup heading="Location">
              <CommandItem value="__root__" data-checked={value === ""} onSelect={() => choose("")} className="min-h-10 gap-2">
                <span className="flex-1">{unfiledLabel}</span>
              </CommandItem>
              {selected && renderFolder(selected)}
            </CommandGroup>
            {recentOptions.some((folder) => folder.id !== value) && <CommandGroup heading="Recently used">{recentOptions.filter((folder) => folder.id !== value).map(renderFolder)}</CommandGroup>}
          </>}
          <CommandGroup heading={search ? "Search results" : "All folders"}>
            {search
              ? matches.slice(0, MAX_RESULTS).map(renderFolder)
              : roots.map((folder) => renderTree(folder))}
          </CommandGroup>
        </CommandList>
        {matches.length > MAX_RESULTS && <p className="px-3 py-2 text-xs text-muted-foreground">Showing up to {MAX_RESULTS} folders. Search to narrow the list.</p>}
      </Command>
    </PopoverContent>
  </Popover>
}
