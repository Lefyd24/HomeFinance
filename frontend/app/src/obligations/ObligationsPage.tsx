import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Add01Icon,
  Agreement01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  MoreVerticalIcon,
  PencilEdit02Icon,
  PlayIcon,
} from '@hugeicons/core-free-icons'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { cn } from '@/lib/utils'
import { PageContainer } from '../ui/PageContainer'
import { PageHeader, PageHeaderActionLabel } from '../ui/PageHeader'
import { ProgressBar } from '../ui/ProgressBar'
import { useConfirm } from '../ui/useConfirm'
import { Amount } from '../ui/money'
import { formatCurrency, formatDate as formatDateRaw, localDate } from '../lib/format'

const formatDate = (iso: string) => formatDateRaw(localDate(iso))
import { useAccounts } from '../accounts/useAccounts'
import {
  useDeleteObligation,
  useDeleteObligationPayment,
  useObligations,
  useUpdateObligation,
} from './useObligations'
import { ObligationFormDialog } from './ObligationFormDialog'
import { SettleObligationDialog } from './SettleObligationDialog'
import type { Obligation, ObligationStatus } from './obligationsApi'

export function ObligationsPage() {
  const { t } = useTranslation(['obligations', 'common'])
  const { data: obligations = [], isLoading } = useObligations()
  const { data: accounts = [] } = useAccounts()
  const update = useUpdateObligation()
  const remove = useDeleteObligation()
  const removePayment = useDeleteObligationPayment()
  const { confirm, confirmDialog } = useConfirm()

  const [view, setView] = useState<ObligationStatus>('open')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Obligation | null>(null)
  const [settling, setSettling] = useState<Obligation | null>(null)
  const [detailId, setDetailId] = useState<number | null>(null)

  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const byStatus = useMemo(() => {
    const groups: Record<ObligationStatus, Obligation[]> = { open: [], settled: [], cancelled: [] }
    for (const o of obligations) groups[o.status].push(o)
    return groups
  }, [obligations])

  const totals = useMemo(() => {
    const open = byStatus.open
    const side = (direction: Obligation['direction']) => {
      const items = open.filter((o) => o.direction === direction)
      return {
        amount: items.reduce((acc, o) => acc + o.remaining_amount, 0),
        count: items.length,
        overdue: items.filter((o) => o.is_overdue).length,
      }
    }
    return { iOwe: side('i_owe'), owedToMe: side('owed_to_me') }
  }, [byStatus])

  /** Open items read best by urgency; closed ones are just history. */
  const sections = useMemo(() => {
    const items = byStatus[view]
    if (view !== 'open') return [{ key: view, label: t(`tabs.${view}`), items, urgent: false }]
    const dated = (o: Obligation) => o.days_until_due != null
    return [
      {
        key: 'overdue',
        label: t('sections.overdue'),
        items: items.filter((o) => o.is_overdue),
        urgent: true,
      },
      {
        key: 'soon',
        label: t('sections.next7'),
        items: items.filter((o) => dated(o) && !o.is_overdue && o.days_until_due! <= 7),
        urgent: false,
      },
      {
        key: 'later',
        label: t('sections.later'),
        items: items.filter((o) => dated(o) && o.days_until_due! > 7),
        urgent: false,
      },
      {
        key: 'undated',
        label: t('sections.undated'),
        items: items.filter((o) => !dated(o)),
        urgent: false,
      },
    ].filter((s) => s.items.length > 0)
  }, [byStatus, view, t])

  const detail = obligations.find((o) => o.id === detailId) ?? null

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const setStatus = async (o: Obligation, status: 'open' | 'cancelled') => {
    try {
      await update.mutateAsync({ id: o.id, input: { status } })
      toast.success(status === 'cancelled' ? t('toast.cancelled') : t('toast.reopened'))
    } catch {
      toast.error(t('toast.updateError'))
    }
  }

  const handleDelete = async (o: Obligation) => {
    const ok = await confirm({
      title: t('deleteConfirm.title', { name: o.counterparty }),
      description: t('deleteConfirm.description'),
      confirmLabel: t('deleteConfirm.confirmLabel'),
    })
    if (!ok) return
    try {
      await remove.mutateAsync(o.id)
      if (detailId === o.id) setDetailId(null)
      toast.success(t('toast.deleted'))
    } catch {
      toast.error(t('toast.deleteError'))
    }
  }

  const handleDeletePayment = async (o: Obligation, paymentId: number) => {
    const ok = await confirm({
      title: t('detail.deletePayment.title'),
      description: t('detail.deletePayment.description'),
      confirmLabel: t('detail.deletePayment.confirmLabel'),
    })
    if (!ok) return
    try {
      await removePayment.mutateAsync({ id: o.id, paymentId })
      toast.success(t('toast.paymentDeleted'))
    } catch {
      toast.error(t('toast.deleteError'))
    }
  }

  const sideHint = (side: { count: number; overdue: number }) =>
    side.overdue > 0
      ? t('totals.overdueHint', { count: side.overdue })
      : side.count > 0
        ? t('totals.openHint', { count: side.count })
        : t('totals.none')

  const dueText = (o: Obligation) => {
    if (o.status === 'settled' && o.settled_at) {
      return t('due.settledOn', { date: formatDate(o.settled_at) })
    }
    if (o.days_until_due == null) return t('due.noDate')
    if (o.status !== 'open') return formatDate(o.due_date!)
    if (o.days_until_due < 0) return t('due.overdue', { count: -o.days_until_due })
    if (o.days_until_due === 0) return t('due.today')
    if (o.days_until_due === 1) return t('due.tomorrow')
    if (o.days_until_due <= 30) return t('due.inDays', { count: o.days_until_due })
    return formatDate(o.due_date!)
  }

  return (
    <PageContainer wide className="flex flex-col gap-6 pb-24 sm:pb-24 lg:pb-24">
      <PageHeader
        title={t('page.title')}
        description={t('page.description')}
        className="mb-0"
        action={
          <Button size="sm" onClick={openCreate}>
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} data-icon="inline-start" />
            <PageHeaderActionLabel>{t('page.add')}</PageHeaderActionLabel>
          </Button>
        }
      />

      {isLoading ? (
        <div className="glass-panel flex flex-col gap-3 rounded-xl border p-4">
          <Skeleton className="h-14 w-full rounded-lg bg-muted/50" />
          <Skeleton className="h-48 w-full rounded-lg bg-muted/50" />
        </div>
      ) : obligations.length === 0 ? (
        <Empty className="glass-panel border border-dashed py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HugeiconsIcon icon={Agreement01Icon} strokeWidth={2} />
            </EmptyMedia>
            <EmptyTitle>{t('empty.title')}</EmptyTitle>
            <EmptyDescription>{t('empty.description')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="sm" onClick={openCreate}>
              <HugeiconsIcon icon={Add01Icon} strokeWidth={2} data-icon="inline-start" />
              {t('empty.addFirst')}
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-6">
          <section
            aria-label={t('aria.totals')}
            className="glass-panel overflow-hidden rounded-xl border"
          >
            {/* Two sides of one ledger, side by side even on a phone: what leaves and what comes back. */}
            <div className="grid grid-cols-2 divide-x divide-border/70">
              <Figure
                label={t('totals.iOwe')}
                value={formatCurrency(totals.iOwe.amount)}
                tone={totals.iOwe.amount > 0 ? 'out' : undefined}
                hint={sideHint(totals.iOwe)}
                urgent={totals.iOwe.overdue > 0}
              />
              <Figure
                label={t('totals.owedToMe')}
                value={formatCurrency(totals.owedToMe.amount)}
                tone={totals.owedToMe.amount > 0 ? 'in' : undefined}
                hint={sideHint(totals.owedToMe)}
                urgent={totals.owedToMe.overdue > 0}
              />
            </div>
          </section>

          <Tabs value={view} onValueChange={(v) => setView(v as ObligationStatus)}>
            <TabsList>
              {(['open', 'settled', 'cancelled'] as const).map((status) => (
                <TabsTrigger key={status} value={status}>
                  {t(`tabs.${status}`)}
                  <span className="ms-1.5 text-xs tabular-nums opacity-70">
                    {byStatus[status].length}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <section aria-label={t('aria.list')} className="flex flex-col gap-5">
            {sections.length === 0 || sections.every((s) => s.items.length === 0) ? (
              <div className="glass-panel rounded-xl border px-4 py-10 text-center">
                <p className="text-sm text-muted-foreground">{t('sections.empty')}</p>
              </div>
            ) : (
              sections.map((section) => (
                <div key={section.key} className="glass-panel overflow-hidden rounded-xl border">
                  <div className="glass-inset-header flex items-baseline gap-3 border-b px-4 py-2.5">
                    <h2
                      className={cn(
                        'text-xs font-semibold uppercase tracking-[0.14em]',
                        section.urgent ? 'text-destructive' : 'text-muted-foreground',
                      )}
                    >
                      {section.label}
                    </h2>
                    <Badge variant="secondary">{section.items.length}</Badge>
                  </div>
                  <ul className="divide-y divide-border/60">
                    {section.items.map((o) => (
                      <li
                        key={o.id}
                        className="glass-row group/row flex items-center gap-1 py-2.5 ps-4 pe-2 sm:gap-3 sm:pe-3"
                      >
                        <button
                          type="button"
                          onClick={() => setDetailId(o.id)}
                          aria-label={t('row.open', { name: o.counterparty })}
                          className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-md text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:grid-cols-[minmax(0,1fr)_8rem_6.5rem]"
                        >
                          <span className="col-start-1 row-start-1 truncate font-medium">
                            {o.counterparty}
                          </span>
                          <span className="col-start-2 row-start-1 text-end sm:col-start-3 sm:row-span-2">
                            <Amount
                              value={o.status === 'open' ? o.remaining_amount : o.amount}
                              flow={
                                o.status !== 'open'
                                  ? undefined
                                  : o.direction === 'i_owe'
                                    ? 'out'
                                    : 'in'
                              }
                              muted={o.status !== 'open'}
                              signed={false}
                              className="text-sm font-semibold"
                            />
                          </span>
                          <span className="col-start-1 row-start-2 min-w-0 truncate text-xs text-muted-foreground">
                            {[
                              t(`row.direction.${o.direction}`),
                              o.description,
                              o.account_id != null ? accountById.get(o.account_id)?.name : null,
                              o.paid_amount > 0 && o.status === 'open'
                                ? t('row.paidOf', {
                                    paid: formatCurrency(o.paid_amount),
                                    total: formatCurrency(o.amount),
                                  })
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          {/* One element, placed by the grid: under the amount on a phone,
                              its own column from sm up. */}
                          <span className="col-start-2 row-start-2 text-end text-xs tabular-nums sm:row-span-2 sm:row-start-1">
                            <DueLabel o={o} text={dueText(o)} />
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          {o.status === 'open' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSettling(o)}
                              className="hidden text-muted-foreground group-hover/row:text-foreground sm:inline-flex"
                            >
                              <HugeiconsIcon
                                icon={CheckmarkCircle02Icon}
                                strokeWidth={2}
                                data-icon="inline-start"
                              />
                              {o.direction === 'i_owe' ? t('actions.pay') : t('actions.received')}
                            </Button>
                          )}
                          <RowMenu
                            obligation={o}
                            onSettle={() => setSettling(o)}
                            onEdit={() => {
                              setEditing(o)
                              setFormOpen(true)
                            }}
                            onSetStatus={(s) => setStatus(o, s)}
                            onDelete={() => handleDelete(o)}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      <Sheet open={detail != null} onOpenChange={(open) => !open && setDetailId(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          {detail && (
            <>
              <SheetHeader className="border-b">
                <SheetTitle>{detail.counterparty}</SheetTitle>
                <SheetDescription>
                  {t(`direction.${detail.direction}`)} · {formatCurrency(detail.amount)}
                  {detail.due_date
                    ? ` · ${t('detail.due', { date: formatDate(detail.due_date) })}`
                    : ''}
                </SheetDescription>
              </SheetHeader>
              <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
                {detail.description && <p className="text-sm">{detail.description}</p>}
                <div className="glass-panel rounded-xl border p-4">
                  <div className="mb-2 flex items-baseline justify-between text-sm">
                    <span className="text-muted-foreground">
                      {t('row.paidOf', {
                        paid: formatCurrency(detail.paid_amount),
                        total: formatCurrency(detail.amount),
                      })}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {t('detail.remaining', { amount: formatCurrency(detail.remaining_amount) })}
                    </span>
                  </div>
                  <ProgressBar
                    value={detail.amount ? (detail.paid_amount / detail.amount) * 100 : 0}
                    variant="success"
                  />
                </div>
                {detail.notes && (
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                    {detail.notes}
                  </p>
                )}
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    {t('detail.payments')}
                  </h3>
                  {detail.payments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('detail.noPayments')}</p>
                  ) : (
                    <ul className="divide-y divide-border/60 rounded-xl border">
                      {detail.payments.map((p) => (
                        <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                          <span className="w-24 shrink-0 text-xs text-muted-foreground">
                            {formatDate(p.payment_date)}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                            {p.notes ||
                              (p.transaction_id ? t('detail.linked') : t('detail.notLinked'))}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {formatCurrency(p.amount)}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-11 sm:size-9"
                            aria-label={t('detail.deletePayment.title')}
                            onClick={() => handleDeletePayment(detail, p.id)}
                          >
                            <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <SheetFooter className="flex-row justify-end gap-2 border-t">
                {detail.status === 'open' && (
                  <Button size="sm" onClick={() => setSettling(detail)}>
                    {detail.direction === 'i_owe' ? t('actions.pay') : t('actions.received')}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(detail)
                    setFormOpen(true)
                  }}
                >
                  {t('common:actions.edit')}
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      <ObligationFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open)
          if (!open) setEditing(null)
        }}
        obligation={editing}
      />
      <SettleObligationDialog
        key={settling?.id ?? 'none'}
        open={settling != null}
        onOpenChange={(open) => !open && setSettling(null)}
        obligation={settling}
      />
      {confirmDialog}
    </PageContainer>
  )
}

function RowMenu({
  obligation,
  onSettle,
  onEdit,
  onSetStatus,
  onDelete,
}: {
  obligation: Obligation
  onSettle: () => void
  onEdit: () => void
  onSetStatus: (status: 'open' | 'cancelled') => void
  onDelete: () => void
}) {
  const { t } = useTranslation(['obligations', 'common'])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('actions.more')}
          className="size-11 sm:size-9"
        >
          <HugeiconsIcon icon={MoreVerticalIcon} strokeWidth={2} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          {obligation.status === 'open' && (
            <DropdownMenuItem onClick={onSettle} className="sm:hidden">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} />
              {obligation.direction === 'i_owe' ? t('actions.pay') : t('actions.received')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={onEdit}>
            <HugeiconsIcon icon={PencilEdit02Icon} strokeWidth={2} />
            {t('common:actions.edit')}
          </DropdownMenuItem>
          {obligation.status === 'open' && (
            <DropdownMenuItem onClick={() => onSetStatus('cancelled')}>
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
              {t('actions.cancel')}
            </DropdownMenuItem>
          )}
          {obligation.status === 'cancelled' && (
            <DropdownMenuItem onClick={() => onSetStatus('open')}>
              <HugeiconsIcon icon={PlayIcon} strokeWidth={2} />
              {t('actions.reopen')}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
          {t('common:actions.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function DueLabel({ o, text }: { o: Obligation; text: string }) {
  return (
    <span className={o.is_overdue ? 'font-medium text-destructive' : 'text-muted-foreground'}>
      {text}
    </span>
  )
}

function Figure({
  label,
  value,
  hint,
  tone,
  urgent = false,
}: {
  label: string
  value: string
  hint?: string
  tone?: 'in' | 'out'
  urgent?: boolean
}) {
  return (
    <div className="min-w-0 px-4 py-4 sm:px-5">
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          'mt-1 truncate font-heading text-xl font-bold tabular-nums tracking-tight sm:text-2xl',
          tone === 'in' && 'text-flow-in',
          tone === 'out' && 'text-flow-out',
        )}
      >
        {value}
      </p>
      {hint && (
        <p
          className={cn(
            'mt-0.5 text-xs',
            urgent ? 'font-medium text-destructive' : 'text-muted-foreground',
          )}
        >
          {hint}
        </p>
      )}
    </div>
  )
}
