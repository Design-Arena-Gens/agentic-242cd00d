import { NextResponse } from 'next/server';

const GOOGLE_PLACES_TEXT_SEARCH_URL = 'https://maps.googleapis.com/maps/api/place/textsearch/json';
const GOOGLE_PLACES_DETAILS_URL = 'https://maps.googleapis.com/maps/api/place/details/json';

type SearchRequestBody = {
  query?: string;
  location?: string;
  radius?: number;
  pageToken?: string;
};

type RawTextSearchResult = {
  place_id: string;
  name: string;
  formatted_address?: string;
  geometry?: {
    location?: {
      lat?: number;
      lng?: number;
    };
  };
};

type RawTextSearchResponse = {
  results?: RawTextSearchResult[];
  next_page_token?: string;
  status: string;
  error_message?: string;
};

type RawPlaceDetails = {
  result?: {
    place_id: string;
    name: string;
    formatted_address?: string;
    formatted_phone_number?: string;
    international_phone_number?: string;
    geometry?: {
      location?: {
        lat?: number;
        lng?: number;
      };
    };
    website?: string;
    types?: string[];
    rating?: number;
    user_ratings_total?: number;
  };
  status: string;
  error_message?: string;
};

const MAX_PLACES_PER_REQUEST = 15;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SearchRequestBody;
    const { query, location, radius = 5000, pageToken } = body;

    if (!query || query.trim().length === 0) {
      return NextResponse.json(
        { error: 'Query is required.' },
        { status: 400 },
      );
    }

    const apiKey = process.env.GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Server missing Google Maps API key.' },
        { status: 500 },
      );
    }

    const searchParams = new URLSearchParams({
      query: location ? `${query} in ${location}` : query,
      key: apiKey,
    });

    if (radius) {
      searchParams.set('radius', String(Math.min(Math.max(radius, 100), 50000)));
    }

    if (pageToken) {
      searchParams.set('pagetoken', pageToken);
    }

    const textSearchResponse = await fetch(
      `${GOOGLE_PLACES_TEXT_SEARCH_URL}?${searchParams.toString()}`,
    );

    if (!textSearchResponse.ok) {
      return NextResponse.json(
        { error: 'Failed to reach Google Places Text Search API.' },
        { status: 502 },
      );
    }

    const textSearchData = (await textSearchResponse.json()) as RawTextSearchResponse;

    if (textSearchData.status !== 'OK' && textSearchData.status !== 'ZERO_RESULTS') {
      const message =
        textSearchData.error_message ?? `Google Places error: ${textSearchData.status}`;
      const status = textSearchData.status === 'OVER_QUERY_LIMIT' ? 429 : 502;
      return NextResponse.json({ error: message }, { status });
    }

    const results = textSearchData.results ?? [];
    const limitedResults = results.slice(0, MAX_PLACES_PER_REQUEST);

    const detailResponses = await Promise.all(
      limitedResults.map(async (place) => {
        const detailsParams = new URLSearchParams({
          place_id: place.place_id,
          key: apiKey,
          fields: [
            'place_id',
            'name',
            'formatted_address',
            'formatted_phone_number',
            'international_phone_number',
            'geometry/location',
            'website',
            'types',
            'rating',
            'user_ratings_total',
          ].join(','),
        });

        const detailsResponse = await fetch(
          `${GOOGLE_PLACES_DETAILS_URL}?${detailsParams.toString()}`,
        );

        if (!detailsResponse.ok) {
          return { status: 'ERROR', error_message: 'Failed to fetch place details' } satisfies RawPlaceDetails;
        }

        const detailsData = (await detailsResponse.json()) as RawPlaceDetails;
        return detailsData;
      }),
    );

    const enrichedResults = detailResponses
      .map((details, index) => {
        const textSearchPlace = limitedResults[index];

        if (!details || details.status !== 'OK' || !details.result) {
          const fallbackLocation = textSearchPlace.geometry?.location;
          return {
            placeId: textSearchPlace.place_id,
            name: textSearchPlace.name,
            formattedAddress: textSearchPlace.formatted_address ?? '',
            phoneNumber: '',
            latitude: fallbackLocation?.lat ?? null,
            longitude: fallbackLocation?.lng ?? null,
            website: '',
            types: [],
            rating: null,
            userRatingsTotal: null,
          };
        }

        const location =
          details.result.geometry?.location ?? textSearchPlace.geometry?.location;

        return {
          placeId: details.result.place_id,
          name: details.result.name ?? textSearchPlace.name,
          formattedAddress: details.result.formatted_address ?? textSearchPlace.formatted_address ?? '',
          phoneNumber:
            details.result.formatted_phone_number ??
            details.result.international_phone_number ??
            '',
          latitude: location?.lat ?? null,
          longitude: location?.lng ?? null,
          website: details.result.website ?? '',
          types: details.result.types ?? [],
          rating: details.result.rating ?? null,
          userRatingsTotal: details.result.user_ratings_total ?? null,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

    return NextResponse.json({
      results: enrichedResults,
      nextPageToken: textSearchData.next_page_token ?? null,
    });
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json({ error: 'Unexpected server error.' }, { status: 500 });
  }
}
