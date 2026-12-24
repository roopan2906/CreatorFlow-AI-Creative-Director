import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ArtifactView } from "@creatorflow/shared";
import { Images, Plus } from "lucide-react";
import { Alert, Button, EmptyState, LoadingState } from "../components/common";
import { ArtifactCard } from "../components/media/ArtifactCard";
import { api, getErrorMessage } from "../services/api";

export function ExplorePage() {
  const [artifacts, setArtifacts] = useState<ArtifactView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setArtifacts(await api.listArtifacts());
      setError(null);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .listArtifacts()
      .then((items) => {
        if (active) {
          setArtifacts(items);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(getErrorMessage(loadError));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const refreshArtifact = useCallback(async (artifactId: string) => {
    const updated = await api.refreshArtifact(artifactId);
    setArtifacts((current) =>
      current.map((artifact) => (artifact.id === updated.id ? updated : artifact)),
    );
    return updated;
  }, []);

  return (
    <div className="mx-auto min-h-screen w-full max-w-7xl px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-violet-400 uppercase">
            Your guest workspace
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
            Explore Creations
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
            Every artifact returned by your agent conversations. Open a conversation to refine an
            image with contextual follow-ups.
          </p>
        </div>
        <Link to="/">
          <Button>
            <Plus className="size-4" aria-hidden="true" />
            New creation
          </Button>
        </Link>
      </div>

      <div className="mt-8">
        {error ? (
          <div className="mb-6">
            <Alert variant="error" onRetry={() => void load()}>
              {error}
            </Alert>
          </div>
        ) : null}
        {loading ? <LoadingState label="Loading your creations…" /> : null}
        {!loading && artifacts.length === 0 && !error ? (
          <EmptyState
            icon={Images}
            title="No creations yet"
            description="Generate an image in a conversation and its real SDK artifact will appear here."
            action={
              <Link to="/">
                <Button>Create your first image</Button>
              </Link>
            }
          />
        ) : null}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {artifacts.map((artifact) => (
            <div key={`${artifact.conversationId}-${artifact.id}`}>
              <ArtifactCard artifact={artifact} onRefresh={refreshArtifact} />
              <Link
                to={`/c/${artifact.conversationId}`}
                className="mt-3 inline-block text-xs text-violet-400 underline decoration-violet-800 underline-offset-4 hover:text-violet-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
              >
                Open source conversation
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
