"use client"

import { useState } from "react"
import { CaretDown, Check, FunnelSimple } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, useDrawerCloseAction } from "@/components/ui/drawer"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { CabinetFormat } from "@/lib/cabinet-url"
import { cn } from "@/lib/utils"

const formatOptions: { value: CabinetFormat; label: string }[] = [
  { value: "all", label: "All" }, { value: "links", label: "Links" },
  { value: "notes", label: "Notes" }, { value: "drawings", label: "Drawings" },
  { value: "media", label: "Media" }, { value: "documents", label: "PDFs" },
]

export function BookmarkFormatDrawer({ value, onChange, className }: {
  value: CabinetFormat
  onChange: (value: CabinetFormat) => void
  className?: string
}) {
  const [formatOpen, setFormatOpen] = useState(false)
  const { closeThen, runAfterClose } = useDrawerCloseAction(() => setFormatOpen(false))

  return (
    <Drawer open={formatOpen} onOpenChange={setFormatOpen}>
      <Button variant="outline" className={cn("min-h-11 min-w-11 max-w-full rounded-full px-2.5", className)} aria-haspopup="dialog" aria-expanded={formatOpen} onClick={() => setFormatOpen(true)}>
        <FunnelSimple aria-hidden="true" />
        <span className="truncate"><span className="hidden sm:inline">Format: </span>{formatOptions.find((option) => option.value === value)?.label}</span><CaretDown className="hidden sm:block" />
      </Button>
      <DrawerContent onCloseAutoFocus={runAfterClose} className="pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <DrawerHeader className="shrink-0 text-left">
          <DrawerTitle>Filter by format</DrawerTitle>
          <DrawerDescription>Choose which items to show.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody asChild>
          <ToggleGroup type="single" orientation="vertical" value={value} aria-label="Filter by format" className="w-full px-2" onValueChange={(value) => {
            const option = formatOptions.find((option) => option.value === value)
            if (option) closeThen(() => onChange(option.value))
          }}>
            {formatOptions.map((option) => <ToggleGroupItem key={option.value} value={option.value} onClick={() => setFormatOpen(false)} className="min-h-12 justify-between px-3 text-base">
              {option.label}{value === option.value && <Check aria-hidden="true" className="size-5" />}
            </ToggleGroupItem>)}
          </ToggleGroup>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  )
}
