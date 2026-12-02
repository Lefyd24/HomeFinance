import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, CheckCircle2, CircleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { EmptyState } from '../../ui/EmptyState'
import { StatCard, StatStrip } from '../../ui/StatStrip'
import { cn } from '@/lib/utils'
import { formatCurrency, formatDate } from '../../lib/format'
import { getBudgetPerformance } from '../reportsPageApi'
import type { ReportFilters } from '../useReportFilters'

type Status = 'over' | 'tight' | 'ok'
type StatusFilter = 'all' | Status

function statusFor(pct: number): Status {
  if (pct > 100) return 'over'
  if (pct >= 85) return 'tight'
  return 'ok'
}

type StatusMeta = Record<Status, { label: string; icon: typeof CheckCircle2; className: string }>

export function BudgetsTab({ filters }: { filters: ReportFilters }) {
  const { t } = useTranslation('reports')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'budget-performance', filters.params],
    queryFn: () => getBudgetPerformance(filters.params),
  })

  const statusMeta: StatusMeta = {
    over: { label: t('budgets.status.over'), icon: AlertTriangle, className: 'text-destructive' },
    tight: { label: t('budgets.status.tight'), icon: CircleAlert, className: 'text-warning' },
    ok: { label: t('budgets.status.ok'), icon: CheckCircle2, className: 'text-success' },
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-24 w-full rounded-xl" />
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-20 w-full rounded-xl" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title={t('budgets.error.title')}
        description={t('budgets.error.description')}
        action={
          <Button variant="outline" size="sm" className="max-sm:h-11" onClick={() => refetch()}>
            {t('budgets.error.retry')}
          </Button>
        }
      />
    )
  }

  const budgets = [...(data?.budgets ?? [])].sort((a, b) => b.pct - a.pct)

  if (budgets.length === 0) {
    return (
      <EmptyState
        icon={CircleAlert}
        title={t('budgets.empty.title')}
        description={filters.hasDimensionFilters ? t('budgets.empty.filtered') : t('budgets.empty.description')}
      />
    )
  }

  const counts: Record<Status, number> = { over: 0, tight: 0, ok: 0 }
  for (const budget of budgets) counts[statusFor(budget.pct)] += 1

  const totalLimit = budgets.reduce((sum, budget) => sum + budget.limit, 0)
  const totalSpent = budgets.reduce((sum, budget) => sum + budget.spent, 0)
  const remaining = totalLimit - totalSpent
  const visible = statusFilter === 'all' ? budgets : budgets.filter((b) => statusFor(b.pct) === statusFilter)

  let summaryTitle = t('budgets.summary.allComfortable')
  if (counts.over > 0) summaryTitle = t('budgets.summary.over', { count: counts.over })
  else if (counts.tight > 0) summaryTitle = t('budgets.summary.tight', { count: counts.tight })

  return (
    <div className="flex flex-col gap-4">
      <StatStrip className="xl:grid-cols-3">
        <StatCard
          label={t('budgets.stats.spent')}
          value={formatCurrency(totalSpent)}
          hint={t('budgets.stats.spentHint', { count: budgets.length })}
          tone="primary"
        />
        <StatCard
          label={t('budgets.stats.allowed')}
          value={formatCurrency(totalLimit)}
          hint={t('budgets.stats.allowedHint', {
            start: formatDate(filters.startDate),
            end: formatDate(filters.endDate),
          })}
        />
        <StatCard
          label={remaining >= 0 ? t('budgets.stats.left') : t('budgets.stats.overBy')}
          value={formatCurrency(Math.abs(remaining))}
          tone={remaining >= 0 ? 'success' : 'destructive'}
          className="max-xl:col-span-2"
        />
      </StatStrip>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{summaryTitle}</CardTitle>
          <CardDescription>{t('budgets.summary.description')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={statusFilter}
            onValueChange={(value) => setStatusFilter((value || 'all') as StatusFilter)}
            aria-label={t('budgets.filter.label')}
            className="flex-wrap justify-start"
          >
            <ToggleGroupItem value="all" className="max-sm:h-11">{t('budgets.filter.all', { count: budgets.length })}</ToggleGroupItem>
            {(['over', 'tight', 'ok'] as const).map((status) => (
              <ToggleGroupItem key={status} value={status} disabled={counts[status] === 0} className="max-sm:h-11">
                {statusMeta[status].label} ({counts[status]})
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          {visible.map((budget) => (
            <BudgetRow key={budget.id ?? budget.name} {...budget} statusMeta={statusMeta} t={t} />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

/**
 * The bar is scaled so the limit always sits at the same place on every row,
 * with any overspend drawn past it. A bar that simply stops at 100% hides the
 * one number that matters most: by how much you went over.
 */
function BudgetRow({
  name,
  limit,
  spent,
  pct,
  statusMeta,
  t,
}: {
  name: string
  limit: number
  spent: number
  pct: number
  statusMeta: StatusMeta
  t: ReturnType<typeof useTranslation<'reports'>>['t']
}) {
  const status = statusFor(pct)
  const meta = statusMeta[status]
  const Icon = meta.icon

  // The track shows up to 130% of the limit; the limit marker sits at 100/130.
  const scaleMax = Math.max(130, pct)
  const limitMark = (100 / scaleMax) * 100
  const fill = Math.min(100, (pct / scaleMax) * 100)
  const overFill = pct > 100 ? ((pct - 100) / scaleMax) * 100 : 0

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className={cn('size-4 shrink-0', meta.className)} aria-hidden />
          <p className="truncate text-sm font-medium">{name}</p>
          <span className={cn('shrink-0 text-xs font-medium', meta.className)}>{meta.label}</span>
        </div>
        <p className="text-xs tabular-nums text-muted-foreground">
          {t('budgets.row.spentOf', {
            spent: formatCurrency(spent),
            limit: formatCurrency(limit),
            pct: pct.toFixed(0),
          })}
        </p>
      </div>

      <div
        className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div
          className={cn(
            'absolute inset-y-0 start-0 rounded-full',
            status === 'over' ? 'bg-destructive' : status === 'tight' ? 'bg-warning' : 'bg-success',
          )}
          style={{ width: `${status === 'over' ? limitMark : fill}%` }}
        />
        {overFill > 0 && (
          <div
            className="absolute inset-y-0 rounded-e-full bg-destructive/45"
            style={{ insetInlineStart: `${limitMark}%`, width: `${overFill}%` }}
          />
        )}
        <div
          className="absolute inset-y-0 w-px bg-foreground/45"
          style={{ insetInlineStart: `${limitMark}%` }}
          aria-hidden
        />
      </div>

      {pct > 100 && (
        <p className="mt-1.5 text-xs text-destructive">
          {t('budgets.row.overLimit', { amount: formatCurrency(spent - limit) })}
        </p>
      )}
    </div>
  )
}
