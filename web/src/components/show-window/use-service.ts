import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect } from "react";

export function useService() {
  // After the first render. Not after a frame: WebKit runs no animation
  // frames in a hidden window, so it would wait for the window to show.
  useEffect(() => {
    void getCurrentWindow().show();
  }, []);
}
