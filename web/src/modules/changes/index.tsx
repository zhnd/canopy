"use client";

import { Panels } from "@/modules/workbench/components/panels";

import { ChangeReview, ChangesPane } from "./components";

/** Route `/changes`: the changed files, each reviewed in the main area. */
export function Changes() {
  return <Panels side={<ChangesPane />} main={<ChangeReview />} mainLabel="改动审阅" />;
}
