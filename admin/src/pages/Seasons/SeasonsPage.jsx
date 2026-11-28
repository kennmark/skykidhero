import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { getAdminSeasons } from "../../services/adminSeason.service.js";
import AdminLayout from "../../components/layout/AdminLayout.jsx";

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Failed to load Seasons."
  );
}

function formatDate(value) {
  if (!value) return "—";

  // Avoid shifting date-only values because of timezone conversion.
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
  const date = new Date(dateOnly ? `${value}T00:00:00` : value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function getSpiritCount(season) {
  const possibleCounts = [
    season?.seasonalSpiritCount,
    season?.spiritCount,
    season?._count?.spirits,
    season?._count?.seasonalSpirits,
  ];

  const count = possibleCounts.find(
    (value) => Number.isInteger(value) && value >= 0,
  );

  return Number.isInteger(count) ? count : null;
}

function StatusLabel({ published }) {
  return published ? (
    <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
      Published
    </span>
  ) : (
    <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
      Draft
    </span>
  );
}

function SummaryCard({ label, value, description }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p>
      {description ? (
        <p className="mt-1 text-xs text-gray-500">{description}</p>
      ) : null}
    </div>
  );
}

export default function SeasonsPage() {
  const [seasons, setSeasons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");

  async function loadSeasons({ quiet = false } = {}) {
    try {
      if (quiet) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");
      const response = await getAdminSeasons();
      const records = response?.data;

      if (!Array.isArray(records)) {
        throw new Error(
          "The Seasons endpoint returned an unexpected response.",
        );
      }

      setSeasons(records);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadSeasons();
  }, []);

  const years = useMemo(() => {
    return [
      ...new Set(
        seasons
          .map((season) => season.year)
          .filter((year) => year !== null && year !== undefined),
      ),
    ].sort((a, b) => Number(b) - Number(a));
  }, [seasons]);

  const summary = useMemo(() => {
    const published = seasons.filter(
      (season) => season.published === true,
    ).length;
    const drafts = seasons.filter((season) => season.published !== true).length;

    return {
      total: seasons.length,
      published,
      drafts,
    };
  }, [seasons]);

  const filteredSeasons = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...seasons]
      .filter((season) => {
        if (statusFilter === "published" && season.published !== true) {
          return false;
        }

        if (statusFilter === "draft" && season.published === true) {
          return false;
        }

        if (yearFilter !== "all" && String(season.year) !== yearFilter) {
          return false;
        }

        if (!query) return true;

        const searchable = [
          season.number,
          season.name,
          season.code,
          season.slug,
          season.year,
          season.description,
          season.intro,
        ]
          .filter((value) => value !== null && value !== undefined)
          .join(" ")
          .toLowerCase();

        return searchable.includes(query);
      })
      .sort((a, b) => Number(a.number || 0) - Number(b.number || 0));
  }, [seasons, search, statusFilter, yearFilter]);

  if (loading) {
    return (
      <AdminLayout>
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
          Loading Seasons...
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Seasons</h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage Season details, publication status, media, and Seasonal
              Spirits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadSeasons({ quiet: true })}
              disabled={refreshing}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>

            <Link
              to="/seasons/new"
              className="rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
            >
              Add Season
            </Link>
          </div>
        </div>

        {error ? (
          <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadSeasons()}
              className="font-semibold underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryCard
            label="Total Seasons"
            value={summary.total}
            description="Available Season records"
          />
          <SummaryCard
            label="Published"
            value={summary.published}
            description="Visible through public Season APIs"
          />
          <SummaryCard
            label="Drafts"
            value={summary.drafts}
            description="Not currently published"
          />
        </div>

        <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <label className="flex-1">
              <span className="mb-1.5 block text-sm font-medium text-gray-700">
                Search Seasons
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by Season name, number, code, or slug..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-500 focus:ring-2 focus:ring-gray-200"
              />
            </label>

            <label className="w-full md:w-48">
              <span className="mb-1.5 block text-sm font-medium text-gray-700">
                Publication
              </span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-500 focus:ring-2 focus:ring-gray-200"
              >
                <option value="all">All statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>

            <label className="w-full md:w-36">
              <span className="mb-1.5 block text-sm font-medium text-gray-700">
                Year
              </span>
              <select
                value={yearFilter}
                onChange={(event) => setYearFilter(event.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-500 focus:ring-2 focus:ring-gray-200"
              >
                <option value="all">All years</option>
                {years.map((year) => (
                  <option key={year} value={String(year)}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center justify-between text-sm text-gray-500">
            <span>
              Showing{" "}
              <strong className="font-semibold text-gray-800">
                {filteredSeasons.length}
              </strong>{" "}
              of {seasons.length} Seasons
            </span>
            {search || statusFilter !== "all" || yearFilter !== "all" ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setYearFilter("all");
                }}
                className="font-medium text-gray-700 underline underline-offset-2"
              >
                Clear filters
              </button>
            ) : null}
          </div>

          {filteredSeasons.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
              <p className="font-medium text-gray-900">No matching Seasons</p>
              <p className="mt-1 text-sm text-gray-500">
                Try changing your search or filters.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-gray-200">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Season</th>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Year</th>
                      <th className="px-4 py-3">Date Range</th>
                      <th className="px-4 py-3">Spirits</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {filteredSeasons.map((season) => {
                      const spiritCount = getSpiritCount(season);

                      return (
                        <tr key={season.id} className="hover:bg-gray-50/70">
                          <td className="px-4 py-3 font-medium text-gray-500">
                            {season.number ?? "—"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900">
                              {season.name || "Unnamed Season"}
                            </div>
                            {season.slug ? (
                              <div className="mt-0.5 text-xs text-gray-500">
                                {season.slug}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-600">
                            {season.code || "—"}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {season.year ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            <div>{formatDate(season.startDate)}</div>
                            <div className="mt-0.5 text-xs text-gray-400">
                              to {formatDate(season.endDate)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {spiritCount === null ? "—" : spiritCount}
                          </td>
                          <td className="px-4 py-3">
                            <StatusLabel
                              published={season.published === true}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-3 whitespace-nowrap">
                              <Link
                                to={`/seasons/${season.id}/spirits`}
                                className="font-medium text-gray-700 underline underline-offset-2 hover:text-gray-900"
                              >
                                Spirits
                              </Link>
                              <Link
                                to={`/seasons/${season.id}/edit`}
                                className="font-semibold text-gray-900 underline underline-offset-2"
                              >
                                Edit
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
