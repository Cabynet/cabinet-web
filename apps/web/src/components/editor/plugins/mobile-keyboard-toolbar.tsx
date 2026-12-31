import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { $isListItemNode } from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $copyNode, $createParagraphNode, $findMatchingParent, $getRoot, $getSelection, $getSlot, $getSlotNames,
  $isElementNode, $isParagraphNode, $isRangeSelection, $isSlotHost, $setSelection, $setSlot, FORMAT_TEXT_COMMAND,
  HISTORY_PUSH_TAG, REDO_COMMAND, UNDO_COMMAND, type BaseSelection, type LexicalNode,
} from "lexical";
import {
  ArrowDown, ArrowUUpLeft, ArrowUUpRight, ArrowUp, Copy, Keyboard, Plus,
  SquaresFour, TextB, TextItalic, TextUnderline, TextAa, Trash,
} from "@phosphor-icons/react";
import { useFormatStateValue } from "@/components/editor/extensions/format-state";
import {
  useComponentPickerOptions,
  type ComponentPickerItem,
} from "@/components/editor/plugins/component-picker/component-picker-plugin";
import { Button } from "@/components/editor/ui/button";
import { cn } from "@/lib/utils";

const textBlockTypes = new Set([
  "paragraph", "h1", "h2", "h3", "quote", "bulleted-list", "numbered-list", "check-list", "code-block",
]);
const formatButtons = [
  ["bold", TextB],
  ["italic", TextItalic],
  ["underline", TextUnderline],
] as const;

type Panel = {
  kind: "insert" | "block" | "convert";
  selection: BaseSelection | null;
  block: { canMoveUp: boolean; canMoveDown: boolean; excerpt: string } | null;
};
type BlockAction = "up" | "down" | "duplicate" | "delete";
type Position = { top: number; left: number; width: number; height: number; keyboard: boolean };

function $selectedBlock(selection: BaseSelection | null, includeListItems = false) {
  const node = $isRangeSelection(selection) ? selection.anchor.getNode() : selection?.getNodes()[0];
  const block = node?.getTopLevelElement();
  if (block?.getParent() !== $getRoot()) return null;
  return includeListItems && node ? $findMatchingParent(node, $isListItemNode) ?? block : block;
}

function $copyBlock(node: LexicalNode): LexicalNode {
  const copy = $copyNode(node);
  if ($isElementNode(node) && $isElementNode(copy)) copy.append(...node.getChildren().map($copyBlock));
  if ($isSlotHost(copy)) {
    for (const name of $getSlotNames(node)) {
      const slot = $getSlot(node, name);
      if (slot) $setSlot(copy, name, $copyBlock(slot));
    }
  }
  return copy;
}

