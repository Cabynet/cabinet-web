"use client"

import { useEffect, useRef, useState } from "react"
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, FolderSimple, Hash as Tag } from "@phosphor-icons/react"
import { TagsInput, TagsInputInput, TagsInputItem, TagsInputList } from "@/components/ui/tags-input"
import { NoteEditor } from "@/components/editor/note-editor"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { VersionedNoteSave } from "@/lib/note-save"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select"
import { authClient } from "@/lib/auth-client"
import { AXIOS_INSTANCE, getBookmark, useFoldersControllerFindAll } from "@/lib/api-client"
import {
  NoteAutosave,
  type NoteSnapshot,
  type NoteSaveStatus,
} from "@/lib/note-autosave"
import { isTiptapDocument, legacyNoteToDocument, parseNoteDraft, tiptapToDocument } from "@/lib/note-document"
import { canAddToFolder } from "@/lib/folder-roles"
import { cn } from "@/lib/utils"

function readDraft(key: string) {
  try {
    return parseNoteDraft(localStorage.getItem(key))
  } catch {
    return null
  }
}

export default function NoteEditorPage({ noteId }: { noteId: string }) {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const [loaded, setLoaded] = useState<NoteSnapshot | null>(null)
  const [draft, setDraft] = useState<NoteSnapshot | null>(null)
  const [restored, setRestored] = useState(false)
  const [isNew, setIsNew] = useState(false)
  const [revision, setRevision] = useState(0)
  // "owner" edits everything; "editor" edits title and content; "viewer" reads.
  const [access, setAccess] = useState<"owner" | "editor" | "viewer">("owner")
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const userId = session?.user.id
  const draftKey = `cabinet:note-draft:v1:${userId}:${noteId}`

  useEffect(() => {
    if (!isPending && !userId) router.replace("/login")
  }, [isPending, userId, router])

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    setLoaded(null)
    setDraft(null)
    setLoadError(null)
    const load = async () => {
      try {
        let note: any
        try {
          note = await getBookmark(noteId, controller.signal)
          if (note.type !== "NOTE") throw new Error("This item is not a note.")
        } catch (error: any) {
          const isNew =
            new URLSearchParams(window.location.search).get("new") === "1"
          if (error.response?.status !== 404 || !isNew) throw error
        }
        if (controller.signal.aborted) return
        const saved: NoteSnapshot = {
          folderId:
            note?.folderId ||
            new URLSearchParams(window.location.search).get("folder") ||
            undefined,
          title: note?.title ?? "",
          tags: note?.tags?.map((tag: any) => tag.name) ?? [],
          notes: note?.notes || note?.description || "",
          noteDocument:
            note?.noteDocument?.root?.type === "root"
              ? note.noteDocument
              : isTiptapDocument(note?.noteDocument)
                ? tiptapToDocument(note.noteDocument)
                : legacyNoteToDocument(note?.notes || note?.description || ""),
        }
        const local = readDraft(draftKey)
        // A server-backed note requires an explicit choice before an old draft can overwrite it.
        setIsNew(!note)
        setRevision(note?.noteRevision ?? 0)
        setAccess(note?.access ?? "owner")
        setDraft(note ? local : null)
        setRestored(!note && !!local)
        setLoaded(!note && local ? local : saved)
      } catch (error: any) {
        if (!controller.signal.aborted) {
          setLoadError(
            error.response?.status === 404
              ? "Note not found or no longer available."
              : "Could not load this note. Your local draft has not been deleted."
          )
        }
      }
    }
    void load()
    return () => controller.abort()
  }, [noteId, userId, draftKey, retry])

  if (loadError)
    return (
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-20">
        <p role="alert">{loadError}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/cabinet")}>
            Back to Cabinet
          </Button>
          <Button onClick={() => setRetry((value) => value + 1)}>Retry</Button>
        </div>
      </main>
    )
  if (!loaded || !userId)
    return (
      <main
        className="mx-auto flex max-w-3xl flex-col gap-6 px-8 py-20"
        role="status"
        aria-label="Loading note"
      >
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full" />
      </main>
    )

  return (
    <NoteCanvas
      key={`${userId}:${noteId}:${restored}`}
      noteId={noteId}
      userId={userId}
      draftKey={draftKey}
      initial={loaded}
      initialRevision={revision}
      access={access}
      initiallySaved={!isNew}
      recovered={restored}
      draft={draft}
      onRestore={() => {
        setLoaded(draft)
        setDraft(null)
        setRestored(true)
      }}
      onDiscardDraft={() => {
        try {
          localStorage.removeItem(draftKey)
        } catch {}
        setDraft(null)
      }}
    />
  )
}

