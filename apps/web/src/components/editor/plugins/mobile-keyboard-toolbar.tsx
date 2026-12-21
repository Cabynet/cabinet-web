import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getSelection, $isRangeSelection, FORMAT_TEXT_COMMAND, REDO_COMMAND, UNDO_COMMAND } from "lexical";
import { ArrowUUpLeft, ArrowUUpRight, Image, Keyboard, Plus, TextB, TextItalic, TextUnderline } from "@phosphor-icons/react";
import { useImageFilePicker } from "@/components/editor/plugins/block-insert/insert-image-plugin";
import { useComponentPickerOptions } from "@/components/editor/plugins/component-picker/component-picker-plugin";

export function MobileKeyboardToolbar() {
  const [editor] = useLexicalComposerContext();
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null);
  const [formats, setFormats] = useState({ bold: false, italic: false, underline: false });
  const [pickerOpen, setPickerOpen] = useState(false);
  const options = useComponentPickerOptions();
  const image = useImageFilePicker();

  useEffect(() => {
    const viewport = window.visualViewport;
    function update() {
      const root = editor.getRootElement();
      const focused = root && document.activeElement && root.contains(document.activeElement);
      if (!viewport || !focused || window.innerWidth >= 768 || window.innerHeight - viewport.height < 100) {
        setPosition(null);
        return;
      }
      setPosition({ top: viewport.offsetTop + viewport.height, left: viewport.offsetLeft, width: viewport.width });
    }
    const unregister = editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        setFormats({
          bold: $isRangeSelection(selection) && selection.hasFormat("bold"),
          italic: $isRangeSelection(selection) && selection.hasFormat("italic"),
          underline: $isRangeSelection(selection) && selection.hasFormat("underline"),
        });
      });
      update();
    });
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    update();
    return () => {
      unregister();
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
    };
  }, [editor]);

  if (!position) return null;
  const button = "flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-secondary aria-pressed:text-foreground";
  return createPortal(
    <div className="fixed z-50 -translate-y-full border-t border-border bg-background shadow-sm md:hidden" style={position}>
      {pickerOpen && <div role="region" aria-label="Insert block options" className="grid max-h-[min(36dvh,17rem)] grid-cols-2 gap-1 overflow-y-auto overscroll-contain p-2">
        {options.map((item) => <button key={item.value} type="button"
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-md px-3 text-left text-sm text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => { setPickerOpen(false); item.onSelect(""); }}>
          {item.icon}<span className="min-w-0 truncate">{item.label}</span>
        </button>)}
      </div>}
      <div role="toolbar" aria-label="Note editing" className="flex items-center overflow-x-auto overscroll-x-contain px-2"
        onPointerDown={(event) => event.preventDefault()}>
      <button type="button" aria-label="Insert block" aria-expanded={pickerOpen} className={button} onClick={() => setPickerOpen((open) => !open)}><Plus size={20} /></button>
      <button type="button" aria-label="Insert image" className={button} onClick={image.pick}><Image size={20} /></button>
      {(["bold", "italic", "underline"] as const).map((format) => {
        const Icon = { bold: TextB, italic: TextItalic, underline: TextUnderline }[format];
        return <button key={format} type="button" aria-label={format} aria-pressed={formats[format]} className={button}
          onClick={() => { editor.dispatchCommand(FORMAT_TEXT_COMMAND, format); editor.focus(); }}><Icon size={20} /></button>;
      })}
      <button type="button" aria-label="Undo" className={button} onClick={() => { editor.dispatchCommand(UNDO_COMMAND, undefined); editor.focus(); }}><ArrowUUpLeft size={20} /></button>
      <button type="button" aria-label="Redo" className={button} onClick={() => { editor.dispatchCommand(REDO_COMMAND, undefined); editor.focus(); }}><ArrowUUpRight size={20} /></button>
      <button type="button" aria-label="Hide keyboard" className={button} onClick={() => editor.getRootElement()?.blur()}><Keyboard size={20} /></button>
      {image.input}
      </div>
    </div>, document.body,
  );
}
