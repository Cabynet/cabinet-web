"use client"

import { apiErrorMessage } from "@/lib/api-error"
import React, { useEffect, useState, useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import {
  FilePdf,
  FileImage,
  UploadSimple,
  X,
} from "@phosphor-icons/react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, useDrawerViewport } from "@/components/ui/drawer"
import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field"
import { FolderPicker } from "./folder-picker"
import { TagPicker } from "./tag-picker"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/sonner"
import { normalizeTag, type PickerTag } from "@/lib/organization-picker"
import { uploadBookmarkToR2 } from "@/lib/api-client"
import { canAddToFolder } from "@/lib/folder-roles"
import { cn } from "@/lib/utils"

interface UploadFileDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  folders: any[]
  selectedFolderId?: string
  availableTags: PickerTag[]
}

export function UploadFileDialog({
  isOpen,
  onOpenChange,
  folders,
  selectedFolderId,
  availableTags,
}: UploadFileDialogProps) {
  const isMobile = useIsMobile()
  const viewportStyle = useDrawerViewport(isMobile && isOpen)
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [folderId, setFolderId] = useState<string | undefined>(selectedFolderId)
  const [tags, setTags] = useState<string[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    if (isOpen) setFolderId(selectedFolderId)
  }, [isOpen, selectedFolderId])

  const resetForm = () => {
    setFile(null)
    setTitle("")
    setDescription("")
    setFolderId(selectedFolderId)
    setTags([])
    setIsUploading(false)
    setIsDragging(false)
  }

  const handleSelectFile = (selectedFile?: File | null) => {
    if (!selectedFile) return
    const isPdf = selectedFile.type === "application/pdf"
    const isImage = selectedFile.type.startsWith("image/")

    if (!isPdf && !isImage) {
      toast.error("Please choose a PDF document or an image file (JPEG, PNG, WebP, GIF, SVG).")
      return
    }

    if (isPdf && selectedFile.size > 50 * 1024 * 1024) {
      toast.error("PDF exceeds the 50MB size limit.")
      return
    }

    if (isImage && selectedFile.size > 15 * 1024 * 1024) {
      toast.error("Image exceeds the 15MB size limit.")
      return
    }

    setFile(selectedFile)
    const baseName = selectedFile.name.replace(/\.[^/.]+$/, "")
    setTitle(baseName)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) {
      toast.error("Please select a file to upload.")
      return
    }

    setIsUploading(true)
    const toastId = toast.loading(`Uploading "${file.name}" to Cloudflare R2…`)
    try {
      await uploadBookmarkToR2({
        file,
        title: title.trim() || file.name,
        description: description.trim() || undefined,
        folderId: folderId || undefined,
        tags,
      })

      toast.success("File uploaded and saved to your library", { id: toastId })
      for (const queryKey of [["/v1/bookmarks"], ["infinite", "/v1/bookmarks"], ["/v1/bookmarks/health"]]) {
        void queryClient.invalidateQueries({ queryKey })
      }
      onOpenChange(false)
    } catch (err) {
      toast.error(apiErrorMessage(err, "Failed to upload file"), { id: toastId })
    } finally {
      setIsUploading(false)
    }
  }

  const isPdf = file?.type === "application/pdf"

  const Root = isMobile ? Drawer : Dialog
  const Content = isMobile ? DrawerContent : DialogContent
  const Header = isMobile ? DrawerHeader : DialogHeader
  const Title = isMobile ? DrawerTitle : DialogTitle
  const Description = isMobile ? DrawerDescription : DialogDescription
  const form = (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <FieldGroup>
        {!file ? (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragging(false)
              const dropped = e.dataTransfer.files?.[0]
              handleSelectFile(dropped)
            }}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
              isDragging
                ? "border-primary bg-primary/5"
                : "border-border bg-muted/20 hover:border-muted-foreground/40 hover:bg-muted/40"
            )}
          >
            <div className="flex size-10 items-center justify-center rounded-full bg-secondary text-foreground">
              <UploadSimple className="size-5" />
            </div>
            <div className="mt-3 flex flex-col gap-1">
              <p className="text-sm font-medium">Click to select or drag &amp; drop</p>
              <p className="text-xs text-muted-foreground">PDF (up to 50MB) or Images (JPEG, PNG, WebP, GIF, SVG up to 15MB)</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/*"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0]
                handleSelectFile(picked)
                e.target.value = ""
              }}
            />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                {isPdf ? (
                  <FilePdf className="size-5 text-destructive" />
                ) : (
                  <FileImage className="size-5 text-library-olive" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(file.size / 1024 / 1024).toFixed(2)} MB · {isPdf ? "PDF Document" : "Image"}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Remove selected file"
              disabled={isUploading}
              onClick={() => setFile(null)}
            >
              <X />
            </Button>
          </div>
        )}

        <Field>
          <FieldLabel htmlFor="upload-title">Title</FieldLabel>
          <Input
            id="upload-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            maxLength={500}
            disabled={isUploading}
            required
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="upload-desc">Description (Optional)</FieldLabel>
          <Input
            id="upload-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description"
            maxLength={1000}
            disabled={isUploading}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="upload-folder">Folder</FieldLabel>
          <FolderPicker
            id="upload-folder"
            folders={folders.filter(canAddToFolder)}
            value={folderId ?? ""}
            onChange={(id) => setFolderId(id || undefined)}
            disabled={isUploading}
          />
        </Field>

        <Field>
          <FieldLabel id="upload-tags-label">Tags</FieldLabel>
          <TagPicker
            value={tags}
            tags={availableTags}
            onChange={(next) => setTags(next.map(normalizeTag))}
            disabled={isUploading}
            labelId="upload-tags-label"
          />
        </Field>
      </FieldGroup>

      <DialogFooter className="mt-2 grid grid-cols-2 gap-2 md:flex md:justify-end">
        <Button
          type="button"
          variant={isMobile ? "outline" : "ghost"}
          onClick={() => onOpenChange(false)}
          disabled={isUploading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={!file || isUploading}>
          {isUploading ? (
            <>
              <Spinner data-icon="inline-start" />
              Uploading…
            </>
          ) : (
            <>
              <UploadSimple data-icon="inline-start" />
              Upload
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  )

  return (
    <Root
      open={isOpen}
      {...(isMobile ? { repositionInputs: false } : {})}
      onOpenChange={(open) => {
        if (!isUploading) {
          onOpenChange(open)
        }
      }}
    >
      <Content
        style={viewportStyle}
        onCloseAutoFocus={resetForm}
        className={isMobile ? "pb-[calc(env(safe-area-inset-bottom)+1rem)]" : "w-[calc(100vw-2rem)] max-w-lg sm:w-full"}
      >
        <Header className={isMobile ? "shrink-0" : undefined}>
          <Title>Upload PDF or Image</Title>
          <Description>
            Store files on Cloudflare R2 and keep them organized in your Cabinet library.
          </Description>
        </Header>
        {isMobile ? <DrawerBody asChild className="px-4">{form}</DrawerBody> : form}
      </Content>
    </Root>
  )
}
