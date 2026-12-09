export type CommentEditorProps = {
  initial?: string;
  /** The save button's label ("评论", "保存"). */
  submitLabel: string;
  onSave: (text: string) => void;
  onCancel: () => void;
};
