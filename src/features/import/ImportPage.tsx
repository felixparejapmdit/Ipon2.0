import { useState, type ChangeEvent, type DragEvent } from 'react'
import { CircleCheck, FileUp, TriangleAlert } from 'lucide-react'
import { href } from '../../app/router'
import { useApp } from '../../app/state'
import { manilaDate } from '../../core/dates'
import type { MigrationFlag } from '../../core/migration/legacy'
import { importLegacy, restorePayload } from '../../data/repository'
import { Badge, Button, Card, EmptyState, LinkButton, PageHeader, cn } from '../../components/ui'
import { formatAsOf } from '../../lib/format'
import { usePortfolio } from '../portfolio/usePortfolio'
import { analyzeImportText, readLegacyStorage, type ImportAnalysis } from './analyze'
import { CsvImport } from './CsvImport'

function browserLegacyData(): string | null {
  try {
    return readLegacyStorage(window.localStorage)
  } catch {
    return null // accessing localStorage itself can throw when site data is blocked
  }
}

type Ready = Exclude<ImportAnalysis, { kind: 'error' }>
type Stage =
  | { readonly step: 'choose' }
  | { readonly step: 'reading' }
  | { readonly step: 'review'; readonly fileName: string; readonly analysis: Ready }
  | { readonly step: 'saving' }
  | { readonly step: 'done'; readonly summary: string }
  | { readonly step: 'error'; readonly message: string }

function FlagList({ flags }: { readonly flags: readonly MigrationFlag[] }) {
  return (
    <ul className="grid gap-2">
      {flags.map((flag, index) => (
        <li key={`${flag.code}-${index}`} className="flex items-start gap-2 text-sm">
          <Badge tone={flag.severity === 'error' ? 'loss' : flag.severity === 'warning' ? 'warn' : 'info'} className="mt-0.5 shrink-0">
            {flag.severity === 'error' ? 'Skipped' : flag.severity === 'warning' ? 'Check' : 'Note'}
          </Badge>
          <span className="text-muted">{flag.message}</span>
        </li>
      ))}
    </ul>
  )
}

function Tile({ label, value, note }: { readonly label: string; readonly value: number; readonly note?: string }) {
  return (
    <div className="rounded-xl bg-bg px-3 py-2.5">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">{label}</p>
      <p className="num mt-0.5 text-xl font-semibold">{value.toLocaleString('en-PH')}</p>
      {note !== undefined && <p className="text-xs text-subtle">{note}</p>}
    </div>
  )
}

