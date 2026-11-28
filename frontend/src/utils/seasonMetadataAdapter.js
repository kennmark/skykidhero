function formatSeasonDate(value) {
  if (!value) return "";

  const valueString = String(value);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(valueString);
  const date = new Date(isDateOnly ? `${valueString}T00:00:00` : valueString);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function formatSeasonDateRange(season) {
  const start = formatSeasonDate(season?.startDate);
  const end = formatSeasonDate(season?.endDate);

  if (start && end) return `${start} – ${end}`;
  return start || end || "";
}

/**
 * Merge CMS-managed public fields over the existing static archive fields.
 * Legacy values remain the fallback while a Season is not yet fully migrated.
 */
export function mergeSeasonDisplayMetadata(legacy, cmsSeason) {
  const cmsName = String(cmsSeason?.name ?? "").trim();
  const cmsIntro = String(cmsSeason?.intro ?? "").trim();
  const cmsDescription = String(cmsSeason?.description ?? "").trim();
  const cmsIcon = String(cmsSeason?.iconImage ?? "").trim();
  const cmsDateRange = formatSeasonDateRange(cmsSeason);

  return {
    name: cmsName || legacy?.name || "Season",
    time_duration: cmsDateRange || legacy?.time_duration || "",
    icon_route: cmsIcon || legacy?.icon_route || "",
    quick_info:
      cmsIntro ||
      cmsDescription ||
      legacy?.quick_info ||
      "",
  };
}
