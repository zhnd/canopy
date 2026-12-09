import { useEditor } from "@/lib/editor-links";

export function useService() {
  return { editor: useEditor() };
}
