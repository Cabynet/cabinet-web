"use client"

import React from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
} from "@/components/ui/field"
import { FolderPicker } from "./folder-picker"
import { Spinner } from "@/components/ui/spinner"

interface FolderDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  folderToEdit: any | null
  folderForm: any
  folders: any[]
  onClose: () => void
}

export function FolderDialog({
  isOpen,
  onOpenChange,
  folderToEdit,
  folderForm,
  folders,
  onClose,
}: FolderDialogProps) {
  const [isMobile, setIsMobile] = React.useState(false)
  React.useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)")
    const update = () => setIsMobile(media.matches)
    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])
  const Root = isMobile ? Drawer : Dialog
  const Content = isMobile ? DrawerContent : DialogContent
  const Header = isMobile ? DrawerHeader : DialogHeader
  const Title = isMobile ? DrawerTitle : DialogTitle
  const Description = isMobile ? DrawerDescription : DialogDescription
  return (
    <Root open={isOpen} onOpenChange={onOpenChange}>
      <Content className={isMobile ? "max-h-fit gap-4 overflow-visible rounded-t-xl border-t border-border bg-card pb-[calc(env(safe-area-inset-bottom)+1rem)]" : "sm:max-w-md"}>
        <Header className={isMobile ? undefined : "text-left"}>
          <Title>
            {folderToEdit ? "Edit Folder" : "New Folder"}
          </Title>
          <Description>
            Cabinet collection management
          </Description>
        </Header>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            folderForm.handleSubmit()
          }}
          className={isMobile ? "space-y-4 px-4 pb-2 pt-0" : "space-y-4"}
        >
          <FieldGroup>
            <folderForm.Field
              name="name"
              children={(field: any) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>Folder Name</FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      onBlur={field.handleBlur}
                      aria-invalid={isInvalid}
                      placeholder="e.g. Design Inspiration"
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
            />

            <folderForm.Field
              name="description"
              children={(field: any) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>
                      Description (optional)
                    </FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      onBlur={field.handleBlur}
                      aria-invalid={isInvalid}
                      placeholder="Short notes about this collection..."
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
            />

            {folders.length > 0 && <folderForm.Field
              name="parentId"
              children={(field: any) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>
                      Parent Folder (optional)
                    </FieldLabel>
                    <FolderPicker
                      id={field.name}
                      folders={folders}
                      value={field.state.value || ""}
                      onChange={field.handleChange}
                      invalid={isInvalid}
                      excludeId={folderToEdit?.id}
                      unfiledLabel="Root (No parent folder)"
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
          </FieldGroup>

          <div className="flex gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1"
            >
              Cancel
            </Button>
            <folderForm.Subscribe
              selector={(state: any) => [
                state.canSubmit,
                state.isSubmitting,
              ]}
              children={([canSubmit, isSubmitting]: any) => (
                <Button
                  type="submit"
                  disabled={!canSubmit || isSubmitting}
                  className="flex-1"
                >
                  {isSubmitting ? (
                    <Spinner className="h-3.5 w-3.5 animate-spin" />
                  ) : folderToEdit ? (
                    "Save Changes"
                  ) : (
                    "Save Folder"
                  )}
                </Button>
              )}
            />
          </div>
        </form>
      </Content>
    </Root>
  )
}
