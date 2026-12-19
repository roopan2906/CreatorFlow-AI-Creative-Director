import { useState } from "react";
import type { AgentArtifactView, AgentFileView } from "@creatorflow/shared";
import { Download, Expand, File, Image, RefreshCw, Video } from "lucide-react";
import { ApiError, downloadArtifact, getErrorMessage } from "../../services/api";
import { Alert, Button } from "../common";
import { getMediaUrlState } from "../../utils/media";

function fileKind(file: AgentFileView): "image" | "video" | "audio" | "file" {
  if (file.mimeType.startsWith("image/")) return "image";
  if (file.mimeType.startsWith("video/")) return "video";
  if (file.mimeType.startsWith("audio/")) return "audio";
  return "file";
}

function artifactLabel(artifact: AgentArtifactView): string {
  const media = artifact.mediaType ?? artifact.kind;
  return `Generated ${media} · revision ${artifact.revision}`;
}

function MediaPreview({
  artifact,
  file,
  onOpen,
}: {
  artifact: AgentArtifactView;
  file: AgentFileView;
  onOpen: () => void;
}) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const urlState = getMediaUrlState(file);
  const kind = fileKind(file);
  const label = artifactLabel(artifact);

  if (urlState !== "valid" || previewFailed) {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center bg-zinc-900 p-6 text-center">
        <File className="size-8 text-ink-subtle" aria-hidden="true" />
        <p className="mt-3 text-sm text-zinc-400">
          {urlState === "invalid"
            ? "This media URL is invalid."
            : urlState === "expired"
              ? "This media URL has expired."
              : "The preview could not be loaded."}
        </p>
        <p className="mt-1 max-w-xs text-xs leading-5 text-ink-subtle">
          Refresh the artifact to request a new URL from fal, then try the preview or download
          again.
        </p>
      </div>
    );
  }

  if (kind === "image") {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="group relative block aspect-[4/3] w-full overflow-hidden bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-400"
        aria-label={`Open source preview of ${label}`}
      >
        <img
          src={file.url}
          alt={label}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          loading="lazy"
          onError={() => setPreviewFailed(true)}
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100">
          <Expand className="size-7 text-white" aria-hidden="true" />
        </span>
      </button>
    );
  }

  if (kind === "video") {
    return (
      <video
        src={file.url}
        className="aspect-video w-full bg-black object-contain"
        controls
        preload="metadata"
        aria-label={label}
        onError={() => setPreviewFailed(true)}
      />
    );
  }

  if (kind === "audio") {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center bg-zinc-900 p-6">
        <File className="size-8 text-ink-subtle" aria-hidden="true" />
        <audio
          src={file.url}
          className="mt-5 w-full"
          controls
          preload="metadata"
          aria-label={label}
          onError={() => setPreviewFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className="flex aspect-[4/3] flex-col items-center justify-center bg-zinc-900 p-6 text-center">
      <File className="size-8 text-ink-subtle" aria-hidden="true" />
      <p className="mt-3 text-sm text-zinc-400">{file.mimeType}</p>
      <p className="mt-1 text-xs text-ink-subtle">Preview is not available for this file type.</p>
    </div>
  );
}

interface ArtifactCardProps {
  artifact: AgentArtifactView;
  onRefresh: (artifactId: string) => Promise<AgentArtifactView>;
}

export function ArtifactCard({ artifact, onRefresh }: ArtifactCardProps) {
  const [selectedFile, setSelectedFile] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selectedIndex = selectedFile < artifact.files.length ? selectedFile : 0;
  const file = artifact.files[selectedIndex];

  if (!file) {
    return (
      <Alert variant="info">
        This artifact has no downloadable files in the latest SDK snapshot.
      </Alert>
    );
  }

  const refresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      await onRefresh(artifact.id);
    } catch (refreshError) {
      setError(getErrorMessage(refreshError));
    } finally {
      setRefreshing(false);
    }
  };

  const download = async () => {
    setDownloading(selectedIndex);
    setError(null);
    try {
      const result = await downloadArtifact(artifact.id, selectedIndex);
      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch (downloadError) {
      const message =
        downloadError instanceof ApiError && downloadError.code === "MEDIA_TOO_LARGE"
          ? "This file exceeds the 25 MB proxy limit. Refresh the URL, then use Open source to save it directly."
          : getErrorMessage(downloadError);
      setError(message);
    } finally {
      setDownloading(null);
    }
  };

  const kind = fileKind(file);
  const FileIcon = kind === "image" ? Image : kind === "video" ? Video : File;
  const urlState = getMediaUrlState(file);
  const expired = urlState === "expired";

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#17171a]">
      <div className="relative">
        <MediaPreview
          key={`${artifact.id}-${file.url}`}
          artifact={artifact}
          file={file}
          onOpen={() => window.open(file.url, "_blank", "noopener,noreferrer")}
        />
        {refreshing ? (
          <div
            className="absolute inset-0 flex items-center justify-center bg-black/60"
            role="status"
          >
            <RefreshCw className="size-6 animate-spin text-violet-300" aria-hidden="true" />
            <span className="sr-only">Refreshing media URL</span>
          </div>
        ) : null}
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-zinc-200">{artifactLabel(artifact)}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-xs capitalize text-ink-subtle">
              <FileIcon className="size-3.5" aria-hidden="true" />
              {file.role} · {file.mimeType}
            </p>
          </div>
          <Button
            variant="ghost"
            className="min-h-8 shrink-0 px-2 py-1 text-xs"
            onClick={() => void refresh()}
            isLoading={refreshing}
            title="Retrieve a fresh URL from fal"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Refresh URL
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-subtle">
          <span className="max-w-full truncate">Artifact ID: {artifact.id}</span>
          {file.urlExpiresAt ? (
            <span className={expired ? "text-red-400" : ""}>
              {expired
                ? "URL expired"
                : Number.isFinite(Date.parse(file.urlExpiresAt))
                  ? `URL expires ${new Date(file.urlExpiresAt).toLocaleString()}`
                  : "URL expiry unavailable"}
            </span>
          ) : null}
        </div>

        {artifact.files.length > 1 ? (
          <label className="mt-3 block text-xs text-ink-subtle">
            File
            <select
              value={selectedIndex}
              onChange={(event) => setSelectedFile(Number(event.target.value))}
              className="ml-2 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300"
            >
              {artifact.files.map((item, index) => (
                <option key={`${item.url}-${index}`} value={index}>
                  {index + 1}. {item.mimeType}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="mt-4 flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => void download()}
            isLoading={downloading === selectedIndex}
            disabled={downloading !== null}
          >
            <Download className="size-4" aria-hidden="true" />
            {downloading === selectedIndex ? "Downloading…" : "Download"}
          </Button>
          {urlState === "valid" ? (
            <Button
              variant="secondary"
              onClick={() => window.open(file.url, "_blank", "noopener,noreferrer")}
              title="Open the current source URL in a new tab"
            >
              <Expand className="size-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Open source</span>
            </Button>
          ) : null}
        </div>
        {error ? (
          <div className="mt-3">
            <Alert variant="error" onDismiss={() => setError(null)}>
              {error}
            </Alert>
          </div>
        ) : null}
      </div>
    </article>
  );
}
