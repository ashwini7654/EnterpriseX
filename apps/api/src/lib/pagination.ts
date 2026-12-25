import { z } from "zod";

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional().default(""),
  status: z.string().optional().default(""),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function paginateAndFilter<T>(
  items: T[],
  query: Partial<PaginationQuery>,
  matchesSearch: (item: T, q: string) => boolean,
  getStatus?: (item: T) => string
): PaginatedResult<T> {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const search = (query.search ?? "").trim().toLowerCase();
  const status = (query.status ?? "").trim();

  const filtered = items.filter((item) => {
    const okSearch = !search || matchesSearch(item, search);
    const okStatus = !status || status === "All" || (getStatus ? getStatus(item) === status : true);
    return okSearch && okStatus;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;

  return {
    data: filtered.slice(offset, offset + limit),
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}
