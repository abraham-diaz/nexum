import { useState, useRef, useCallback, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Check, Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import TiptapEditor, { type TiptapEditorHandle } from "@/components/editor/TiptapEditor";
import { useDocument, useUpdateDocument } from "@/hooks/use-documents";
import { useRecentItems } from "@/hooks/use-recent";

export default function DocumentView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: doc, isLoading, error } = useDocument(id!);
  const updateMutation = useUpdateDocument();

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState("");
  const [saved, setSaved] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<TiptapEditorHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const [pendingImport, setPendingImport] = useState<{ name: string; markdown: string } | null>(
    null
  );

  const { addItem: addRecent } = useRecentItems();

  useEffect(() => {
    if (doc) setTitleValue(doc.title);
  }, [doc]);

  useEffect(() => {
    if (doc) {
      addRecent({
        id: doc.id,
        type: "document",
        name: doc.title,
        path: `/documents/${doc.id}`,
      });
    }
  }, [doc?.id, doc?.title]);

  const saveContent = useCallback(
    (content: unknown) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        updateMutation.mutate(
          { id: id!, data: { content } },
          {
            onSuccess: () => {
              setSaved(true);
              setTimeout(() => setSaved(false), 2000);
            },
          }
        );
      }, 1000);
    },
    [id, updateMutation]
  );

  const saveTitle = () => {
    setEditingTitle(false);
    const trimmed = titleValue.trim();
    if (trimmed && trimmed !== doc?.title) {
      updateMutation.mutate({ id: id!, data: { title: trimmed } });
    } else if (doc) {
      setTitleValue(doc.title);
    }
  };

  const exportMarkdown = () => {
    const markdown = editorRef.current?.getMarkdown() ?? "";
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(doc?.title || "documento").trim()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setPendingImport({ name: file.name, markdown: String(reader.result ?? "") });
    };
    reader.readAsText(file, "utf-8");
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    editorRef.current?.setMarkdown(pendingImport.markdown);
    setPendingImport(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-destructive">Failed to load document.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-1 sm:gap-3 shrink-0 pb-4">
        <Button variant="ghost" size="icon" aria-label="Volver" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>

        {editingTitle ? (
          <Input
            ref={titleInputRef}
            value={titleValue}
            onChange={(e) => setTitleValue(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") saveTitle();
              if (e.key === "Escape") {
                setTitleValue(doc.title);
                setEditingTitle(false);
              }
            }}
            className="text-2xl font-bold h-auto py-0 border-none shadow-none focus-visible:ring-1 max-w-md"
            autoFocus
          />
        ) : (
          <h1
            className="min-w-0 truncate text-xl sm:text-2xl font-bold tracking-tight cursor-pointer hover:text-muted-foreground transition-colors"
            onClick={() => setEditingTitle(true)}
          >
            {doc.title}
          </h1>
        )}

        {saved && (
          <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
            <Check className="h-3 w-3" />
            <span className="max-sm:sr-only">Saved</span>
          </span>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".md,.markdown,text/markdown,text/plain"
          className="hidden"
          onChange={handleFileSelected}
        />
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto gap-1.5"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" />
          <span className="max-sm:sr-only">Importar .md</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5"
          onClick={exportMarkdown}
        >
          <Download className="h-4 w-4" />
          <span className="max-sm:sr-only">Exportar .md</span>
        </Button>
      </div>

      {/* Editor */}
      <div className="document-light rounded-lg sm:p-6 shadow-sm flex-1 min-h-0 overflow-y-auto">
        <TiptapEditor ref={editorRef} content={doc.content} onUpdate={saveContent} />
      </div>

      {/* Import confirmation */}
      <Dialog
        open={!!pendingImport}
        onOpenChange={(open) => {
          if (!open) setPendingImport(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Importar Markdown</DialogTitle>
            <DialogDescription>
              Esto reemplazará todo el contenido actual del documento por el de{" "}
              <strong>{pendingImport?.name}</strong>. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancelar</Button>
            </DialogClose>
            <Button onClick={confirmImport}>Importar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
