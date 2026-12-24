import { useCallback, useEffect, useState } from "react";
import type { ConversationSummary } from "@creatorflow/shared";
import { api, getErrorMessage } from "../services/api";

export function useConversationList() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const items = await api.listConversations();
      setConversations(items);
      setError(null);
    } catch (refreshError) {
      setError(getErrorMessage(refreshError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .listConversations()
      .then((items) => {
        if (active) {
          setConversations(items);
          setError(null);
        }
      })
      .catch((refreshError: unknown) => {
        if (active) {
          setError(getErrorMessage(refreshError));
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

  const clearHistory = useCallback(async () => {
    await api.clearConversations();
    setConversations([]);
  }, []);

  return { conversations, loading, error, refresh, clearHistory };
}
