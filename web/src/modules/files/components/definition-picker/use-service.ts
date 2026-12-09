import { useDefinitionStore } from "../../definition";
import { useOpenFile } from "../../navigation";

export function useService() {
  const name = useDefinitionStore((s) => s.name);
  const candidates = useDefinitionStore((s) => s.candidates);
  const close = useDefinitionStore((s) => s.close);
  const openFile = useOpenFile();
  const onOpen = (path: string, line: number) => {
    close();
    openFile(path, line);
  };
  return { name, candidates, close, onOpen };
}
