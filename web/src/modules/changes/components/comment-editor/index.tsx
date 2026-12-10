"use client";

import { FilePenLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";

import type { CommentEditorProps } from "./types";
import { useService } from "./use-service";

/** Writing or editing a comment: ⌘Enter saves, Esc cancels. */
export function CommentEditor(props: CommentEditorProps) {
  const { submitLabel, onCancel } = props;
  const { text, setText, empty, save, onKeyDown, box, suggest, canSuggest } = useService(props);
  return (
    <div className="flex flex-col gap-2">
      <textarea
        // biome-ignore lint/a11y/noAutofocus: the box opens because the user asked to write
        autoFocus
        ref={box}
        aria-label="评论内容"
        placeholder={canSuggest ? "写给 agent 的修改意见…（⌘G 插入修改建议）" : "写给 agent 的修改意见…"}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        rows={3}
        className="min-h-16 w-full resize-y rounded-md border border-input bg-island px-2.5 py-2 font-sans text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
      />
      <div className="flex items-center justify-end gap-2">
        <span className="mr-auto flex items-center gap-1 text-[11px] text-muted-foreground">
          <Kbd>⌘</Kbd>
          <Kbd>Enter</Kbd>
          保存，
          <Kbd>Esc</Kbd>
          取消
        </span>
        {canSuggest && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-[12.5px] text-muted-foreground"
            title="插入修改建议：直接写出这几行应改成什么（⌘G）"
            onClick={suggest}
          >
            <FilePenLine className="size-3.5" />
            建议修改
          </Button>
        )}
        <Button variant="ghost" size="sm" className="h-7 px-2.5 text-[12.5px]" onClick={onCancel}>
          取消
        </Button>
        <Button size="sm" className="h-7 px-3 text-[12.5px]" disabled={empty} onClick={save}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
