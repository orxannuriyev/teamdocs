"use client";

import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import {
  Bold,
  Code2,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { HEADING_LEVELS } from "@/lib/editor-extensions";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
const shortcut = (keys: string) => (isMac ? keys.replace("Mod", "⌘").replace("Shift+", "⇧") : keys.replace("Mod", "Ctrl"));

export function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      bulletList: editor.isActive("bulletList"),
      orderedList: editor.isActive("orderedList"),
      blockquote: editor.isActive("blockquote"),
      codeBlock: editor.isActive("codeBlock"),
      heading: HEADING_LEVELS.find((level) => editor.isActive("heading", { level })) ?? 0,
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex items-center gap-0.5 overflow-x-auto rounded-lg bg-sheet px-1.5 py-1 shadow-sheet ring-1 ring-rule/60 [scrollbar-width:none] sm:flex-wrap"
    >
      <ToolButton icon={Undo2} label="Undo" keys="Mod+Z" disabled={!active.canUndo} onClick={() => chain().undo().run()} />
      <ToolButton icon={Redo2} label="Redo" keys="Mod+Shift+Z" disabled={!active.canRedo} onClick={() => chain().redo().run()} />
      <Divider />
      <label className="sr-only" htmlFor="text-style">
        Text style
      </label>
      <select
        id="text-style"
        value={active.heading}
        onChange={(event) => {
          const level = Number(event.target.value);
          if (level === 0) chain().setParagraph().run();
          else chain().setHeading({ level: level as (typeof HEADING_LEVELS)[number] }).run();
        }}
        className="h-8 shrink-0 rounded-md bg-transparent px-2 text-sm font-medium hover:bg-ink/5"
      >
        <option value={0}>Normal text</option>
        {HEADING_LEVELS.map((level) => (
          <option key={level} value={level}>
            Heading {level}
          </option>
        ))}
      </select>
      <Divider />
      <ToolButton icon={Bold} label="Bold" keys="Mod+B" active={active.bold} onClick={() => chain().toggleBold().run()} />
      <ToolButton icon={Italic} label="Italic" keys="Mod+I" active={active.italic} onClick={() => chain().toggleItalic().run()} />
      <ToolButton
        icon={Underline}
        label="Underline"
        keys="Mod+U"
        active={active.underline}
        onClick={() => chain().toggleUnderline().run()}
      />
      <ToolButton
        icon={Strikethrough}
        label="Strikethrough"
        keys="Mod+Shift+S"
        active={active.strike}
        onClick={() => chain().toggleStrike().run()}
      />
      <Divider />
      <ToolButton
        icon={List}
        label="Bulleted list"
        keys="Mod+Shift+8"
        active={active.bulletList}
        onClick={() => chain().toggleBulletList().run()}
      />
      <ToolButton
        icon={ListOrdered}
        label="Numbered list"
        keys="Mod+Shift+7"
        active={active.orderedList}
        onClick={() => chain().toggleOrderedList().run()}
      />
      <Divider />
      <ToolButton icon={Quote} label="Quote" active={active.blockquote} onClick={() => chain().toggleBlockquote().run()} />
      <ToolButton icon={Code2} label="Code block" active={active.codeBlock} onClick={() => chain().toggleCodeBlock().run()} />
      <ToolButton icon={Minus} label="Divider line" onClick={() => chain().setHorizontalRule().run()} />
    </div>
  );
}

function ToolButton({
  icon: Icon,
  label,
  keys,
  active,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  keys?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const tooltip = keys ? `${label} (${shortcut(keys)})` : label;
  return (
    <button
      type="button"
      aria-label={label}
      title={tooltip}
      aria-pressed={active === undefined ? undefined : active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()} // Keep the editor's selection.
      onClick={onClick}
      className={`grid size-8 shrink-0 place-items-center rounded-md transition-colors disabled:opacity-35 ${
        active ? "bg-ink text-white" : "text-ink hover:bg-ink/5"
      }`}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-rule" />;
}
