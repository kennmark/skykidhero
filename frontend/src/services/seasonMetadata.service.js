import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api",
  timeout: 15000,
});

/**
 * Retrieve published Season metadata using the stable Season.number.
 * The database primary key is deliberately not inferred from the legacy
 * frontend archive ID.
 */
export async function getPublishedSeasonByNumber(
  seasonNumber,
  { signal } = {},
) {
  const normalizedNumber = Number(seasonNumber);

  if (
    !Number.isInteger(normalizedNumber) ||
    normalizedNumber <= 0
  ) {
    throw new Error("A valid Season number is required.");
  }

  const response = await api.get(
    `/seasons/by-number/${encodeURIComponent(normalizedNumber)}`,
    { signal },
  );

  return response.data?.data ?? null;
}
