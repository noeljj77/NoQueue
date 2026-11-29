/** The API returns at most this many rows per response (`max_rows`). */
const PAGE = 1000

/**
 * Every row of a query, page by page. `page` must order by something unique so
 * rows can't repeat or go missing between pages.
 */
export async function fetchAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return rows
  }
}
