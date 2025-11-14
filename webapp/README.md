## Google Maps Business Extractor

A production-ready Next.js application that surfaces business listings from Google Maps and exports the results to Excel. Provide a business type (e.g. `plumber`, `coffee shop`) and an optional location to retrieve up to 15 listings per request, including phone numbers, addresses, coordinates, ratings, and website URLs.

### Features
- Search Google Maps via the official Places API using a server-side proxy.
- Display structured results in a responsive, data-rich table.
- Export the current dataset to an `.xlsx` workbook with a single click.
- Load additional pages when Google returns a `next_page_token`.

### Prerequisites
- Node.js 18+ (Next.js 16 requirement).
- A Google Maps **Places API** key with billing enabled.

Create `.env.local` (or use the provided `.env.example`) with:

```env
GOOGLE_MAPS_API_KEY=your_api_key_here
```

### Install & Run

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` to use the extractor locally.

### Production Build

```bash
npm run build
npm run start
```

### Deployment

The project is pre-configured for seamless Vercel deployments:

```bash
vercel deploy --prod
```

Ensure the `GOOGLE_MAPS_API_KEY` environment variable is also configured in the Vercel dashboard when deploying in production environments.
