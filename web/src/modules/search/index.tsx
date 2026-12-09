"use client";

import { Editor } from "@/modules/files/components/editor";
import { Panels } from "@/modules/workbench/components/panels";

import { SearchPane } from "./components";

/** Route `/search`: content search beside the editor. */
export function Search() {
  return <Panels side={<SearchPane />} main={<Editor />} mainLabel="编辑区" />;
}
