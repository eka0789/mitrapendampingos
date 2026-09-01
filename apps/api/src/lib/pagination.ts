// List pagination helper (docs/api-specification.md §1 & §18).
// Reads page/per_page query params, returns {range, page, perPage} for
// Supabase .range() plus a meta builder for the response envelope.
export interface PageMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export function parsePagination(url: string): { page: number; perPage: number; from: number; to: number } {
  const params = new URL(url, 'http://localhost').searchParams;
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const perPageRaw = Number(params.get('per_page') ?? 20) || 20;
  const perPage = Math.min(100, Math.max(1, perPageRaw));
  return { page, perPage, from: (page - 1) * perPage, to: (page - 1) * perPage + perPage - 1 };
}

export function buildPageMeta(page: number, perPage: number, total: number): PageMeta {
  return {
    page,
    per_page: perPage,
    total,
    total_pages: Math.max(1, Math.ceil(total / perPage)),
  };
}
