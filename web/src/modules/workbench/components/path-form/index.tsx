"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import type { PathFormProps } from "./types";
import { useService } from "./use-service";

/** Typed path; its own component so a keystroke re-renders only the box. Escape gives up. */
export function PathForm(props: PathFormProps) {
  const { busy, className } = props;
  const { path, value, submit, change, keyDown } = useService(props);
  return (
    <form className={cn("flex gap-2", className)} onSubmit={submit}>
      <Input
        autoFocus
        value={path}
        onChange={change}
        onKeyDown={keyDown}
        placeholder="文件夹路径，例如 ~/code/my-repo"
        className="h-8 font-mono text-xs"
        spellCheck={false}
      />
      <Button type="submit" size="sm" disabled={!value || busy}>
        添加
      </Button>
    </form>
  );
}
