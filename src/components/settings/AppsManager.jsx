import { useState } from 'react'
import { Reorder, useDragControls } from 'framer-motion'
import { ArrowDown, ArrowUp, Check, GripVertical, Pencil, Plus, Trash2, X } from 'lucide-react'
import ColorPicker from '../ColorPicker'
import IconPicker from '../IconPicker'
import { AppIcon } from '../../lib/icons'
import { move, remove, upsert } from '../../lib/collections'
import { isPrimaryPointer } from '../../lib/mouse'
import { toHttpUrl, uid } from '../../lib/time'

const NEW = 'new'
const blank = () => ({ id: '', title: '', url: '', icon: 'globe', color: '' })

function IconBtn({ icon: Icon, label, onClick, disabled, danger }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className={`grid h-8 w-8 place-items-center rounded-lg transition-colors disabled:opacity-25 ${danger ? 'text-zinc-500 hover:bg-blush/15 hover:text-blush' : 'text-zinc-500 hover:bg-white/10 hover:text-zinc-100'}`}>
      <Icon size={14} />
    </button>
  )
}

function AppForm({ initial, onSave, onCancel }) {
  const [app, setApp] = useState(initial)
  const set = (patch) => setApp((a) => ({ ...a, ...patch }))
  const urlBad = app.url.trim() !== '' && !toHttpUrl(app.url)
  const valid = app.title.trim() && !urlBad

  return (
    <form
      className="space-y-3 rounded-2xl border border-accent/20 bg-accent/[0.04] p-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSave({ ...app, id: app.id || uid(), title: app.title.trim(), url: app.url.trim() })
      }}
    >
      <input autoFocus value={app.title} onChange={(e) => set({ title: e.target.value })} placeholder="Label (e.g. Nextcloud)" aria-label="App label" className="field" />
      <div>
        <input value={app.url} onChange={(e) => set({ url: e.target.value })} placeholder="URL (e.g. https://cloud.home.lan)" inputMode="url" aria-label="App URL" className="field" />
        {urlBad && <p className="mt-1 text-xs text-blush">That does not look like a valid URL.</p>}
      </div>
      <div>
        <p className="eyebrow mb-1.5">Icon</p>
        <IconPicker value={app.icon} onChange={(icon) => set({ icon })} color={app.color} />
      </div>
      <div>
        <p className="eyebrow mb-1.5">Colour (optional)</p>
        <ColorPicker value={app.color} onChange={(color) => set({ color })} allowNone />
      </div>
      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={!valid} className="btn btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-40">
          <Check size={14} />
          {initial.id ? 'Save app' : 'Add app'}
        </button>
        <button type="button" onClick={onCancel} className="btn">
          <X size={14} />
          Cancel
        </button>
      </div>
    </form>
  )
}

function AppRow({ app, index, count, editing, onEdit, onSave, onCancel, onDelete, onMove }) {
  const controls = useDragControls()
  const [confirm, setConfirm] = useState(false)
  const color = app.color || '#d4d7e0'

  return (
    <Reorder.Item value={app} dragListener={false} dragControls={controls} className="list-none" whileDrag={{ scale: 1.02, zIndex: 10 }}>
      {editing ? (
        <AppForm initial={app} onSave={onSave} onCancel={onCancel} />
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] py-2 pl-2 pr-1.5">
          <span onPointerDown={(e) => isPrimaryPointer(e) && controls.start(e)} className="hidden shrink-0 cursor-grab touch-none text-zinc-600 hover:text-zinc-300 active:cursor-grabbing md:block" aria-hidden>
            <GripVertical size={16} />
          </span>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border" style={{ color, borderColor: `color-mix(in srgb, ${color} 28%, transparent)`, backgroundColor: `color-mix(in srgb, ${color} 13%, transparent)` }}>
            <AppIcon name={app.icon} size={17} strokeWidth={1.6} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-zinc-100">{app.title}</p>
            <p className="truncate text-xs text-zinc-600">{app.url || 'No URL: simulated launch'}</p>
          </div>

          {confirm ? (
            <div className="flex items-center gap-1 text-xs">
              <button onClick={onDelete} className="rounded-lg bg-blush/15 px-2 py-1.5 text-blush hover:bg-blush/25">
                Delete
              </button>
              <button onClick={() => setConfirm(false)} className="rounded-lg px-2 py-1.5 text-zinc-400 hover:bg-white/10">
                Keep
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center">
              <IconBtn label={`Move ${app.title} up`} disabled={index === 0} onClick={() => onMove(-1)} icon={ArrowUp} />
              <IconBtn label={`Move ${app.title} down`} disabled={index === count - 1} onClick={() => onMove(1)} icon={ArrowDown} />
              <IconBtn label={`Edit ${app.title}`} onClick={onEdit} icon={Pencil} />
              <IconBtn label={`Delete ${app.title}`} onClick={() => setConfirm(true)} icon={Trash2} danger />
            </div>
          )}
        </div>
      )}
    </Reorder.Item>
  )
}

/** Full CRUD and reorder for QuickLaunch apps. */
export default function AppsManager({ apps, setApps }) {
  const [editing, setEditing] = useState(null) // an app id, or NEW

  const save = (app) => {
    setApps((list) => upsert(list, app))
    setEditing(null)
  }

  return (
    <div className="space-y-2.5">
      <Reorder.Group axis="y" values={apps} onReorder={setApps} className="space-y-2">
        {apps.map((app, i) => (
          <AppRow
            key={app.id}
            app={app}
            index={i}
            count={apps.length}
            editing={editing === app.id}
            onEdit={() => setEditing(app.id)}
            onCancel={() => setEditing(null)}
            onSave={save}
            onDelete={() => setApps((list) => remove(list, app.id))}
            onMove={(d) => setApps((list) => move(list, app.id, d))}
          />
        ))}
      </Reorder.Group>

      {apps.length === 0 && editing !== NEW && <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-center text-xs text-zinc-600">No apps yet. Add your first server app below.</p>}

      {editing === NEW ? (
        <AppForm initial={blank()} onCancel={() => setEditing(null)} onSave={save} />
      ) : (
        <button type="button" onClick={() => setEditing(NEW)} className="btn w-full !border-dashed">
          <Plus size={15} />
          Add app
        </button>
      )}
    </div>
  )
}
