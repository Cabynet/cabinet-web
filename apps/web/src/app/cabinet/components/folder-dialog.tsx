"use client"

import type { CabinetFolder } from "@/lib/api-model"
import type { useCabinetForms } from "../hooks/use-cabinet-forms"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, useDrawerViewport } from "@/components/ui/drawer"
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
import { useIsMobile } from "@/hooks/use-mobile"

const FOLDER_COLORS = [
  ["#3d8bff", "Blue"], ["#38a169", "Green"], ["#e3a008", "Amber"],
  ["#e45b5b", "Red"], ["#d946ef", "Magenta"], ["#8b6ce8", "Purple"],
  ["#e8793f", "Orange"], ["#16a6a1", "Teal"], ["#7889b7", "Slate"],
  ["#64748b", "Gray"],
] as const

interface FolderDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  folderToEdit: CabinetFolder | null
  folderForm: ReturnType<typeof useCabinetForms>["folderForm"]
  folders: CabinetFolder[]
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
  const isMobile = useIsMobile()
  const viewportStyle = useDrawerViewport(isMobile && isOpen)
  const Root = isMobile ? Drawer : Dialog
  const Content = isMobile ? DrawerContent : DialogContent
  const Body = isMobile ? DrawerBody : "div"
  const Header = isMobile ? DrawerHeader : DialogHeader
  const Title = isMobile ? DrawerTitle : DialogTitle
  const Description = isMobile ? DrawerDescription : DialogDescription
  return (
    <Root open={isOpen} onOpenChange={onOpenChange} {...(isMobile ? { repositionInputs: false } : {})}>
      <Content
        style={viewportStyle}
        className={isMobile
          ? "gap-2 bg-card pb-[calc(env(safe-area-inset-bottom)+1rem)]"
          : "sm:max-w-md"}
      >
        <Header className={isMobile ? "shrink-0" : "text-left"}>
          <Title>
            {folderToEdit ? "Edit Folder" : "New Folder"}
          </Title>
          <Description>
            Cabinet collection management
          </Description>
        </Header>

        <Body {...(isMobile ? { asChild: true } : {})}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              e.stopPropagation()
              folderForm.handleSubmit()
            }}
            className={isMobile ? "space-y-4 px-4 pb-2" : "space-y-4"}
          >
            <FieldGroup>
              <folderForm.Field name="color" children={(field) => (
                <Field>
                  <FieldLabel htmlFor={field.name}>Folder color</FieldLabel>
                  <div className="no-scrollbar flex w-full snap-x snap-mandatory scroll-px-2 gap-3 overflow-x-auto overscroll-x-contain px-2 py-2" role="group" aria-label="Choose folder color">
                    {FOLDER_COLORS.map(([color, label]) => {
                      const selected = (field.state.value || "#3d8bff") === color
                      return <button key={color} type="button" aria-label={label} aria-pressed={selected}
                        onClick={() => field.handleChange(color)}
                        data-selected={selected}
                        className="size-9 flex-none snap-start rounded-full border border-foreground/15 transition-[transform,box-shadow] duration-150 ease-out active:scale-95 data-[selected=true]:scale-110 data-[selected=true]:ring-2 data-[selected=true]:ring-foreground data-[selected=true]:ring-offset-2 data-[selected=true]:ring-offset-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-reduce:transition-none"
                        style={{ backgroundColor: color }}>
                      </button>
                    })}
                  </div>
                </Field>
              )} />
              <folderForm.Field
                name="name"
                children={(field) => {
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
                          errors={field.state.meta.errors.map((err) =>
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
                children={(field) => {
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
                          errors={field.state.meta.errors.map((err) =>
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
                children={(field) => {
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
                          errors={field.state.meta.errors.map((err) =>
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
                selector={(state) => [
                  state.canSubmit,
                  state.isSubmitting,
                ]}
                children={([canSubmit, isSubmitting]) => (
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
        </Body>
      </Content>
    </Root>
  )
}
