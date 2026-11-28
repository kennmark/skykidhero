import { useEffect, useState } from "react";

import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import SeasonCoreForm from "../../components/seasons/SeasonCoreForm.jsx";
import SeasonMediaManager from "../../components/seasons/SeasonMediaManager.jsx";

import {
  getAdminSeason,
  createAdminSeason,
  updateAdminSeason,
} from "../../services/adminSeason.service.js";
import AdminLayout from "../../components/layout/AdminLayout.jsx";

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Unable to save the Season."
  );
}

function isValidSeasonId(value) {
  if (!value) return false;

  const numericId = Number(value);
  return Number.isInteger(numericId) && numericId > 0;
}

function formatDate(value) {
  if (!value) return "Not set";

  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
  const date = new Date(dateOnly ? `${value}T00:00:00` : value);

  if (Number.isNaN(date.getTime())) return "Not set";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function SeasonEditPageContent() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const isCreate = location.pathname.endsWith("/seasons/new") || id === "new";
  const seasonId = isCreate ? null : Number(id);

  const [season, setSeason] = useState(null);
  const [loading, setLoading] = useState(!isCreate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isCreate) {
      setSeason(null);
      setLoading(false);
      setError("");
      return undefined;
    }

    if (!isValidSeasonId(id)) {
      setSeason(null);
      setLoading(false);
      setError("Invalid Season ID.");
      return undefined;
    }

    let cancelled = false;

    async function loadSeason() {
      try {
        setLoading(true);
        setError("");

        const response = await getAdminSeason(seasonId);
        if (cancelled) return;

        setSeason(response?.data ?? null);
      } catch (requestError) {
        if (cancelled) return;

        setSeason(null);
        setError(getErrorMessage(requestError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSeason();

    return () => {
      cancelled = true;
    };
  }, [id, seasonId, isCreate]);

  async function handleSubmit(data) {
    try {
      setSaving(true);
      setError("");

      if (isCreate) {
        const response = await createAdminSeason(data);
        const createdSeason = response?.data;

        if (!createdSeason?.id) {
          throw new Error("Season was created, but no Season ID was returned.");
        }

        setSeason(createdSeason);
        navigate(`/seasons/${createdSeason.id}/edit`, { replace: true });
        return;
      }

      if (!isValidSeasonId(id)) {
        throw new Error("Invalid Season ID.");
      }

      const response = await updateAdminSeason(seasonId, data);
      setSeason(response?.data ?? null);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-gray-500">Loading Season...</div>;
  }

  if (!isCreate && !season) {
    return (
      <div className="space-y-4 p-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            Unable to load Season
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {error || "The requested Season record could not be found."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/seasons")}
          className="text-sm font-medium underline underline-offset-2"
        >
          Back to Seasons
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate("/seasons")}
            className="mb-3 text-sm text-gray-600 underline underline-offset-2 hover:text-gray-900"
          >
            ← Back to Seasons
          </button>

          <h1 className="text-2xl font-semibold text-gray-900">
            {isCreate ? "Create Season" : `Edit ${season?.name || "Season"}`}
          </h1>

          {!isCreate && season ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500">
              <span>Season #{season.number ?? "—"}</span>
              <span aria-hidden="true">•</span>
              <span>{season.year ?? "Year not set"}</span>
              <span aria-hidden="true">•</span>
              <span>{season.published ? "Published" : "Draft"}</span>
            </div>
          ) : (
            <p className="mt-1 text-sm text-gray-500">
              Add the Season information, schedule, and publication settings.
            </p>
          )}
        </div>

        {!isCreate && season?.id ? (
          <Link
            to={`/seasons/${season.id}/spirits`}
            className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Manage Seasonal Spirits
          </Link>
        ) : null}
      </div>

      {!isCreate && season ? (
        <div className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
              Season dates
            </p>
            <p className="mt-1 text-sm font-medium text-gray-900">
              {formatDate(season.startDate)} – {formatDate(season.endDate)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
              Season code
            </p>
            <p className="mt-1 font-mono text-sm text-gray-900">
              {season.code || "Not set"}
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <SeasonCoreForm
          initialData={season}
          onSubmit={handleSubmit}
          saving={saving}
        />
      </div>

      {!isCreate && season ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <SeasonMediaManager
            season={season}
            mediaType="banner"
            label="Season Banner Image"
            description="The main banner image displayed for this Season."
            onUpdated={setSeason}
          />

          <SeasonMediaManager
            season={season}
            mediaType="icon"
            label="Season Icon Image"
            description="The icon image used to represent this Season."
            onUpdated={setSeason}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function SeasonEditPage() {
  const { id } = useParams();

  return (
    <AdminLayout>
      <SeasonEditPageContent key={id ?? "new"} />;
    </AdminLayout>
  );
}
