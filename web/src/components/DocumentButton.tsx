import { useEffect, useState } from "react";
import { Download, Eye, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getDocumentFile, queryClient, send } from "../api";
import { Confirm, Modal } from "./common";
import { Button } from "./ui/button";

function DocumentViewer({
  id,
  title,
  kind,
  attachedTo,
  onClose,
}: {
  id: string;
  title: string;
  kind: "identity" | "receipt";
  attachedTo?: string;
  onClose: () => void;
}) {
  const [file, setFile] = useState<{
    url: string;
    mime: string;
    name: string;
  }>();
  const [error, setError] = useState("");
  const [removeOpener, setRemoveOpener] = useState<HTMLElement>();
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void getDocumentFile(id, controller.signal)
      .then(({ blob, mime, name }) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setFile({ url: objectUrl, mime, name });
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);
  return (
    <Modal
      title={title}
      description="Құжатты көріңіз немесе құрылғыңызға жүктеп алыңыз."
      onClose={onClose}
      className="document-modal"
    >
      {error && (
        <p role="alert" className="field-error">
          {error} Терезені жауып, қайта ашып көріңіз.
        </p>
      )}
      {!file && !error && (
        <p role="status">
          <LoaderCircle className="spin" size={24} /> Құжат жүктелуде…
        </p>
      )}
      <div className="document-actions">
        {file && (
          <Button asChild>
            <a href={file.url} download={file.name}>
              <Download size={22} /> Жүктеп алу
            </a>
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose}>
          Жабу
        </Button>
        {attachedTo && (
          <Button
            type="button"
            variant="outline"
            onClick={(event) => setRemoveOpener(event.currentTarget)}
          >
            <Trash2 size={18} /> Файлды алып тастау
          </Button>
        )}
      </div>
      {file && (
        <>
          <p className="small-note">
            Құжат көрінбесе, «Жүктеп алу» батырмасын басыңыз.
          </p>
          <div className="document-preview">
            {file.mime === "application/pdf" ? (
              <iframe title={title} src={file.url} />
            ) : (
              <img
                alt={title}
                src={file.url}
                onError={() => setError("Суретті көрсету мүмкін болмады.")}
              />
            )}
          </div>
        </>
      )}
      {removeOpener && attachedTo && (
        <Confirm
          title="Тіркелген файлды алып тастау керек пе?"
          description={
            kind === "identity"
              ? "Қатысушының карточкасы мен мәліметтері сақталады."
              : "Төлем, оның сомасы және чек нөмірі сақталады."
          }
          confirmLabel="Файлды алып тастау"
          opener={removeOpener}
          onClose={() => setRemoveOpener(undefined)}
          onConfirm={async () => {
            await send(
              `/documents/${id}/attachment`,
              { kind, recordId: attachedTo },
              "DELETE",
            );
            await queryClient.invalidateQueries({ queryKey: ["participant"] });
            toast.success("Файл алып тасталды.");
            onClose();
          }}
        />
      )}
    </Modal>
  );
}
export function DocumentButton({
  documentId,
  kind,
  attachedTo,
  compact = false,
}: {
  documentId: string;
  kind: "identity" | "receipt";
  attachedTo?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const title = kind === "identity" ? "Жеке куәлік" : "Төлем чегі";
  return (
    <>
      <Button
        type="button"
        size={compact ? "sm" : "default"}
        variant="outline"
        onClick={() => setOpen(true)}
      >
        <Eye size={20} />{" "}
        {kind === "identity" ? "Куәлікті көрсету" : "Чекті көрсету"}
      </Button>
      {open && (
        <DocumentViewer
          key={documentId}
          id={documentId}
          title={title}
          kind={kind}
          attachedTo={attachedTo}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