export function ImportPage() {
  const { db, demo, exitDemo } = useApp()
  const { data } = usePortfolio()
  const [stage, setStage] = useState<Stage>({ step: 'choose' })
  const [dragging, setDragging] = useState(false)
  // Same address as the previous app (D-017): its saved data can be imported without a file.
  const [browserData] = useState(browserLegacyData)

  if (demo) {
    return (
      <>
        <PageHeader title="Import data" />
        <Card>
          <EmptyState icon={FileUp} title="You're exploring the demo" actions={<Button variant="primary" onClick={exitDemo}>Exit demo</Button>}>
            Imports go into your own portfolio, never into the demo. Exit the demo to import your records.
          </EmptyState>
        </Card>
      </>
    )
  }

  const existing = (data?.events.length ?? 0) + (data?.cashFlow.length ?? 0)

  async function analyze(text: string, fileName: string) {
    setStage({ step: 'reading' })
    const analysis = await analyzeImportText(text, { importedAt: new Date().toISOString(), today: manilaDate() })
    setStage(analysis.kind === 'error' ? { step: 'error', message: analysis.message } : { step: 'review', fileName, analysis })
  }

  async function read(file: File) {
    await analyze(await file.text(), file.name)
  }

  async function confirm(fileName: string, analysis: Ready) {
    setStage({ step: 'saving' })
    try {
      if (analysis.kind === 'legacy') {
        await importLegacy(db, analysis.migrated, { id: crypto.randomUUID(), importedAt: new Date().toISOString(), fileName, raw: analysis.raw })
        const count = analysis.migrated.counts.transactions.migrated
        setStage({ step: 'done', summary: `Imported ${count.toLocaleString('en-PH')} trade${count === 1 ? '' : 's'} from the previous IPON app.` })
      } else {
        await restorePayload(db, analysis.envelope.payload)
        setStage({ step: 'done', summary: `Restored your backup from ${formatAsOf(analysis.envelope.exportedAt)}.` })
      }
    } catch (error) {
      setStage({ step: 'error', message: `Nothing was changed. ${error instanceof Error ? error.message : ''}`.trim() })
    }
  }

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file !== undefined) void read(file)
  }
  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file !== undefined) void read(file)
  }

  return (
    <>
      <PageHeader title="Import data" description="Bring your records from the previous IPON app, restore an IPON backup, or add trades from a spreadsheet. Files are read on this device and never uploaded." />
      <div className="mx-auto grid max-w-2xl gap-4">
        {browserData !== null && stage.step === 'choose' && (
          <Card className="border-gold/50">
            <h2 className="text-base font-semibold">Your previous IPON data is in this browser</h2>
            <p className="mt-1 text-sm text-muted">Review it and import it in one step. The original stays untouched, and the old app keeps working.</p>
            <Button variant="primary" className="mt-4" onClick={() => void analyze(browserData, 'Previous IPON app (this browser)')}>
              Review and import
            </Button>
          </Card>
        )}
        {(stage.step === 'choose' || stage.step === 'reading' || stage.step === 'error') && (
          <Card>
            <ol className="mb-5 grid gap-2 text-[15px] text-muted">
              <li>
                <span className="font-semibold text-ink">1.</span> In the previous IPON app, press <span className="font-semibold text-ink">Export</span>. It saves a file named pse-backup.json.
              </li>
              <li>
                <span className="font-semibold text-ink">2.</span> Choose that file here. You will see what IPON found before anything is saved.
              </li>
            </ol>
            <label
              htmlFor="import-file"
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                'flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition',
                dragging ? 'border-gold bg-gold-soft' : 'border-line-strong hover:border-gold hover:bg-surface-2',
              )}
            >
              <FileUp aria-hidden="true" className="size-8 text-gold-ink" strokeWidth={1.6} />
              <span className="font-semibold">{stage.step === 'reading' ? 'Reading the file…' : 'Choose a .json file'}</span>
              <span className="text-sm text-muted">or drop it here</span>
            </label>
            <input id="import-file" type="file" accept=".json,application/json" className="sr-only" onChange={onFile} disabled={stage.step === 'reading'} />
            {stage.step === 'error' && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {stage.message}
              </p>
            )}
          </Card>
        )}
        {stage.step === 'choose' && <CsvImport />}

        {stage.step === 'review' && stage.analysis.kind === 'legacy' && (
          <>
            <Card>
              <h2 className="text-base font-semibold">Found in {stage.fileName}</h2>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Tile label="Trades" value={stage.analysis.migrated.counts.transactions.migrated} {...(stage.analysis.migrated.counts.transactions.rejected > 0 ? { note: `${stage.analysis.migrated.counts.transactions.rejected} skipped` } : {})} />
                <Tile label="Prices" value={stage.analysis.migrated.counts.quotes} note="date unknown" />
                <Tile label="Dividend dates" value={stage.analysis.migrated.counts.dividendEvents} />
                <Tile label="Income & expenses" value={stage.analysis.migrated.counts.cashFlow.migrated} />
                <Tile label="Net worth history" value={stage.analysis.migrated.counts.snapshots.migrated} />
              </div>
            </Card>
            {stage.analysis.migrated.flags.some((flag) => flag.severity !== 'info') && (
              <Card>
                <h2 className="mb-3 text-base font-semibold">Please check</h2>
                <FlagList flags={stage.analysis.migrated.flags.filter((flag) => flag.severity !== 'info')} />
              </Card>
            )}
            {stage.analysis.migrated.flags.some((flag) => flag.severity === 'info') && (
              <details className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
                <summary className="min-h-11 content-center font-semibold">Notes about this data</summary>
                <div className="mt-3">
                  <FlagList flags={stage.analysis.migrated.flags.filter((flag) => flag.severity === 'info')} />
                </div>
              </details>
            )}
          </>
        )}

        {stage.step === 'review' && stage.analysis.kind === 'ipon-backup' && (
          <Card>
            <h2 className="text-base font-semibold">IPON backup from {formatAsOf(stage.analysis.envelope.exportedAt)}</h2>
            <p className="mt-1 text-sm text-muted">The checksum matches, so the file is intact.</p>
          </Card>
        )}

        {stage.step === 'review' && (
          <Card>
            {existing > 0 && (
              <p className="mb-4 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-sm text-warn">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>
                  This replaces the {existing.toLocaleString('en-PH')} records now on this device.{' '}
                  <a href={href.more} className="font-semibold underline underline-offset-2">
                    Download a backup first
                  </a>{' '}
                  if you may need them.
                </span>
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void confirm(stage.fileName, stage.analysis)}>
                {stage.analysis.kind === 'legacy' ? 'Import into IPON' : 'Restore backup'}
              </Button>
              <Button onClick={() => setStage({ step: 'choose' })}>Choose another file</Button>
            </div>
            <p className="mt-3 text-xs text-subtle">The original file is kept unchanged on this device, so the import can be reviewed later.</p>
          </Card>
        )}

        {stage.step === 'saving' && (
          <Card aria-busy="true">
            <p className="text-[15px] text-muted">Saving to this device…</p>
          </Card>
        )}

        {stage.step === 'done' && (
          <Card>
            <EmptyState icon={CircleCheck} title="Import complete" actions={<LinkButton variant="primary" href={href.overview}>Go to overview</LinkButton>}>
              {stage.summary}
            </EmptyState>
          </Card>
        )}
      </div>
    </>
  )
}
