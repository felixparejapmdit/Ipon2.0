import { useState } from 'react'
import { ChevronRight, Cloud, Download, FileText, FlaskConical, HeartPulse, History, Landmark, Scale, Sparkles, Target, Upload, Wallet, type LucideIcon } from 'lucide-react'
import { href } from '../../app/router'
import { useApp, type ThemeChoice } from '../../app/state'
import { manilaDate } from '../../core/dates'
import { createBackup } from '../../core/migration/backup'
import { deleteAllData, exportPayload } from '../../data/repository'
import { Button, Card, LinkButton, PageHeader, Segmented, Sheet, Switch } from '../../components/ui'
import { FeedbackCard } from '../account/FeedbackCard'
import { noteBackup } from '../overview/cards'
import { usePortfolio } from '../portfolio/usePortfolio'

function Shortcut({ icon: Icon, label, target }: { readonly icon: LucideIcon; readonly label: string; readonly target: string }) {
  return (
    <a href={target} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface px-4 transition hover:bg-surface-2">
      <Icon aria-hidden="true" className="size-5 text-gold-ink" strokeWidth={1.8} />
      <span className="flex-1 font-semibold">{label}</span>
      <ChevronRight aria-hidden="true" className="size-4 text-subtle" />
    </a>
  )
}

export function MorePage() {
  const { db, demo, enterDemo, exitDemo, resetDemo, privacy, setPrivacy, theme, setTheme, notify } = useApp()
  const { data } = usePortfolio()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const records = (data?.events.length ?? 0) + (data?.cashFlow.length ?? 0) + (data?.snapshots.length ?? 0)

  async function downloadBackup() {
    const payload = await exportPayload(db)
    const envelope = await createBackup(payload, {
      exportedAt: new Date().toISOString(),
      app: 'ipon-2.0.0-dev',
      counts: { events: payload.events.length, cashFlow: payload.cashFlow.length, snapshots: payload.snapshots.length, quotes: payload.quotes.length },
    })
    const url = URL.createObjectURL(new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `ipon-backup-${demo ? 'demo-' : ''}${manilaDate()}.json`
    link.click()
    if (!demo) noteBackup()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
    notify('Backup downloaded.')
  }

  return (
    <>
      <PageHeader title="Settings & backup" />
      <div className="grid gap-4 lg:hidden">
        <Shortcut icon={History} label="Activity" target={href.activity} />
        <Shortcut icon={Upload} label="Import data" target={href.import} />
        <Shortcut icon={Cloud} label="Account & sync" target={href.account} />
        <Shortcut icon={Wallet} label="Cash flow" target={href.cashflow} />
        <Shortcut icon={Landmark} label="Net worth" target={href.networth} />
        <Shortcut icon={Target} label="Freedom journey" target={href.freedom} />
        <Shortcut icon={FileText} label="Annual report" target={href.report} />
        <Shortcut icon={HeartPulse} label="Portfolio health" target={href.health} />
        <Shortcut icon={Scale} label="Rebalance" target={href.rebalance} />
        <Shortcut icon={FlaskConical} label="What-if" target={href.simulator} />
      </div>
      <div className="mt-4 grid gap-4 lg:mt-0 lg:grid-cols-2 lg:gap-6">
        <Card>
          <h2 className="mb-4 text-base font-semibold">Appearance & privacy</h2>
          <Segmented<ThemeChoice>
            label="Theme"
            name="theme"
            value={theme}
            options={[
              { value: 'system', label: 'System' },
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
            ]}
            onChange={setTheme}
          />
          <div className="mt-4 border-t border-line pt-3">
            <Switch label="Hide amounts" description="Mask peso amounts on screen, for example in public." checked={privacy} onChange={setPrivacy} />
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Backup</h2>
          <p className="mt-1 text-sm text-muted">Your records live only in this browser. Download a backup regularly and before changing phones or clearing site data.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void downloadBackup()}>
              <Download aria-hidden="true" className="size-5" strokeWidth={1.9} />
              Download backup
            </Button>
            <LinkButton href={href.import}>Restore from a file</LinkButton>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Demo portfolio</h2>
          <p className="mt-1 text-sm text-muted">A fictional portfolio stored separately from your records, for trying IPON safely.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {demo ? (
              <>
                <Button onClick={() => void resetDemo().then(() => notify('Demo portfolio reset.'))}>Reset demo</Button>
                <Button onClick={exitDemo}>Exit demo</Button>
              </>
            ) : (
              <Button onClick={() => void enterDemo()}>
                <Sparkles aria-hidden="true" className="size-5" strokeWidth={1.8} />
                Explore the demo
              </Button>
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">About your data</h2>
          <ul className="mt-2 grid gap-1.5 text-sm text-muted">
            <li>Prices are the ones you enter. IPON doesn't connect to a market data provider yet.</li>
            <li>Gains use the weighted average cost method, with fees added to cost and taken out of sale proceeds.</li>
            <li>Holdings without a price are shown as unknown, never counted at cost.</li>
          </ul>
          <div className="mt-5 border-t border-line pt-4">
            <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={records === 0}>
              Delete all data on this device
            </Button>
          </div>
        </Card>

        <FeedbackCard />
      </div>

      <Sheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete all data on this device?"
        footer={
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setConfirmDelete(false)} data-autofocus>
              Cancel
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() =>
                void deleteAllData(db).then(() => {
                  setConfirmDelete(false)
                  notify(demo ? 'Demo data deleted.' : 'All data deleted from this device.')
                })
              }
            >
              Delete everything
            </Button>
          </div>
        }
      >
        <p className="text-[15px] text-muted">
          This removes {records.toLocaleString('en-PH')} records{demo ? ' from the demo' : ''}, including saved import files. It can't be undone. Download a backup first if you might need them.
        </p>
      </Sheet>
    </>
  )
}
