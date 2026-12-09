"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";

// The workbench around every view: providers, title bar, activity bar,
// dialogs, status bar. It stays mounted while the views (the pages here)
// change. It runs only in the browser (static export, data from the Rust
// API, state in IndexedDB), so it is not prerendered.
const Workbench = dynamic(() => import("@/modules/workbench").then((m) => m.Workbench), { ssr: false });

export default function WorkbenchLayout({ children }: { children: ReactNode }) {
  return <Workbench>{children}</Workbench>;
}
