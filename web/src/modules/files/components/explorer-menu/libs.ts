import { toast } from "sonner";

/** Tree paths may carry a trailing slash for folders; menus want clean paths. */
export const clean = (p: string) => p.replace(/\/$/, "");

export const copy = (text: string, label: string) => {
  navigator.clipboard.writeText(text).then(() => toast.success(label, { description: text }));
};
