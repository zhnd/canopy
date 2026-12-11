"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

/**
 * A view about git (changes, history) asked for in a plain folder, which is
 * not a repository: a saved page restored there, or another window's place.
 * Shown in place of the view.
 */
export function NotGit() {
  return (
    <div className="m-auto max-w-136 px-10 py-16">
      <h1 className="font-heading text-[24px] font-semibold tracking-tight">这个文件夹不是 git 仓库</h1>
      <p className="mt-4 text-[14px] leading-[1.75] text-muted-foreground">
        它没有改动和提交历史可看，只能浏览文件和搜索内容。在里面运行 git init 后，重新打开窗口就有这些视图了。
      </p>
      <Button variant="outline" size="sm" className="mt-6" asChild>
        <Link href="/" replace scroll={false}>
          转到文件
        </Link>
      </Button>
    </div>
  );
}