function NoteCanvas({
  noteId,
  userId,
  draftKey,
  initial,
  initialRevision,
  access,
  initiallySaved,
  recovered,
  draft,
  onRestore,
  onDiscardDraft,
}: {
  noteId: string
  userId: string
  draftKey: string
  initial: NoteSnapshot
  initialRevision: number
  access: "owner" | "editor" | "viewer"
  initiallySaved: boolean
  recovered: boolean
  draft: NoteSnapshot | null
  onRestore: () => void
  onDiscardDraft: () => void
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: foldersData } = useFoldersControllerFindAll()
  const folders = foldersData || []
  const [title, setTitle] = useState(initial.title)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  // Grow the title field with its text so long titles wrap instead of scrolling sideways.
  useIsomorphicLayoutEffect(() => {
    const field = titleRef.current
    if (!field) return
    const resize = () => {
      field.style.height = "auto"
      field.style.height = `${field.scrollHeight}px`
    }
    resize()
    let width = field.clientWidth
    const observer = new ResizeObserver(() => {
      if (field.clientWidth !== width) {
        width = field.clientWidth
        resize()
      }
    })
    observer.observe(field)
    return () => observer.disconnect()
  }, [title])
  const [tags, setTags] = useState<string[]>(initial.tags ?? [])
  const [selectedFolderId, setSelectedFolderId] = useState<string | undefined>(initial.folderId)
  const [hasSaved, setHasSaved] = useState(initiallySaved)
  const [status, setStatus] = useState<NoteSaveStatus>(
    recovered ? "unsaved" : "saved"
  )
  const [backupUnavailable, setBackupUnavailable] = useState(false)
  const current = useRef(initial)
  const autosave = useRef<NoteAutosave | null>(null)
  const versionedSave = useRef<VersionedNoteSave | null>(null)
  const [resolving, setResolving] = useState(false)

  useEffect(() => {
    let active = true
    const writer = new VersionedNoteSave(initialRevision, async (body) => {
      const response = await AXIOS_INSTANCE.put(`/v1/bookmarks/${noteId}/note`, {
        baseRevision: body.baseRevision, saveId: body.saveId,
        plainText: body.notes, document: body.noteDocument, title: body.title,
        ...(access === "owner" ? { folderId: body.folderId ?? null, setFolder: true, tags: body.tags } : {}),
      })
      return { noteRevision: response.data.revision }
    })
    versionedSave.current = writer
    const queue = new NoteAutosave(
      async (snapshot) => {
        await writer.save(snapshot)
        if (current.current === snapshot) {
          try {
            // Another tab may have backed up a different draft while this request was in flight.
            if (localStorage.getItem(draftKey) === JSON.stringify(snapshot)) localStorage.removeItem(draftKey)
          } catch {}
        }
        if (active) {
          setHasSaved(true)
          queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks"] })
          queryClient.invalidateQueries({
            queryKey: ["infinite", "/v1/bookmarks"],
          })
          queryClient.invalidateQueries({ queryKey: ["/v1/bookmarks/health"] })
          queryClient.invalidateQueries({ queryKey: ["/v1/folders"] })
          queryClient.invalidateQueries({ queryKey: ["/v1/tags"] })
          if (new URLSearchParams(window.location.search).has("new")) {
            window.history.replaceState(
              window.history.state,
              "",
              `/cabinet/notes/${noteId}`
            )
          }
        }
      },
      (value) => {
        if (active) setStatus(value)
      },
      800,
      { retry: true }
    )
    autosave.current = queue
    if (recovered) queue.schedule(current.current)
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (queue.hasUnsavedChanges) {
        event.preventDefault()
        event.returnValue = ""
      }
    }
    const reconnect = () => { if (queue.hasUnsavedChanges) void queue.flush() }
    window.addEventListener("online", reconnect)
    window.addEventListener("beforeunload", warnBeforeLeaving)
    return () => {
      active = false
      queue.dispose()
      window.removeEventListener("beforeunload", warnBeforeLeaving)
      window.removeEventListener("online", reconnect)
    }
  }, [noteId, userId, draftKey, recovered, queryClient, initialRevision])

  const update = (snapshot: NoteSnapshot) => {
    // Viewers read shared notes; nothing is saved for them.
    if (access === "viewer") return
    current.current = snapshot
    try {
      localStorage.setItem(draftKey, JSON.stringify(snapshot))
      setBackupUnavailable(false)
    } catch {
      setBackupUnavailable(true)
    }
    autosave.current?.schedule(snapshot)
  }


  const leave = async () => {
    if (await autosave.current?.flush()) {
      if (current.current.folderId) {
        router.push(`/cabinet/folders/${encodeURIComponent(current.current.folderId)}`)
      } else {
        router.push("/cabinet")
      }
    }
  }

  const currentFolder = folders.find((f: any) => f.id === selectedFolderId)
  const statusText = access === "viewer"
    ? "View only"
    : status === "conflict"
    ? "Conflicting changes"
    : status === "offline"
    ? "Waiting to sync"
    : status === "saving"
    ? "Saving…"
    : status === "unsaved"
      ? "Unsaved changes"
      : status === "error"
        ? "Save failed"
        : hasSaved
          ? "All changes saved"
          : "Start writing to save"
  const quietStatus = access !== "viewer" && !["conflict", "offline", "error"].includes(status)

  return (
    <main className="min-h-[100dvh] bg-background text-foreground">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-border bg-background px-2 py-2 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size={access === "owner" ? "icon" : "sm"}
            className={access === "owner" ? "size-11 shrink-0 sm:size-9" : "min-h-11 min-w-0 sm:min-h-9"}
            onClick={leave}
            aria-label={currentFolder ? `Back to ${currentFolder.name}` : "Back to Cabinet"}
            title={currentFolder ? `Back to ${currentFolder.name}` : "Back to Cabinet"}
          >
            <ArrowLeft data-icon={access === "owner" ? undefined : "inline-start"} />
            {/* The folder picker already names the folder, so only show it here when the picker is hidden. */}
            {access !== "owner" && <span className="max-w-32 truncate sm:max-w-xs">{currentFolder ? currentFolder.name : "Cabinet"}</span>}
          </Button>

          {access === "owner" && <Select
            value={selectedFolderId || "__root__"}
            onValueChange={(val) => {
              const next = val === "__root__" ? undefined : val
              setSelectedFolderId(next)
              update({ ...current.current, folderId: next })
            }}
          >
            <SelectTrigger size="sm" aria-label="Note folder" className="h-9 min-w-0 max-w-44 gap-1.5 border-none bg-muted/40 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:max-w-xs">
              <FolderSimple className="size-3.5 shrink-0" />
              <SelectValue placeholder="Unfiled" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="__root__">Unfiled</SelectItem>
                {folders.filter((f: any) => canAddToFolder(f) || f.id === selectedFolderId).map((f: any) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span
            // Routine states stay announced but only take up room on wider screens.
            className={cn("whitespace-nowrap text-xs", quietStatus ? "sr-only sm:not-sr-only text-muted-foreground" : status === "error" || status === "conflict" ? "text-destructive" : "text-muted-foreground")}
            role="status"
            aria-live="polite"
          >
            {statusText}
          </span>
          {(status === "error" || status === "offline") && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void autosave.current?.flush()}
            >
              Retry save
            </Button>
          )}
          <div id="note-header-actions" className="flex items-center" />
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-6 pt-12 pb-32 sm:px-12 sm:pt-20">
        {draft && (
          <div
            role="status"
            className="mb-6 flex flex-wrap items-center gap-3 border-b border-border pb-4 text-sm"
          >
            <p>An unsaved local draft is available.</p>
            <Button variant="outline" size="sm" onClick={onRestore}>
              Restore draft
            </Button>
            <Button variant="ghost" size="sm" onClick={onDiscardDraft}>
              Keep saved note
            </Button>
          </div>
        )}
        {status === "conflict" && (
          <Alert className="mb-6">
            <AlertTitle>This note changed elsewhere</AlertTitle>
            <AlertDescription>
              <p>Your draft is kept in this browser. Reload to review the saved note, or explicitly replace it with your current draft.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => window.location.reload()}>Review saved note</Button>
                <Button size="sm" disabled={resolving} onClick={async () => {
                  setResolving(true)
                  try {
                    const note = await getBookmark(noteId)
                    versionedSave.current?.rebase(note.noteRevision)
                    await autosave.current?.resume()
                  } catch { /* The draft and conflict remain until the server is reachable. */ }
                  finally { setResolving(false) }
                }}>Keep my draft</Button>
              </div>
            </AlertDescription>
          </Alert>
        )}
        {status === "offline" && (
          <Alert className="mb-6">
            <AlertTitle>Waiting to sync</AlertTitle>
            <AlertDescription>Your changes are kept locally{backupUnavailable ? " in this tab only" : " in this browser"}. Saving will retry automatically when Cabinet is reachable. Keep this page open to sync.</AlertDescription>
          </Alert>
        )}
        {status === "error" && (
          <p role="alert" className="mb-4 text-sm text-destructive">
            Your changes could not be saved. Keep this page open and retry.
          </p>
        )}
        {backupUnavailable && status !== "saved" && (
          <p role="alert" className="mb-4 text-sm text-destructive">
            Browser draft backup is unavailable. Keep this page open until your
            changes are saved.
          </p>
        )}
        <textarea
          ref={titleRef}
          rows={1}
          aria-label="Note title"
          placeholder="Untitled"
          autoFocus={!initiallySaved}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              document.querySelector<HTMLElement>("[contenteditable='true']")?.focus()
            }
          }}
          maxLength={1000}
          value={title}
          disabled={!!draft}
          readOnly={access === "viewer"}
          onChange={(event) => {
            const next = event.target.value.replace(/\n/g, " ")
            setTitle(next)
            update({ ...current.current, title: next })
          }}
          className="mb-3 block w-full resize-none overflow-hidden break-words border-0 bg-transparent p-0 pl-4 text-3xl leading-tight md:pl-12 font-semibold tracking-tight text-foreground outline-none placeholder:text-muted-foreground sm:text-4xl"
        />
        {/* Tags are personal to the note's author. */}
        {access === "owner" ? <div className="mb-8 flex items-center gap-2 pl-4 text-sm text-muted-foreground md:pl-12">
          <Tag className="size-4 shrink-0" aria-hidden="true" />
          <TagsInput
            value={tags}
            disabled={!!draft}
            onValueChange={(next) => {
              const clean = [...new Set(next.map((tag) => tag.trim().replace(/^#/, "").toLowerCase()).filter(Boolean))]
              setTags(clean)
              update({ ...current.current, tags: clean })
            }}
            className="min-w-0 flex-1"
          >
            <TagsInputList className="min-h-8 border-none bg-transparent px-0 py-0 shadow-none focus-within:ring-0">
              {tags.map((tag) => (
                <TagsInputItem key={tag} value={tag} className="h-6 rounded-sm px-1.5 py-0 text-xs">
                  #{tag}
                </TagsInputItem>
              ))}
              <TagsInputInput aria-label="Note tags" placeholder={tags.length ? "Add tag…" : "Add tags…"} maxLength={30} className="text-base md:text-sm" />
            </TagsInputList>
          </TagsInput>
        </div> : <div className="mb-5" />}
        <NoteEditor
          value={initial.noteDocument}
          editable={!draft && access !== "viewer"}
          onChange={(noteDocument, notes) => update({ ...current.current, notes, noteDocument })}
        />
      </div>
    </main>
  )
}
