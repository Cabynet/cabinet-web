"use client"

import React from "react"
import { useForm } from "@tanstack/react-form"
import { useQueryClient } from "@tanstack/react-query"
import * as z from "zod"
import { AXIOS_INSTANCE } from "@/lib/api-client"
import { tagNameFits, tagNameLimitMessage } from "@/lib/organization-picker"
import { toast } from "@/components/ui/sonner"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"

export function useCreateTagDialog(onCreateTag?: (name: string) => Promise<void>) {
  const queryClient = useQueryClient()
  const [isTagModalOpen, setIsTagModalOpen] = React.useState(false)
  const [isCreatingTag, setIsCreatingTag] = React.useState(false)
  const tagForm = useForm({
    defaultValues: { name: "" },
    validators: {
      onSubmit: z.object({
        name: z.string().refine((name) => !!name.replace(/^#/, "").trim(), "Tag name is required")
          .refine((name) => tagNameFits(name.replace(/^#/, "").trim()), tagNameLimitMessage),
      }),
    },
    onSubmit: async ({ value }) => {
      const name = value.name.replace(/^#/, "").trim()
      if (!name) return
      setIsCreatingTag(true)
      try {
        if (onCreateTag) await onCreateTag(name)
        else await AXIOS_INSTANCE.post("/v1/tags", { name })
        await queryClient.invalidateQueries({ queryKey: ["/v1/tags"] })
        tagForm.reset()
        setIsTagModalOpen(false)
        toast.success(`Tag #${name} created!`)
      } catch {
        toast.error("Failed to create tag")
      } finally {
        setIsCreatingTag(false)
      }
    },
  })
  const openTagDialog = () => {
    tagForm.reset()
    setIsTagModalOpen(true)
  }
  return { isTagModalOpen, setIsTagModalOpen, isCreatingTag, tagForm, openTagDialog }
}

interface TagDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  tagForm: any
  isCreatingTag: boolean
  onClose: () => void
}

export function TagDialog({
  isOpen,
  onOpenChange,
  tagForm,
  isCreatingTag,
  onClose,
}: TagDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>New tag</DialogTitle>
          <DialogDescription>
            Create a tag to organize your items.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            tagForm.handleSubmit()
          }}
          className="flex flex-col gap-4"
        >
          <tagForm.Field
            name="name"
            children={(field: any) => {
              const isInvalid =
                field.state.meta.isTouched && !field.state.meta.isValid
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor={field.name}>Tag name</FieldLabel>
                  <Input
                    id={field.name}
                    name={field.name}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={isInvalid}
                    placeholder="e.g. design, ai, reading"
                    className="text-base md:text-sm"
                    autoFocus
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

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1"
            >
              Cancel
            </Button>
            <tagForm.Subscribe
              selector={(state: any) => [state.canSubmit, state.isSubmitting]}
              children={([canSubmit, isSubmitting]: any) => (
                <Button
                  type="submit"
                  disabled={!canSubmit || isSubmitting || isCreatingTag}
                  className="flex-1"
                >
                  {isSubmitting || isCreatingTag ? (
                    <Spinner className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Create tag"
                  )}
                </Button>
              )}
            />
          </div>
        </form>

      </DialogContent>
    </Dialog>
  )
}
