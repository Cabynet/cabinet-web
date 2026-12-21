import { DotsSixVertical } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getNearestNodeFromDOMNode,
  $getNodeByKey, $getRoot, $getSelection, $isRangeSelection, HISTORY_PUSH_TAG,
} from "lexical";


function scrollContainer(element: HTMLElement) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight) {
      return parent;
    }
  }
  return document.scrollingElement;
}

export function MobileBlockPlugin() {
  const [editor] = useLexicalComposerContext();
  const [block, setBlock] = useState<{ key: string; top: number } | null>(null);
  const controls = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const drag = useRef<{
    id: number; key: string; startY: number; x: number; y: number;
    target: HTMLElement | null; before: boolean; moved: boolean;
  } | null>(null);

  useEffect(() => {
    let key: string | undefined;
    function refresh() {
      if (drag.current) return;
      const root = editor.getRootElement();
      const anchor = controls.current?.parentElement;
      if (!root || !anchor) return;
      const nodeKey = editor.getEditorState().read(() => {
        const selection = $getSelection();
        const selected = $isRangeSelection(selection)
          ? selection.anchor.getNode().getTopLevelElement()
          : selection?.getNodes()[0]?.getTopLevelElement();
        const previous = key ? $getNodeByKey(key) : null;
        return (selected ?? previous ?? $getRoot().getFirstChild())?.getKey();
      });
      key = nodeKey;
      const element = key && editor.getElementByKey(key);
      if (!element || !key) return;
      const style = getComputedStyle(element);
      const lineHeight = Number.parseFloat(style.lineHeight);
      const firstLineHeight = Number.isFinite(lineHeight)
        ? lineHeight
        : Number.parseFloat(style.fontSize) * 1.2;
      const top = element.getBoundingClientRect().top - anchor.getBoundingClientRect().top
        + (firstLineHeight - 36) / 2;
      const next = { key, top: Math.round(top) };
      setBlock((current) => current?.key === next.key && current.top === next.top ? current : next);
    }
    const observer = new ResizeObserver(refresh);
    const unregisterRoot = editor.registerRootListener((root, previous) => {
      if (previous) observer.unobserve(previous);
      if (root) observer.observe(root);
      refresh();
    });
    const unregisterUpdate = editor.registerUpdateListener(refresh);
    return () => {
      observer.disconnect();
      unregisterRoot();
      unregisterUpdate();
      cancelAnimationFrame(frame.current);
    };
  }, [editor]);

  function track() {
    const state = drag.current;
    const root = editor.getRootElement();
    const anchor = controls.current?.parentElement;
    if (!state?.moved || !root || !anchor || !line.current || !preview.current) return;
    const scroll = scrollContainer(root);
    const bounds = scroll?.getBoundingClientRect();
    const top = Math.max(0, bounds?.top ?? 0);
    const bottom = Math.min(window.innerHeight, bounds?.bottom ?? window.innerHeight);
    if (scroll && state.y < top + 48) scroll.scrollTop -= 12;
    if (scroll && state.y > bottom - 48) scroll.scrollTop += 12;

    const children = Array.from(root.children) as HTMLElement[];
    state.target = children.find((item) => state.y < item.getBoundingClientRect().bottom) ?? children.at(-1) ?? null;
    const rect = state.target?.getBoundingClientRect();
    const origin = anchor.getBoundingClientRect();
    if (rect) {
      state.before = state.y < rect.top + rect.height / 2;
      line.current.hidden = false;
      line.current.style.transform = `translateY(${(state.before ? rect.top : rect.bottom) - origin.top}px)`;
    }
    preview.current.hidden = false;
    preview.current.style.transform = `translate(${Math.max(8, Math.min(state.x + 14, innerWidth - 160))}px, ${Math.max(0, state.y - 40)}px)`;
    frame.current = requestAnimationFrame(track);
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (!block || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, key: block.key, startY: event.clientY, x: event.clientX, y: event.clientY, target: null, before: true, moved: false };
    if (preview.current) preview.current.textContent = editor.getElementByKey(block.key)?.textContent?.trim() || "Block";
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    state.x = event.clientX;
    state.y = event.clientY;
    if (!state.moved && Math.abs(state.y - state.startY) >= 6) {
      state.moved = true;
      track();
    }
  }

  function finish(event: PointerEvent<HTMLButtonElement>, drop: boolean) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    cancelAnimationFrame(frame.current);
    if (line.current) line.current.hidden = true;
    if (preview.current) preview.current.hidden = true;
    const target = state.target;
    if (!drop || !target) return;
    editor.update(() => {
      const source = $getNodeByKey(state.key);
      const destination = $getNearestNodeFromDOMNode(target)?.getTopLevelElement();
      if (!source || !destination || source === destination) return;
      if (state.before) destination.insertBefore(source);
      else destination.insertAfter(source);
    }, { tag: HISTORY_PUSH_TAG });
  }


  return (
    <>
      <div ref={controls} className="absolute start-0 z-10 flex flex-col md:hidden" style={{ top: block?.top ?? 0 }} hidden={!block}>
        {block && <>
          <button type="button" aria-label="Drag block to reorder" className="flex size-9 touch-none items-center justify-center rounded-md text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            onPointerDown={start} onPointerMove={move} onPointerUp={(event) => finish(event, true)}
            onPointerCancel={(event) => finish(event, false)} onLostPointerCapture={(event) => finish(event, false)}>
            <DotsSixVertical size={18} aria-hidden="true" />
          </button>
        </>}
      </div>
      <div ref={line} hidden aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-0 z-20 h-0.5 rounded-full bg-ring" />
      <div ref={preview} hidden aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-50 w-36 truncate rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md" />
    </>
  );
}
