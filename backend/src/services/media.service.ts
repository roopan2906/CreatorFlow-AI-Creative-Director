import type { AgentFileView, ArtifactView } from "@creatorflow/shared";
import type { AgentClient } from "@fal-ai/client";
import { HttpError } from "../middleware/http-error.js";
import type { ConversationStore } from "../storage/types.js";
import { serializeArtifact } from "./serializers.js";

const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
};

export interface MediaDownload {
  artifact: ArtifactView;
  file: AgentFileView;
  bytes: Buffer;
  filename: string;
}

export class MediaService {
  constructor(
    private readonly store: ConversationStore,
    private readonly getAgentClient: () => AgentClient,
  ) {}

  async refresh(ownerId: string, artifactId: string): Promise<ArtifactView> {
    await this.store.read((data) => {
      const owned = data.conversations.some(
        (conversation) =>
          conversation.ownerId === ownerId &&
          conversation.artifacts.some((artifact) => artifact.id === artifactId),
      );
      if (!owned) {
        throw new HttpError(404, "ARTIFACT_NOT_FOUND", "Artifact not found.", { artifactId });
      }
    });

    const artifact = serializeArtifact(
      await this.agent().artifacts.retrieve(artifactId, { revision: 1 }),
    );

    return this.store.transaction((data) => {
      const now = new Date().toISOString();
      let updated: ArtifactView | null = null;

      for (const conversation of data.conversations) {
        if (conversation.ownerId !== ownerId) {
          continue;
        }
        for (const [index, existing] of conversation.artifacts.entries()) {
          if (existing.id !== artifactId) {
            continue;
          }
          const record: ArtifactView = {
            ...artifact,
            conversationId: conversation.id,
            responseId: existing.responseId,
            createdAt: existing.createdAt,
            updatedAt: now,
          };
          conversation.artifacts[index] = record;
          updated ??= record;
        }
        for (const message of conversation.messages) {
          if (message.response) {
            message.response.artifacts = message.response.artifacts.map((item) =>
              item.id === artifactId ? artifact : item,
            );
            message.updatedAt = now;
          }
        }
      }

      if (!updated) {
        throw new HttpError(404, "ARTIFACT_NOT_FOUND", "Artifact not found.", { artifactId });
      }
      return updated;
    });
  }

  async download(ownerId: string, artifactId: string, fileIndex: number): Promise<MediaDownload> {
    const artifact = await this.refresh(ownerId, artifactId);
    const file = artifact.files[fileIndex];
    if (!file) {
      throw new HttpError(404, "FILE_NOT_FOUND", "The requested artifact file does not exist.");
    }

    let url: URL;
    try {
      url = new URL(file.url);
    } catch {
      throw new HttpError(
        502,
        "MEDIA_URL_INVALID",
        "The media URL is malformed. Refresh it and try again.",
      );
    }
    if (url.protocol !== "https:") {
      throw new HttpError(502, "MEDIA_URL_INVALID", "The media URL must use HTTPS.");
    }

    let upstream: Response;
    try {
      upstream = await fetch(url, {
        headers: { Accept: file.mimeType },
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new HttpError(504, "MEDIA_DOWNLOAD_TIMEOUT", "The media download timed out.");
      }
      throw new HttpError(
        502,
        "MEDIA_DOWNLOAD_FAILED",
        "The generated file could not be downloaded. Refresh it and try again.",
      );
    }

    if (!upstream.ok) {
      throw new HttpError(
        502,
        "MEDIA_DOWNLOAD_FAILED",
        `The media host returned HTTP ${upstream.status}. Refresh the artifact and try again.`,
      );
    }

    const declaredLength = Number(upstream.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_DOWNLOAD_BYTES) {
      throw new HttpError(413, "MEDIA_TOO_LARGE", "The generated file exceeds the 25 MB limit.");
    }

    const bytes = Buffer.from(await upstream.arrayBuffer());
    if (bytes.byteLength > MAX_DOWNLOAD_BYTES) {
      throw new HttpError(413, "MEDIA_TOO_LARGE", "The generated file exceeds the 25 MB limit.");
    }

    return {
      artifact,
      file,
      bytes,
      filename: downloadFilename(artifact.id, file.mimeType),
    };
  }

  private agent(): AgentClient {
    try {
      return this.getAgentClient();
    } catch (error) {
      throw new HttpError(
        503,
        "AGENT_NOT_CONFIGURED",
        error instanceof Error ? error.message : "The fal Agent client is not configured.",
      );
    }
  }
}

export function downloadFilename(artifactId: string, mimeType: string): string {
  const safeId = artifactId.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80) || "artifact";
  const extension = EXTENSIONS[mimeType.toLowerCase()] ?? "bin";
  return `creatorflow-${safeId}.${extension}`;
}
