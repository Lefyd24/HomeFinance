import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { Chart, ChartFrame } from '../ChartFrame'
import { baseAxisStyle, compactNumber, polarityItemStyle, tooltipStyle, useChartTheme } from '../chartTheme'
import { formatCurrency } from '../../lib/format'
import { StatCard, StatStrip } from '../../ui/StatStrip'
import type { CashflowReport } from '../reportsPageApi'
import { formatPeriodLabel } from '../periodLabels'

export function CashflowTab({
  cashflow,
  cashflowLoading,
}: {
  cashflow: CashflowReport | undefined
  cashflowLoading: boolean
}) {
  const { t } = useTranslation('reports')
  const theme = useChartTheme()

  const rows = useMemo(() => {
    if (!cashflow) return []
    return cashflow.labels.map((label, index) => {
      const income = cashflow.income[index] ?? 0
      const expenses = cashflow.expenses[index] ?? 0
      return { label, income, expenses, net: income - expenses }
    })
  }, [cashflow])

  const changeInBalanceLabel = t('series.changeInBalance')

  /**
   * A waterfall, not another pair of bars. The overview already shows the two
   * flows side by side; the question this answers is different — how each
   * month pushed the running balance up or down, and where it stands now.
   * The floating bar carries that: its base is the running total, its length
   * is the month's contribution.
   */
  const waterfallOption = useMemo(() => {
    if (rows.length === 0) return null

    const bases: number[] = []
    const deltas: number[] = []
    let running = 0

    for (const row of rows) {
      bases.push(row.net >= 0 ? running : running + row.net)
      deltas.push(Math.abs(row.net))
      running += row.net
    }

    return {
      tooltip: {
        trigger: 'axis' as const,
        axisPointer: { type: 'shadow' as const },
        ...tooltipStyle(theme),
        formatter: (params: Array<{ dataIndex: number }>) => {
          const index = params[0]?.dataIndex ?? 0
          const row = rows[index]
          const cumulative = rows.slice(0, index + 1).reduce((sum, item) => sum + item.net, 0)
          const flowLabel =
            row.net >= 0
              ? t('cashflow.waterfall.tooltipAdded', { amount: formatCurrency(Math.abs(row.net)) })
              : t('cashflow.waterfall.tooltipDrewDown', { amount: formatCurrency(Math.abs(row.net)) })
          return [
            `<strong>${formatPeriodLabel(row.label, t)}</strong>`,
            flowLabel,
            `<span style="opacity:.7">${t('cashflow.waterfall.tooltipRunningTotal', { amount: formatCurrency(cumulative) })}</span>`,
          ].join('<br/>')
        },
      },
      grid: { left: 4, right: 8, top: 16, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category' as const,
        data: rows.map((row) => formatPeriodLabel(row.label, t)),
        ...baseAxisStyle(theme),
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value' as const,
        ...baseAxisStyle(theme),
        axisLine: { show: false },
        axisLabel: { color: theme.muted, fontSize: 11, formatter: compactNumber },
      },
      series: [
        {
          type: 'bar' as const,
          stack: 'waterfall',
          silent: true,
          itemStyle: { color: 'transparent' },
          emphasis: { focus: 'none' as const, itemStyle: { color: 'transparent' } },
          data: bases,
        },
        {
          name: changeInBalanceLabel,
          type: 'bar' as const,
          stack: 'waterfall',
          barMaxWidth: 28,
          data: deltas.map((value, index) => ({
            value,
            itemStyle: {
              ...polarityItemStyle(theme, rows[index].net >= 0 ? 'positive' : 'negative'),
              borderRadius: 4,
            },
          })),
        },
      ],
    }
  }, [rows, theme, t, changeInBalanceLabel])

  const totals = useMemo(() => {
    const income = rows.reduce((sum, row) => sum + row.income, 0)
    const expenses = rows.reduce((sum, row) => sum + row.expenses, 0)
    const best = rows.reduce<(typeof rows)[number] | null>((top, row) => (!top || row.net > top.net ? row : top), null)
    const worst = rows.reduce<(typeof rows)[number] | null>((low, row) => (!low || row.net < low.net ? row : low), null)
    return { income, expenses, net: income - expenses, best, worst }
  }, [rows])

  const signed = (value: number) => `${value >= 0 ? '+' : '−'}${formatCurrency(Math.abs(value))}`

  return (
    <div className="flex flex-col gap-4">
      <StatStrip className="xl:grid-cols-3">
        <StatCard
          label={t('cashflow.stats.net')}
          value={cashflowLoading ? '…' : signed(totals.net)}
          hint={t('cashflow.stats.netHint', {
            income: formatCurrency(totals.income),
            expenses: formatCurrency(totals.expenses),
          })}
          tone={cashflowLoading || rows.length === 0 ? 'default' : totals.net >= 0 ? 'success' : 'destructive'}
          className="max-xl:col-span-2"
        />
        <StatCard
          label={t('cashflow.stats.best')}
          value={totals.best ? signed(totals.best.net) : '-'}
          hint={totals.best ? formatPeriodLabel(totals.best.label, t) : undefined}
        />
        <StatCard
          label={t('cashflow.stats.worst')}
          value={totals.worst ? signed(totals.worst.net) : '-'}
          hint={totals.worst ? formatPeriodLabel(totals.worst.label, t) : undefined}
        />
      </StatStrip>

      <ChartFrame
        title={t('cashflow.table.title')}
        hint={t('cashflow.table.hint')}
        loading={cashflowLoading}
        isEmpty={rows.length === 0}
        emptyMessage={t('cashflow.table.empty')}
        height={200}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('cashflow.table.period')}</TableHead>
                <TableHead className="text-end">{t('cashflow.table.moneyIn')}</TableHead>
                <TableHead className="text-end">{t('cashflow.table.moneyOut')}</TableHead>
                <TableHead className="text-end">{t('cashflow.table.net')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.label}>
                  <TableCell className="font-medium">{formatPeriodLabel(row.label, t)}</TableCell>
                  <TableCell className="text-end tabular-nums">{formatCurrency(row.income)}</TableCell>
                  <TableCell className="text-end tabular-nums">{formatCurrency(row.expenses)}</TableCell>
                  <TableCell
                    className={cn(
                      'text-end font-semibold tabular-nums',
                      row.net >= 0 ? 'text-success' : 'text-destructive',
                    )}
                  >
                    {signed(row.net)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold">{t('cashflow.table.total')}</TableCell>
                <TableCell className="text-end font-semibold tabular-nums">{formatCurrency(totals.income)}</TableCell>
                <TableCell className="text-end font-semibold tabular-nums">{formatCurrency(totals.expenses)}</TableCell>
                <TableCell
                  className={cn(
                    'text-end font-semibold tabular-nums',
                    totals.net >= 0 ? 'text-success' : 'text-destructive',
                  )}
                >
                  {signed(totals.net)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </ChartFrame>

      <ChartFrame
        title={t('cashflow.waterfall.title')}
        hint={t('cashflow.waterfall.hint')}
        loading={cashflowLoading}
        isEmpty={!waterfallOption}
        emptyMessage={t('cashflow.waterfall.empty')}
        height={320}
      >
        {waterfallOption && <Chart option={waterfallOption} height={320} label={t('cashflow.waterfall.title')} />}
      </ChartFrame>
    </div>
  )
}
