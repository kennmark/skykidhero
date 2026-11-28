import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { getPublishedSeasonalSpirits } from "../services/seasonalSpirit.service";

import { getPublishedSeasonByNumber } from "../services/seasonMetadata.service";

import { mergeSeasonalSpirits } from "../utils/seasonalSpiritAdapter";

const SeasonalSpiritsContext = createContext({
  seasonSpirits: [],
  seasonMetadata: null,
  loading: false,
  metadataLoading: false,
  error: "",
  metadataError: "",
});

export function SeasonalSpiritsProvider({ season, children }) {
  const [publishedSpirits, setPublishedSpirits] = useState([]);
  const [seasonMetadata, setSeasonMetadata] = useState(null);
  const [loading, setLoading] = useState(Boolean(season?.number ?? season?.id));
  const [metadataLoading, setMetadataLoading] = useState(
    Boolean(season?.number ?? season?.id),
  );
  const [error, setError] = useState("");
  const [metadataError, setMetadataError] = useState("");

  // Static archive IDs 1–31 represent Season numbers, not database IDs.
  const seasonNumber = season?.number ?? season?.id ?? null;

  useEffect(() => {
    if (!seasonNumber) {
      setSeasonMetadata(null);
      setMetadataLoading(false);
      setMetadataError("");
      return undefined;
    }

    const controller = new AbortController();

    async function loadSeasonMetadata() {
      try {
        setSeasonMetadata(null);
        setMetadataLoading(true);
        setMetadataError("");

        const result = await getPublishedSeasonByNumber(seasonNumber, {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setSeasonMetadata(result);
        }
      } catch (requestError) {
        if (controller.signal.aborted) return;

        // Static archive details remain visible when the CMS record is
        // unavailable, unpublished, or temporarily unreachable.
        console.warn(
          `Unable to load public Season metadata for Season number ${seasonNumber}; using the static archive fallback.`,
          requestError,
        );
        setSeasonMetadata(null);
        setMetadataError(
          requestError.response?.data?.message ||
            "Unable to load public Season metadata.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setMetadataLoading(false);
        }
      }
    }

    loadSeasonMetadata();

    return () => controller.abort();
  }, [seasonNumber]);

  useEffect(() => {
    if (!seasonNumber) {
      setPublishedSpirits([]);
      setLoading(false);
      setError("");
      return undefined;
    }

    const controller = new AbortController();

    async function loadSeasonalSpirits() {
      try {
        setPublishedSpirits([]);
        setLoading(true);
        setError("");

        const result = await getPublishedSeasonalSpirits(seasonNumber, {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setPublishedSpirits(result);
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return;
        }

        console.error(
          `Unable to load published Seasonal Spirits for Season number ${seasonNumber}:`,
          requestError,
        );

        setPublishedSpirits([]);
        setError(
          requestError.response?.data?.message ||
            "Unable to load published Seasonal Spirits.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadSeasonalSpirits();

    return () => controller.abort();
  }, [seasonNumber]);

  const seasonSpirits = useMemo(
    () =>
      mergeSeasonalSpirits(season?.season_spirits, publishedSpirits, season),
    [season, publishedSpirits],
  );

  const value = useMemo(
    () => ({
      seasonSpirits,
      seasonMetadata,
      loading,
      metadataLoading,
      error,
      metadataError,
    }),
    [
      seasonSpirits,
      seasonMetadata,
      loading,
      metadataLoading,
      error,
      metadataError,
    ],
  );

  return (
    <SeasonalSpiritsContext.Provider value={value}>
      {children}
    </SeasonalSpiritsContext.Provider>
  );
}

export function useSeasonalSpirits() {
  return useContext(SeasonalSpiritsContext);
}
