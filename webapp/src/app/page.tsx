'use client';

import {
  useCallback,
  useMemo,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import { utils, writeFile } from "xlsx";

type SearchResult = {
  placeId: string;
  name: string;
  formattedAddress: string;
  phoneNumber: string;
  latitude: number | null;
  longitude: number | null;
  website: string;
  types: string[];
  rating: number | null;
  userRatingsTotal: number | null;
};

type ApiResponse = {
  results: SearchResult[];
  nextPageToken: string | null;
};

export default function Home() {
  const [query, setQuery] = useState("restaurants");
  const [location, setLocation] = useState("");
  const [radius, setRadius] = useState(5000);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);

  const hasResults = results.length > 0;

  const handleSearch = useCallback(
    async (event: FormEvent<HTMLFormElement> | MouseEvent<HTMLButtonElement>, options?: { append?: boolean; token?: string | null }) => {
      event.preventDefault();
      if (isLoading) return;

      const effectiveToken = options?.token ?? null;

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query,
            location,
            radius,
            pageToken: effectiveToken,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error ?? "Request failed");
        }

        const data = (await response.json()) as ApiResponse;

        setNextPageToken(data.nextPageToken);

        setResults((prev) =>
          options?.append ? [...prev, ...data.results] : data.results,
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Unknown error occurred";
        setError(message);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, query, location, radius],
  );

  const exportRows = useMemo(
    () =>
      results.map((result) => ({
        "Business Name": result.name,
        "Phone Number": result.phoneNumber,
        Address: result.formattedAddress,
        Latitude: result.latitude ?? "",
        Longitude: result.longitude ?? "",
        Website: result.website,
        Categories: result.types.join(", "),
        Rating: result.rating ?? "",
        "Review Count": result.userRatingsTotal ?? "",
      })),
    [results],
  );

  const handleExport = useCallback(() => {
    if (!exportRows.length) return;

    const worksheet = utils.json_to_sheet(exportRows);
    const workbook = utils.book_new();
    utils.book_append_sheet(workbook, worksheet, "Results");
    writeFile(workbook, "google-maps-results.xlsx");
  }, [exportRows]);

  const handleReset = useCallback(() => {
    setResults([]);
    setNextPageToken(null);
    setError(null);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 pb-16 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
              Google Maps Extractor
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-slate-50 sm:text-4xl">
              Collect business leads in seconds
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Search Google Maps for any business type and download the results as an Excel spreadsheet,
              including phone numbers, addresses, categories, and more.
            </p>
          </div>
          {hasResults && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 hover:text-white"
            >
              Clear results
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto mt-6 flex max-w-5xl flex-col gap-8 px-6">
        <form
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-xl shadow-slate-950/40 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_auto]"
          onSubmit={(e) => handleSearch(e)}
        >
          <label className="flex flex-col gap-1 text-sm font-semibold text-slate-200">
            Business type
            <input
              required
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. plumbers, coffee shops, car dealers"
              className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-semibold text-slate-200">
            Location (optional)
            <input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="City, state, or country"
              className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-semibold text-slate-200">
            Radius (meters)
            <input
              type="number"
              min={100}
              max={50000}
              value={radius}
              onChange={(event) => setRadius(Number(event.target.value))}
              className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
            />
          </label>

          <button
            type="submit"
            disabled={isLoading}
            className="mt-4 flex h-12 items-center justify-center rounded-xl bg-sky-500 px-6 text-sm font-semibold text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60 sm:mt-auto"
          >
            {isLoading ? "Searching…" : "Search"}
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-red-700/60 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {hasResults ? (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 shadow-xl shadow-slate-950/40">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">
                  {results.length} businesses found
                </h2>
                <p className="text-sm text-slate-400">
                  Download the table as an Excel file or keep refining your search.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/80 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-sky-500 hover:text-white hover:shadow-[0_0_30px_-12px_rgba(56,189,248,0.6)]"
              >
                Export to Excel
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
                <thead className="bg-slate-950/70 text-xs uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Business Name</th>
                    <th className="px-6 py-3 font-semibold">Phone</th>
                    <th className="px-6 py-3 font-semibold min-w-[220px]">Address</th>
                    <th className="px-6 py-3 font-semibold">Coordinates</th>
                    <th className="px-6 py-3 font-semibold">Website</th>
                    <th className="px-6 py-3 font-semibold">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {results.map((result) => (
                    <tr key={result.placeId} className="hover:bg-slate-900/70">
                      <td className="px-6 py-4 font-medium text-slate-100">
                        <div className="flex flex-col gap-1">
                          <span>{result.name}</span>
                          {result.types.length > 0 && (
                            <span className="text-xs uppercase tracking-tight text-slate-500">
                              {result.types.slice(0, 3).join(" · ")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-200">
                        {result.phoneNumber || <span className="text-slate-600">Not listed</span>}
                      </td>
                      <td className="px-6 py-4 text-slate-200">
                        {result.formattedAddress}
                      </td>
                      <td className="px-6 py-4 text-slate-300">
                        {result.latitude && result.longitude ? (
                          <div className="flex flex-col text-xs">
                            <span>Lat: {result.latitude.toFixed(6)}</span>
                            <span>Lng: {result.longitude.toFixed(6)}</span>
                          </div>
                        ) : (
                          <span className="text-slate-600">Unavailable</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-slate-200">
                        {result.website ? (
                          <a
                            href={result.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-400 hover:underline"
                          >
                            Visit site
                          </a>
                        ) : (
                          <span className="text-slate-600">Not listed</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-slate-200">
                        {result.rating ? (
                          <div className="flex flex-col text-xs">
                            <span className="text-base font-semibold text-white">
                              {result.rating.toFixed(1)}
                            </span>
                            {result.userRatingsTotal ? (
                              <span className="text-slate-500">
                                {result.userRatingsTotal.toLocaleString()} reviews
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-slate-600">No rating</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {nextPageToken && (
              <div className="border-t border-slate-800 px-6 py-4">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={(event) =>
                    handleSearch(event, {
                      append: true,
                      token: nextPageToken,
                    })
                  }
                  className="flex items-center justify-center rounded-lg border border-slate-700 bg-slate-950/80 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? "Loading…" : "Load more results"}
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 p-10 text-center text-sm text-slate-500">
            Enter a business type and optionally a location to fetch Google Maps listings.
          </section>
        )}
      </main>
    </div>
  );
}