export function MobileKeyboardToolbar() {
  const [editor] = useLexicalComposerContext();
  const options = useComponentPickerOptions();
  const formats = useFormatStateValue("formats");
  const [position, setPosition] = useState<Position | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const closePanel = useCallback(() => setPanel(null), []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const mobile = window.matchMedia("(width < 48rem)");
    let focusFrame = 0;

    function update() {
      const active = document.activeElement;
      if (!mobile.matches || !(editor.getRootElement()?.contains(active) || toolbar.current?.contains(active))) {
        setPosition(null);
        closePanel();
        return;
      }
      const height = viewport?.height ?? window.innerHeight;
      const next = {
        top: (viewport?.offsetTop ?? 0) + height,
        left: viewport?.offsetLeft ?? 0,
        width: viewport?.width ?? window.innerWidth,
        height,
        keyboard: window.innerHeight - height > 100 && (viewport?.scale ?? 1) === 1,
      };
      setPosition((current) =>
        current?.top === next.top && current.left === next.left && current.width === next.width &&
        current.height === next.height && current.keyboard === next.keyboard ? current : next,
      );
    }

    function afterFocusChange() {
      cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(update);
    }

    const unregisterRoot = editor.registerRootListener((root, previous) => {
      previous?.removeEventListener("beforeinput", closePanel);
      previous?.removeEventListener("pointerdown", closePanel);
      root?.addEventListener("beforeinput", closePanel);
      root?.addEventListener("pointerdown", closePanel);
    });
    document.addEventListener("focusin", afterFocusChange);
    document.addEventListener("focusout", afterFocusChange);
    mobile.addEventListener("change", update);
    window.addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    update();
    return () => {
      const root = editor.getRootElement();
      root?.removeEventListener("beforeinput", closePanel);
      root?.removeEventListener("pointerdown", closePanel);
      unregisterRoot();
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("focusin", afterFocusChange);
      document.removeEventListener("focusout", afterFocusChange);
      mobile.removeEventListener("change", update);
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
    };
  }, [editor, closePanel]);

  function togglePanel(next: "insert" | "block") {
    if (panel?.kind === next || (panel?.kind === "convert" && next === "block")) {
      editor.focus();
      closePanel();
      return;
    }
    const context = panel ?? editor.read("latest", () => {
      const selection = $getSelection()?.clone() ?? null;
      const node = $selectedBlock(selection, true);
      return {
        selection,
        block: node ? {
          canMoveUp: !!node.getPreviousSibling(),
          canMoveDown: !!node.getNextSibling(),
          excerpt: node.getTextContent().trim().slice(0, 80),
        } : null,
      };
    });
    setPanel({ ...context, kind: next });
  }

  function chooseBlock(item: ComponentPickerItem) {
    if (!panel) return;
    const { selection, kind } = panel;
    closePanel();
    editor.update(() => {
      if (selection) $setSelection(selection);
      if (kind === "insert" && textBlockTypes.has(item.value)) {
        const block = $selectedBlock($getSelection());
        if (block && !($isParagraphNode(block) && block.isEmpty())) {
          const paragraph = $createParagraphNode();
          block.insertAfter(paragraph);
          paragraph.select();
        }
      }
      item.onSelect("");
    }, { tag: HISTORY_PUSH_TAG });
  }

  function editBlock(action: BlockAction) {
    if (!panel) return;
    const { selection } = panel;
    closePanel();
    editor.update(() => {
      const block = $selectedBlock(selection, true);
      if (!block) return;
      $setSelection(selection);
      if (action === "up") {
        block.getPreviousSibling()?.insertBefore(block);
      } else if (action === "down") {
        block.getNextSibling()?.insertAfter(block);
      } else if (action === "duplicate") {
        const copy = $copyBlock(block);
        block.insertAfter(copy);
        if ($isElementNode(copy)) copy.selectEnd();
        else copy.selectNext();
      } else {
        block.remove();
        if ($getRoot().isEmpty()) {
          const paragraph = $createParagraphNode();
          $getRoot().append(paragraph);
          paragraph.select();
        }
      }
    }, { tag: HISTORY_PUSH_TAG });
    editor.focus();
  }

  function finishEditing() {
    closePanel();
    editor.getRootElement()?.blur();
    if (toolbar.current?.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  if (!position) return null;
  const block = panel?.block;
  const mode = panel?.kind;
  const blockPanelOpen = mode === "block" || mode === "convert";
  const actionButton = "min-h-11 min-w-0 justify-start gap-2 rounded-md px-2.5";
  const iconButton = "size-11 rounded-md text-muted-foreground aria-pressed:bg-secondary aria-pressed:text-foreground";
  const panelTitle = mode === "block" ? "Block actions" : mode === "convert" ? "Change block type" : "Insert block options";

  return createPortal(
    <div
      ref={toolbar}
      className={cn("fixed z-50 -translate-y-full border-t border-border bg-background md:hidden",
        !position.keyboard && "pb-[env(safe-area-inset-bottom)]")}
      style={{ top: position.top, left: position.left, width: position.width }}
      onMouseDown={(event) => event.preventDefault()}
    >
      {panel && (
        <section id={panelId} aria-label={panelTitle} className="border-b border-border px-2 pb-2 pt-1">
          <div className="flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <p className="text-sm font-medium">{mode === "insert" ? "Add to note" : panelTitle}</p>
              {blockPanelOpen && block?.excerpt && <p className="truncate text-xs text-muted-foreground">{block.excerpt}</p>}
            </div>
            <Button variant="ghost" className="min-h-11 text-muted-foreground" onClick={() => { editor.focus(); closePanel(); }}>Close</Button>
          </div>
          <div className="grid grid-cols-2 gap-1 overflow-y-auto overscroll-contain" style={{ maxHeight: Math.min(position.height * 0.37, 272) }}>
            {mode === "block" ? (
              <>
                <Button variant="ghost" className={actionButton} disabled={!block} onClick={() => setPanel({ ...panel, kind: "convert" })}><TextAa /> Change type</Button>
                <Button variant="ghost" className={actionButton} disabled={!block} onClick={() => editBlock("duplicate")}><Copy /> Duplicate</Button>
                <Button variant="ghost" className={actionButton} disabled={!block?.canMoveUp} onClick={() => editBlock("up")}><ArrowUp /> Move up</Button>
                <Button variant="ghost" className={actionButton} disabled={!block?.canMoveDown} onClick={() => editBlock("down")}><ArrowDown /> Move down</Button>
                <Button variant="ghost" className={cn(actionButton, "text-destructive")} disabled={!block} onClick={() => editBlock("delete")}><Trash /> Delete block</Button>
              </>
            ) : options.filter((item) => mode !== "convert" || textBlockTypes.has(item.value)).map((item) => (
              <Button key={item.value} variant="ghost" className={actionButton} onClick={() => chooseBlock(item)}>
                {item.icon}<span className="truncate">{item.label}</span>
              </Button>
            ))}
          </div>
        </section>
      )}
      <div role="toolbar" aria-label="Note editing" className="flex items-center gap-1 px-2 py-1">
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain">
          <Button variant="secondary" aria-label="Insert block" aria-expanded={mode === "insert"} aria-controls={mode === "insert" ? panelId : undefined}
            className="min-h-11 rounded-md" onClick={() => togglePanel("insert")}><Plus /> Add</Button>
          <Button variant="ghost" aria-label="Block actions" aria-expanded={blockPanelOpen}
            aria-controls={blockPanelOpen ? panelId : undefined}
            className="min-h-11 rounded-md" onClick={() => togglePanel("block")}><SquaresFour /> Block</Button>
          {formatButtons.map(([format, Icon]) => (
            <Button key={format} variant="ghost" size="icon" aria-label={format} aria-pressed={formats.includes(format)} className={iconButton}
              onClick={() => { editor.dispatchCommand(FORMAT_TEXT_COMMAND, format); editor.focus(); }}><Icon /></Button>
          ))}
          <Button variant="ghost" size="icon" aria-label="Undo" className={iconButton} onClick={() => { editor.dispatchCommand(UNDO_COMMAND, undefined); editor.focus(); }}><ArrowUUpLeft /></Button>
          <Button variant="ghost" size="icon" aria-label="Redo" className={iconButton} onClick={() => { editor.dispatchCommand(REDO_COMMAND, undefined); editor.focus(); }}><ArrowUUpRight /></Button>
        </div>
        <Button variant="ghost" size="icon" aria-label={position.keyboard ? "Hide keyboard" : "Close editing toolbar"}
          className={iconButton} onClick={finishEditing}><Keyboard /></Button>
      </div>
    </div>, document.body,
  );
}
