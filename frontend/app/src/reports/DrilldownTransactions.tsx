import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency, formatDate } from '../lib/format'
import { ChartFrame } from './ChartFrame'
import { getReportTransactions } from './reportsPageApi'
import type { ReportFilters } from './useReportFilters'

const PAGE_SIZE = 10

/**
 * The rows behind the spending charts. With nothing selected it lists every
 * expense in the window; selecting a category or payee narrows it, and the
 * total in the header always equals the figure on the tile that was clicked.
 */
export function DrilldownTransactions({
  filters,
  categoryName,
}: {
  filters: ReportFilters
  /** Resolved name for `filters.drillCategoryId`, shown in the heading. */
  categoryName: string | null
}) {
  const { t } = useTranslation('reports')
  const [paging, setPaging] = useState({ key: '', page: 1 })

  const { drillCategoryId, drillMerchant } = filters
  const selection = categoryName ?? drillMerchant

  // A new selection or window starts again from the first page: the page is
  // remembered against the selection it belongs to rather than reset in an effect.
  const scope = JSON.stringify([filters.params, drillCategoryId, drillMerchant])
  const page = paging.key === scope ? paging.page : 1
  const setPage = (update: (current: number) => number) => setPaging({ key: scope, page: update(page) })

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['reports', 'transactions', filters.params, drillCategoryId, drillMerchant, page],
    queryFn: () =>
      getReportTransactions(filters.params, {
        drillCategoryId: drillCategoryId ?? undefined,
        merchant: drillMerchant ?? undefined,
        page,
        perPage: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  })

  const total = data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const first = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const last = Math.min(total, page * PAGE_SIZE)

  return (
    <ChartFrame
      title={selection ? t('spending.drilldown.titleFor', { name: selection }) : t('spending.drilldown.title')}
      hint={
        data && total > 0
          ? t('spending.drilldown.summary', { count: total, amount: formatCurrency(data.total_amount) })
          : selection
            ? t('spending.drilldown.hintSelected')
            : t('spending.drilldown.hint')
      }
      action={
        selection ? (
          <Button variant="ghost" size="sm" className="max-sm:h-11" onClick={() => filters.setDrill(null)}>
            <X data-icon="inline-start" />
            {t('spending.drilldown.showAll')}
          </Button>
        ) : undefined
      }
      loading={isLoading}
      isEmpty={!isError && total === 0}
      emptyMessage={t('spending.drilldown.empty')}
      height={240}
    >
      {isError ? (
        <div className="flex h-40 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
          <p>{t('spending.drilldown.error')}</p>
          <Button variant="outline" size="sm" className="max-sm:h-11" onClick={() => refetch()}>
            {t('spending.drilldown.retry')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className={isFetching ? 'overflow-x-auto opacity-70 transition-opacity' : 'overflow-x-auto'}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('spending.drilldown.date')}</TableHead>
                  <TableHead>{t('spending.drilldown.description')}</TableHead>
                  <TableHead className="max-sm:hidden">{t('spending.drilldown.category')}</TableHead>
                  <TableHead className="max-md:hidden">{t('spending.drilldown.account')}</TableHead>
                  <TableHead className="text-end">{t('spending.drilldown.amount')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.items ?? []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap tabular-nums">{formatDate(row.date)}</TableCell>
                    <TableCell className="max-w-[11rem] font-medium sm:max-w-[16rem]">
                      <span className="block truncate">
                        {row.description || t('spending.drilldown.noDescription')}
                      </span>
                      <span className="block truncate text-xs font-normal text-muted-foreground sm:hidden">
                        {row.category_name ?? t('spending.drilldown.uncategorised')}
                      </span>
                    </TableCell>
                    <TableCell className="max-sm:hidden">{row.category_name ?? t('spending.drilldown.uncategorised')}</TableCell>
                    <TableCell className="max-md:hidden">{row.account_name ?? ''}</TableCell>
                    <TableCell className="text-end tabular-nums">{formatCurrency(row.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
              {isFetching && !data ? <Skeleton className="h-4 w-32" /> : t('spending.drilldown.range', { first, last, total })}
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="max-sm:size-11"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                aria-label={t('spending.drilldown.previous')}
              >
                <ChevronLeft />
              </Button>
              <span className="min-w-16 text-center text-xs tabular-nums text-muted-foreground">
                {t('spending.drilldown.pageOf', { page, pages: pageCount })}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="max-sm:size-11"
                disabled={page >= pageCount}
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                aria-label={t('spending.drilldown.next')}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        </div>
      )}
    </ChartFrame>
  )
}
