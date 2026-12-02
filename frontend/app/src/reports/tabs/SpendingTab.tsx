import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { Chart, ChartFrame } from '../ChartFrame'
import { tooltipStyle, useChartTheme, MAX_SERIES } from '../chartTheme'
import { formatCurrency } from '../../lib/format'
import { StatCard, StatStrip } from '../../ui/StatStrip'
import { useMediaQuery } from '../../ui/useMediaQuery'
import { getCategoryBreakdown, getTopMerchants, getWeekdayHeatmap } from '../reportsPageApi'
import { DrilldownTransactions } from '../DrilldownTransactions'
import type { ReportFilters } from '../useReportFilters'

export function SpendingTab({ filters }: { filters: ReportFilters }) {
  const { t } = useTranslation('reports')
  const theme = useChartTheme()
  // Tile labels become unreadable slivers on a phone, and the list beside the
  // treemap carries every category with its amount and share, so phones get the list alone.
  const showTreemap = useMediaQuery('(min-width: 1024px)')

  const { data: breakdown, isLoading: breakdownLoading } = useQuery({
    queryKey: ['reports', 'category-breakdown', filters.params],
    queryFn: () => getCategoryBreakdown(filters.params),
  })
  const { data: merchants, isLoading: merchantsLoading } = useQuery({
    queryKey: ['reports', 'top-merchants', filters.params],
    queryFn: () => getTopMerchants(filters.params, 10),
  })
  const { data: weekday, isLoading: weekdayLoading } = useQuery({
    queryKey: ['reports', 'weekday-heatmap', filters.params],
    queryFn: () => getWeekdayHeatmap(filters.params),
  })

  const categories = useMemo(
    () => [...(breakdown?.categories ?? [])].sort((a, b) => b.amount - a.amount),
    [breakdown],
  )
  const totalSpent = categories.reduce((sum, row) => sum + row.amount, 0)
  const totalCount = categories.reduce((sum, row) => sum + row.count, 0)
  const windowDays =
    Math.round(
      (new Date(`${filters.endDate}T00:00:00`).getTime() -
        new Date(`${filters.startDate}T00:00:00`).getTime()) /
        86_400_000,
    ) + 1
  const selectedCategory = categories.find((row) => row.id === filters.drillCategoryId) ?? null

  /**
   * A treemap rather than a pie: area is far easier to compare than angle,
   * long category names fit inside their own tile, and the transaction count
   * rides along in the same rectangle. Tiles select a category for the table
   * below; the list beside it does the same job for keyboard users.
   */
  const treemapOption = useMemo(() => {
    if (categories.length === 0) return null

    const head = categories.slice(0, MAX_SERIES)
    const tail = categories.slice(MAX_SERIES)
    const items = tail.length
      ? [
          ...head,
          {
            id: null as number | null,
            name: t('series.otherCount', { count: tail.length }),
            amount: tail.reduce((sum, row) => sum + row.amount, 0),
            count: tail.reduce((sum, row) => sum + row.count, 0),
          },
        ]
      : head

    const total = items.reduce((sum, item) => sum + item.amount, 0)

    return {
      tooltip: {
        ...tooltipStyle(theme),
        formatter: (params: { name: string; value: number; data: { count: number } }) =>
          [
            `<strong>${params.name}</strong>`,
            formatCurrency(params.value),
            `<span style="opacity:.7">${t('spending.byCategory.tooltipShare', {
              pct: ((params.value / total) * 100).toFixed(1),
              count: params.data.count,
            })}</span>`,
          ].join('<br/>'),
      },
      series: [
        {
          type: 'treemap' as const,
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          width: '100%',
          height: '100%',
          top: 0,
          left: 0,
          itemStyle: { borderColor: theme.surface, borderWidth: 2, gapWidth: 2 },
          label: {
            show: true,
            color: '#ffffff',
            fontSize: 12,
            fontWeight: 600,
            overflow: 'truncate' as const,
            formatter: (params: { name: string; value: number }) =>
              `${params.name}\n${formatCurrency(params.value)}`,
          },
          data: items.map((item, index) => ({
            name: item.name,
            value: item.amount,
            count: item.count,
            categoryId: item.id,
            itemStyle: {
              color: theme.seriesColor(index),
              ...(item.id !== null && item.id === filters.drillCategoryId
                ? { borderColor: theme.ink, borderWidth: 3 }
                : {}),
            },
          })),
        },
      ],
    }
  }, [categories, theme, t, filters.drillCategoryId])

  const selectCategory = (data: Record<string, unknown>) => {
    const id = data.categoryId
    if (typeof id === 'number') filters.setDrill({ categoryId: id })
  }

  return (
    <div className="flex flex-col gap-4">
      <StatStrip className="xl:grid-cols-3">
        <StatCard
          label={t('spending.stats.total')}
          value={breakdownLoading ? '…' : formatCurrency(totalSpent)}
          hint={t('spending.stats.totalHint', { count: totalCount })}
          tone="primary"
        />
        <StatCard
          label={t('spending.stats.perDay')}
          value={breakdownLoading ? '…' : formatCurrency(windowDays > 0 ? totalSpent / windowDays : 0)}
          hint={t('spending.stats.perDayHint', { count: windowDays })}
        />
        <StatCard
          label={t('spending.stats.largest')}
          value={breakdownLoading ? '…' : (categories[0]?.name ?? t('spending.stats.none'))}
          hint={
            categories[0] && totalSpent > 0
              ? t('spending.stats.largestHint', {
                  pct: ((categories[0].amount / totalSpent) * 100).toFixed(0),
                  amount: formatCurrency(categories[0].amount),
                })
              : undefined
          }
          className="max-xl:col-span-2"
        />
      </StatStrip>

      <ChartFrame
        title={t('spending.byCategory.title')}
        hint={t('spending.byCategory.hint')}
        loading={breakdownLoading}
        isEmpty={!treemapOption}
        emptyMessage={t('spending.byCategory.empty')}
        height={340}
      >
        {treemapOption && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
            {showTreemap && (
              <div className="lg:col-span-3">
                <Chart
                  option={treemapOption}
                  height={340}
                  onSelect={selectCategory}
                  label={t('spending.byCategory.title')}
                />
              </div>
            )}
            <ul
              className="flex max-h-[26rem] flex-col gap-0.5 overflow-y-auto lg:col-span-2 lg:max-h-[340px]"
              aria-label={t('spending.byCategory.listLabel')}
            >
              {categories.map((row, index) => {
                const active = row.id === filters.drillCategoryId
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => filters.setDrill(active ? null : { categoryId: row.id })}
                      className={cn(
                        'flex min-h-11 w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-start text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring',
                        active && 'bg-accent font-semibold',
                      )}
                    >
                      <span
                        className="size-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: theme.seriesColor(index) }}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate">{row.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {totalSpent > 0 ? `${((row.amount / totalSpent) * 100).toFixed(0)}%` : ''}
                      </span>
                      <span className="w-20 shrink-0 text-end tabular-nums">{formatCurrency(row.amount)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </ChartFrame>

      <DrilldownTransactions filters={filters} categoryName={selectedCategory?.name ?? null} />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-5">
        <ChartFrame
          className="h-auto xl:col-span-3"
          title={t('spending.merchants.title')}
          hint={t('spending.merchants.hint')}
          loading={merchantsLoading}
          isEmpty={!merchants || merchants.labels.length === 0}
          emptyMessage={t('spending.merchants.empty')}
          height={300}
        >
          <PayeeList
            data={merchants}
            selected={filters.drillMerchant}
            onSelect={(name) => filters.setDrill(name === filters.drillMerchant ? null : { merchant: name })}
          />
        </ChartFrame>

        <div className="xl:col-span-2">
          <WeekdayRhythm data={weekday} loading={weekdayLoading} />
        </div>
      </div>
    </div>
  )
}

/**
 * Payees as a ranked list with an inline bar. A list of buttons rather than a
 * chart, so every payee can be reached and chosen from the keyboard; the bar is
 * scaled to the largest payee and the amount is printed beside it.
 */
function PayeeList({
  data,
  selected,
  onSelect,
}: {
  data: { labels: string[]; data: number[] } | undefined
  selected: string | null
  onSelect: (name: string) => void
}) {
  const { t } = useTranslation('reports')
  const rows = (data?.labels ?? []).map((name, index) => ({ name, value: data?.data[index] ?? 0 }))
  const max = Math.max(...rows.map((row) => row.value), 0)

  return (
    <ol className="flex flex-col gap-0.5" aria-label={t('spending.merchants.title')}>
      {rows.map((row) => {
        const active = row.name === selected
        return (
          <li key={row.name}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(row.name)}
              className={cn(
                'flex min-h-11 w-full flex-col justify-center gap-1 rounded-md px-2.5 py-1.5 text-start hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring',
                active && 'bg-accent',
              )}
            >
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className={cn('truncate', active && 'font-semibold')}>{row.name}</span>
                <span className="shrink-0 tabular-nums">{formatCurrency(row.value)}</span>
              </span>
              <span className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${max > 0 ? (row.value / max) * 100 : 0}%` }}
                />
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Seven cells, shaded by how much goes out on each weekday, with the heaviest
 * day named in words above them. Built from divs rather than a chart: at seven
 * values a plot is more machinery than the data deserves, and the sentence is
 * the part people act on.
 */
function WeekdayRhythm({
  data,
  loading,
}: {
  data: { weekdays: string[]; data: number[] } | undefined
  loading: boolean
}) {
  const { t } = useTranslation('reports')
  const theme = useChartTheme()
  const values = data?.data ?? []
  const total = values.reduce((sum, value) => sum + value, 0)
  const max = Math.max(...values, 0)
  const peakIndex = values.indexOf(max)
  const peakDayKey = data?.weekdays[peakIndex]
  const peakDay = peakDayKey ? t(`weekdays.${peakDayKey}` as 'weekdays.Mon') : undefined

  return (
    <ChartFrame
      className="h-auto"
      title={t('spending.weekday.title')}
      hint={
        peakDay && total > 0
          ? t('spending.weekday.hintPeak', {
              day: peakDay,
              pct: ((max / total) * 100).toFixed(0),
            })
          : t('spending.weekday.hintDefault')
      }
      loading={loading}
      isEmpty={total === 0}
      emptyMessage={t('spending.weekday.empty')}
      height={110}
    >
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {(data?.weekdays ?? []).map((dayKey, index) => {
          const value = values[index] ?? 0
          const dayLabel = t(`weekdays.${dayKey}` as 'weekdays.Mon')
          // Five discrete steps of one hue: darker means more money out.
          const step = max > 0 ? Math.min(4, Math.floor((value / max) * 5)) : 0
          const isPeak = index === peakIndex && value > 0

          return (
            <Tooltip key={dayKey}>
              <TooltipTrigger asChild>
                <div
                  tabIndex={0}
                  className={cn(
                    'flex flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-2.5 focus-visible:outline-2 focus-visible:outline-ring',
                    isPeak ? 'border-foreground/25' : 'border-transparent',
                  )}
                  style={{
                    backgroundColor: value > 0 ? theme.sequential[step] : 'transparent',
                    boxShadow: value > 0 ? 'none' : `inset 0 0 0 1px ${theme.grid}`,
                  }}
                >
                  <span
                    className="text-xs font-semibold"
                    style={{ color: value > 0 && step >= 3 ? '#ffffff' : theme.ink }}
                  >
                    {dayLabel}
                  </span>
                  <span
                    className="text-[11px] tabular-nums"
                    style={{ color: value > 0 && step >= 3 ? 'rgba(255,255,255,.9)' : theme.muted }}
                  >
                    {total > 0 ? `${((value / total) * 100).toFixed(0)}%` : '-'}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {t('spending.weekday.tooltip', { day: dayLabel, amount: formatCurrency(value) })}
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
    </ChartFrame>
  )
}
