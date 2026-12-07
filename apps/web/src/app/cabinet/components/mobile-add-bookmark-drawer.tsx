"use client"

import React, { useEffect, useState } from "react"
import {
  Drawer,
  DrawerContent,
  DrawerBody,
  useDrawerViewport,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldError,
} from "@/components/ui/field"
import { FolderPicker } from "./folder-picker"
import { TagPicker } from "./tag-picker"
import { CaretDown, ClipboardText, Sparkle } from "@phosphor-icons/react"
import { Spinner } from "@/components/ui/spinner"
import { AXIOS_INSTANCE } from "@/lib/api-client"
import { DuplicateBookmarkNotice } from "./duplicate-bookmark-notice"

interface MobileAddBookmarkDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookmarkForm: any
  bookmarkToEdit: any
  folders: any[]
  tags: any[]
}

export function MobileAddBookmarkDrawer({
  open,
  onOpenChange,
  bookmarkForm,
  bookmarkToEdit,
  folders,
  tags,
}: MobileAddBookmarkDrawerProps) {
  const viewportStyle = useDrawerViewport(open)
  const [isScraping, setIsScraping] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  useEffect(() => { if (open) setDetailsOpen(false) }, [open])

  const handleScrape = async (url: string) => {
    if (!url) return
    let targetUrl = url.trim()
    if (!/^https?:\/\//i.test(targetUrl)) {
      targetUrl = "https://" + targetUrl
      bookmarkForm.setFieldValue("url", targetUrl)
    }
    setIsScraping(true)
    try {
      const res = await AXIOS_INSTANCE.get("/v1/bookmarks/scrape", {
        params: { url: targetUrl },
      })
      const data = res.data
      if (data) {
        const metadata = data
        if (metadata.title) {
          bookmarkForm.setFieldValue("title", metadata.title)
        }
        if (metadata.description) {
          bookmarkForm.setFieldValue("description", metadata.description)
        }
      }
    } catch (err) {
      console.error("Failed to scrape URL:", err)
    } finally {
      setIsScraping(false)
    }
  }

  const handlePasteFromClipboard = async () => {
    try {
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText()
        if (text) {
          const trimmed = text.trim()
          bookmarkForm.setFieldValue("url", trimmed)
          await handleScrape(trimmed)
        }
      }
    } catch (err) {
      console.warn("Clipboard access denied or unavailable", err)
    }
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent style={viewportStyle} className="bg-card pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {/* Header */}
        <DrawerHeader className="shrink-0 px-5 pb-2 pt-4 text-left">
          <DrawerTitle>
            {bookmarkToEdit ? "Edit bookmark" : "New bookmark"}
          </DrawerTitle>
          <DrawerDescription>
            {bookmarkToEdit ? "Update the link and how it appears in your library." : "Paste a link. Cabinet fills in the title, description, and preview."}
          </DrawerDescription>
        </DrawerHeader>

        {/* Scrollable Form Body */}
        <DrawerBody className="px-5 py-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              e.stopPropagation()
              bookmarkForm.handleSubmit()
            }}
            className="flex flex-col gap-4"
          >
            <FieldGroup>
              {/* URL */}
              <bookmarkForm.Subscribe
                selector={(state: any) => state.values.type}
                children={(currentType: string) => {
                  if (currentType === "NOTE") return null
                  return (
                    <bookmarkForm.Field
                      name="url"
                      children={(field: any) => {
                        const isInvalid =
                          field.state.meta.isTouched &&
                          !field.state.meta.isValid
                        return (
                          <Field data-invalid={isInvalid}>
                            <FieldLabel htmlFor="mobile-url">URL</FieldLabel>
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <Input
                                id="mobile-url"
                                name={field.name}
                                value={field.state.value}
                                onBlur={field.handleBlur}
                                onChange={(e) => field.handleChange(e.target.value)}
                                aria-invalid={isInvalid}
                                placeholder="Paste a link"
                                type="url"
                                className="h-11 flex-1 text-base"
                              />
                              <div className="flex shrink-0 items-center gap-1.5">
                                <Button type="button" variant="outline" onClick={handlePasteFromClipboard} className="h-11 flex-1 gap-1 px-2.5 sm:flex-initial" title="Paste from clipboard and auto-fill">
                                  <ClipboardText className="size-3.5" />Paste
                                </Button>
                                <Button type="button" variant="outline" disabled={!field.state.value || isScraping} title={field.state.value ? "Fetch the title and description now" : "Enter a link first"} onClick={() => { setDetailsOpen(true); void handleScrape(field.state.value) }} className="h-11 flex-1 gap-1.5 px-3 sm:flex-initial">
                                  {isScraping ? <><Spinner className="size-3.5" />Fetching…</> : <><Sparkle className="size-3.5" />Auto-fill</>}
                                </Button>
                              </div>
                            </div>
                            {!bookmarkToEdit && <FieldDescription>Details are fetched automatically when you save. Use Auto-fill to review them first.</FieldDescription>}
                            <DuplicateBookmarkNotice url={field.state.value} excludeId={bookmarkToEdit?.id} />
                            {isInvalid && (
                              <FieldError
                                errors={field.state.meta.errors.map(
                                  (err: any) =>
                                    typeof err === "string"
                                      ? { message: err }
                                      : err
                                )}
                              />
                            )}
                          </Field>
                        )
                      }}
                    />
                  )
                }}
              />

              {/* Folder Selection */}
              {folders.length > 0 && <bookmarkForm.Field
                name="folderId"
                children={(field: any) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="mobile-folder" className="text-sm text-muted-foreground">
                        Folder
                      </FieldLabel>
                      <FolderPicker
                        id="mobile-folder"
                        folders={folders}
                        value={field.state.value || ""}
                        onChange={field.handleChange}
                        invalid={isInvalid}
                        className="h-11"
                      />
                      {isInvalid && (
                        <FieldError
                          errors={field.state.meta.errors.map((err: any) =>
                            typeof err === "string" ? { message: err } : err
                          )}
                        />
                      )}
                    </Field>
                  )
                }}
              />}

              <bookmarkForm.Subscribe
                selector={(state: any) => !!(state.values.title || state.values.description || state.values.tags?.length)}
                children={(hasDetails: boolean) => (bookmarkToEdit || detailsOpen || hasDetails) ? (
                  <div className="flex flex-col gap-4">
                    <bookmarkForm.Field name="title" children={(field: any) => {
                      const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
                      return <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="mobile-title">Title</FieldLabel>
                        <Input id="mobile-title" name={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={isInvalid} placeholder="Fetched from the link if left blank" />
                        {isInvalid && <FieldError errors={field.state.meta.errors.map((err: any) => typeof err === "string" ? { message: err } : err)} />}
                      </Field>
                    }} />
                    <bookmarkForm.Field name="description" children={(field: any) => {
                      const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
                      return <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="mobile-desc">Description</FieldLabel>
                        <Input id="mobile-desc" name={field.name} value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={isInvalid} placeholder="Fetched from the link if left blank" />
                        {isInvalid && <FieldError errors={field.state.meta.errors.map((err: any) => typeof err === "string" ? { message: err } : err)} />}
                      </Field>
                    }} />
                    <bookmarkForm.Field name="tags" children={(field: any) => {
                      const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid
                      return <Field data-invalid={isInvalid}>
                        <FieldLabel id="mobile-tags-label">Tags</FieldLabel>
                        <TagPicker value={field.state.value || []} tags={tags} onChange={field.handleChange} onBlur={field.handleBlur} invalid={isInvalid} labelId="mobile-tags-label" />
                        {isInvalid && <FieldError errors={field.state.meta.errors.map((err: any) => typeof err === "string" ? { message: err } : err)} />}
                      </Field>
                    }} />
                  </div>
                ) : (
                  <Button type="button" variant="ghost" size="sm" className="-mt-2 w-fit px-2 text-muted-foreground" aria-expanded={false} onClick={() => setDetailsOpen(true)}>
                    <CaretDown data-icon="inline-start" />Add title, description, or tags
                  </Button>
                )}
              />

            </FieldGroup>

            <div className="flex gap-2.5 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="h-11 flex-1">Cancel</Button>
              <bookmarkForm.Subscribe selector={(state: any) => state.isSubmitting}>
                {(isSubmitting: boolean) => <Button type="submit" disabled={isSubmitting} className="h-11 flex-1 items-center justify-center gap-1.5">
                  {isSubmitting && <Spinner className="size-3.5" />}
                  {bookmarkToEdit ? "Save changes" : "Save bookmark"}
                </Button>}
              </bookmarkForm.Subscribe>
            </div>
          </form>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  )
}
