import { useCallback, useEffect, useState } from "react";
import { DEFAULT_WORKSPACE_SETTINGS, type WorkspaceSettings } from "@creatorflow/shared";
import { api, getErrorMessage } from "../services/api";

export function useSettings() {
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_WORKSPACE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getSettings()
      .then((value) => {
        if (active) {
          setSettings(value);
        }
      })
      .catch((settingsError: unknown) => {
        if (active) {
          setError(getErrorMessage(settingsError));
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

  const updateSettings = useCallback(async (value: WorkspaceSettings) => {
    const saved = await api.updateSettings(value);
    setSettings(saved);
    setError(null);
    return saved;
  }, []);

  return { settings, loading, error, updateSettings };
}
