import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, Settings2 } from 'lucide-react'
import { motion } from 'framer-motion'
import Background from './components/Background'
import BlockEditor from './components/BlockEditor'
import CalendarCard from './components/CalendarCard'
import Dock from './components/Dock'
import Hero from './components/Hero'
import JournalSheet from './components/JournalSheet'
import NewsCard from './components/NewsCard'
import Schedule from './components/Schedule'
import ServerPulse from './components/ServerPulse'
import SettingsSheet from './components/SettingsSheet'
import Toasts from './components/Toasts'
import { INITIAL_BLOCKS, hydrateSettings } from './data/mock'
import { useLocalStorage } from './hooks/useLocalStorage'
import { useNow } from './hooks/useNow'
import { dateKey, periodOf, toHttpUrl, uid } from './lib/time'

const STORAGE = { settings: 'central.settings', blocks: 'central.blocks', journal: 'central.journal' }

export default function App() {
  const now = useNow(1000)
  const [settings, setSettings] = useLocalStorage(STORAGE.settings, null, hydrateSettings)
  const [blocks, setBlocks] = useLocalStorage(STORAGE.blocks, INITIAL_BLOCKS)
  const [journal, setJournal] = useLocalStorage(STORAGE.journal, {})

  const [editor, setEditor] = useState({ open: false, block: null })
  const [journalOpen, setJournalOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toasts, setToasts] = useState([])
  const [installEvent, setInstallEvent] = useState(null)

  const period = settings.timeOverride === 'auto' ? periodOf(now) : settings.timeOverride
  const today = dateKey(now)

  /* ---------- helpers ---------- */
  const notify = useCallback(({ title, body }) => {
    const id = uid()
    setToasts((t) => [...t.slice(-2), { id, title, body }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600)
  }, [])

  // Shallow-merges nested groups (background, widgets, …) so callers can patch a single key.
  const updateSettings = useCallback(
    (patch) =>
      setSettings((s) => {
        const next = { ...s }
        for (const [k, v] of Object.entries(patch)) next[k] = v && typeof v === 'object' ? { ...s[k], ...v } : v
        return next
      }),
    [setSettings],
  )

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setInstallEvent(e)
    }
    const onInstalled = () => setInstallEvent(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  /* ---------- launching / AI ---------- */
  const openService = (service) => {
    const url = toHttpUrl(settings.services[service.id] ?? '')
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
      notify({ title: `Opening ${service.name}`, body: url })
    } else {
      notify({ title: `Launching ${service.name}`, body: 'Simulated — add its URL in Customize to open it for real.' })
    }
  }

  const askAI = (item) => {
    const base = toHttpUrl(settings.services.openwebui)
    notify({ title: 'Opening Open WebUI', body: item.prompt })
    if (base) window.open(`${base.replace(/\/$/, '')}/?q=${encodeURIComponent(item.prompt)}`, '_blank', 'noopener,noreferrer')
  }

  /* ---------- schedule ---------- */
  const toggleBlock = (id) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, done: !b.done } : b)))
  const openNewBlock = (start) => setEditor({ open: true, block: { id: '', title: '', start, dur: 30, type: 'work', done: false } })
  const openBlock = (block) => setEditor({ open: true, block })
  const closeEditor = useCallback(() => setEditor((e) => ({ ...e, open: false })), [])

  const saveBlock = (block) => {
    if (block.id) {
      setBlocks((bs) => bs.map((b) => (b.id === block.id ? block : b)))
    } else {
      setBlocks((bs) => [...bs, { ...block, id: uid() }])
      notify({ title: 'Task added', body: block.title })
    }
    closeEditor()
  }

  const deleteBlock = (id) => {
    setBlocks((bs) => bs.filter((b) => b.id !== id))
    closeEditor()
    notify({ title: 'Block removed' })
  }

  /* ---------- journal ---------- */
  const todayEntry = journal[today]
  const history = useMemo(() => Object.entries(journal).filter(([day]) => day !== today).sort(([a], [b]) => b.localeCompare(a)).slice(0, 3), [journal, today])
  const closeJournal = useCallback(() => setJournalOpen(false), [])
  const saveEntry = (entry) => {
    setJournal((j) => ({ ...j, [today]: { ...entry, savedAt: new Date().toISOString() } }))
    setJournalOpen(false)
    notify({ title: 'Goodnight, ' + settings.name, body: 'Your reflection was saved.' })
  }

  const resetAll = () => {
    setSettings(hydrateSettings())
    setBlocks(INITIAL_BLOCKS)
    setJournal({})
    setSettingsOpen(false)
    notify({ title: 'Everything reset' })
  }

  const install = async () => {
    installEvent.prompt()
    await installEvent.userChoice
    setInstallEvent(null)
  }

  const { widgets } = settings
  const hasRightStack = widgets.calendar || widgets.news

  return (
    <div className="min-h-dvh">
      <Background {...settings.background} />

      <main className="mx-auto max-w-[1500px] px-4 pb-44 pt-[max(1rem,env(safe-area-inset-top))] md:px-8 md:pb-48">
        <header className="flex items-center justify-between py-3 md:py-5">
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3">
            <img src="./icon.svg" alt="" className="h-8 w-8 rounded-xl" />
            <div>
              <p className="text-sm font-semibold leading-none tracking-wide text-zinc-100">The Central</p>
              <p className="mt-1 text-[11px] leading-none text-zinc-500">Command center</p>
            </div>
          </motion.div>
          <div className="flex items-center gap-2">
            {installEvent && (
              <button onClick={install} className="btn !px-3.5 !py-2 text-xs">
                <Download size={14} />
                Install
              </button>
            )}
            <motion.button whileTap={{ scale: 0.9, rotate: 30 }} whileHover={{ rotate: 45 }} onClick={() => setSettingsOpen(true)} aria-label="Open settings" className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-zinc-300 backdrop-blur-xl transition-colors hover:bg-white/10">
              <Settings2 size={17} />
            </motion.button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-12">
          <div className={`[&>section]:h-full ${widgets.serverPulse ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
            <Hero now={now} period={period} name={settings.name} blocks={blocks} todayEntry={todayEntry} onOpenJournal={() => setJournalOpen(true)} notify={notify} />
          </div>
          {widgets.serverPulse && (
            <div className="[&>section]:h-full lg:col-span-4">
              <ServerPulse delay={0.08} />
            </div>
          )}

          <div className={hasRightStack ? 'lg:col-span-5' : 'lg:col-span-12'}>
            <Schedule now={now} blocks={blocks} onToggle={toggleBlock} onAdd={openNewBlock} onEdit={openBlock} delay={0.16} />
          </div>
          {hasRightStack && (
            <div className="flex flex-col gap-4 md:gap-5 lg:col-span-7">
              {widgets.calendar && <CalendarCard now={now} countdown={settings.countdown} delay={0.22} />}
              {widgets.news && <NewsCard onAskAI={askAI} delay={0.28} />}
            </div>
          )}
        </div>
      </main>

      <Dock onOpen={openService} />
      <Toasts toasts={toasts} />

      <BlockEditor open={editor.open} block={editor.block} onClose={closeEditor} onSave={saveBlock} onDelete={deleteBlock} />
      <JournalSheet open={journalOpen} onClose={closeJournal} entry={todayEntry} history={history} onSave={saveEntry} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} settings={settings} update={updateSettings} onReset={resetAll} />
    </div>
  )
}
