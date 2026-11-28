import { useSeasonalSpirits } from "../contexts/SeasonalSpiritsContext";

/** Displays the CMS-managed Season banner when one is published. */
export default function SeasonCmsBanner() {
  const { seasonMetadata } = useSeasonalSpirits();
  const imageUrl = seasonMetadata?.image;

  if (!imageUrl) return null;

  return (
    <div className="mx-auto w-full max-w-7xl px-3 pt-4 sm:px-5">
      <img
        src={imageUrl}
        alt={`${seasonMetadata?.name || "Season"} banner`}
        title={seasonMetadata?.name || "Season banner"}
        loading="eager"
        decoding="async"
        className="block h-auto max-h-[420px] w-full rounded-xl object-cover shadow-sm"
      />
    </div>
  );
}
