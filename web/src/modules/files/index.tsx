"use client";

import { Panels } from "@/modules/workbench/components/panels";

import { Editor } from "./components/editor";
import { FileTreePane } from "./components/file-tree-pane";

/** Route `/`: the file tree beside the editor. */
export function Files() {
  return <Panels side={<FileTreePane />} main={<Editor />} mainLabel="编辑区" />;
}
