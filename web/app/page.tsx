"use client";

import dynamic from "next/dynamic";

// Everything is client-side (static export, data from the Rust API); skip
// prerendering so the highlighter and tree never run at build time.
const App = dynamic(() => import("@/components/App").then((m) => m.App), { ssr: false });

export default function Page() {
  return <App />;
}
