import { useState } from 'react'
import type { Specialist } from '../../types'
import { useI18n } from '../../i18n'
import { useToast } from '../../toast'
import { useConfirm } from '../../confirm'
import { smallBtn } from './AdminRequests'
import { ChevronUp, ChevronDown, Eye, EyeOff, Trash2 } from '../../icons'
import {
  useCategories, saveCategory, deleteCategory, moveCategory, slugify,
  CATEGORY_ICON_CHOICES, type Category, type CategoryInput,
} from '../../lib/categories'

const COLORS = ['#E64D4D', '#E6844D', '#E6C94D', '#4DE6A0', '#4DB5E6', '#844DE6', '#E64DA8', '#4D84E6', '#0ABAB5', '#C94DE6', '#E6A44D', '#F0647D', '#7C8CFF']

const input: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 12, fontSize: 14,
  border: '1px solid rgba(var(--fg-rgb),0.12)', background: 'rgba(var(--fg-rgb),0.04)', color: 'var(--ink)',
  fontFamily: 'Outfit, Onest, sans-serif', outline: 'none',
}
const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 700, margin: '0 0 4px', color: 'rgba(var(--fg-rgb),calc(0.6 * var(--tb)))' }

function blank(nextSort: number): CategoryInput {
  return { key: '', slug: '', names: { ru: '', uz: '', en: '' }, icon: 'sparkles', color: '#0ABAB5', sort: nextSort, active: true }
}

function Editor({ initial, isNew, onClose }: { initial: CategoryInput; isNew: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const { notify } = useToast()
  const [c, setC] = useState<CategoryInput>(initial)
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const [busy, setBusy] = useState(false)

  function setName(lang: 'ru' | 'uz' | 'en', value: string) {
    setC(prev => {
      const next = { ...prev, names: { ...prev.names, [lang]: value } }
      if (isNew && !slugTouched && lang === 'ru') next.slug = slugify(value)
      return next
    })
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const names = { ru: c.names.ru.trim(), uz: c.names.uz.trim(), en: c.names.en.trim() }
    if (names.ru.length < 2 || names.uz.length < 2 || names.en.length < 2) return notify(t('adminCat.errNames'))
    const slug = slugify(c.slug)
    if (slug.length < 2) return notify(t('adminCat.errSlug'))
    // New keys come from the address; they never change afterwards (listings point at them).
    const key = isNew ? slug.replace(/-/g, '_').slice(0, 32) : c.key
    setBusy(true)
    const err = await saveCategory({ ...c, key, slug, names }, isNew)
    setBusy(false)
    if (err === 'duplicate') return notify(t('adminCat.errDuplicate'))
    if (err) return notify(/slug_reserved|check/i.test(err) ? t('adminCat.errSlug') : t('err.updateSession'))
    notify(t('admin.updated'), 'success')
    onClose()
  }

  return (
    <form onSubmit={save} className="glass pop-in" style={{ borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>{isNew ? t('adminCat.new') : t('adminCat.edit')}</p>
      {(['ru', 'uz', 'en'] as const).map(lang => (
        <label key={lang} style={{ display: 'block' }}>
          <span style={label}>{t(`adminCat.name.${lang}`)}</span>
          <input style={input} value={c.names[lang]} maxLength={40} onChange={e => setName(lang, e.target.value)} />
        </label>
      ))}
      <label style={{ display: 'block' }}>
        <span style={label}>{t('adminCat.slug')}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 13, opacity: 0.6 }}>whaleapp.uz/</span>
          <input
            style={input}
            value={c.slug}
            maxLength={40}
            onChange={e => { setSlugTouched(true); setC(prev => ({ ...prev, slug: e.target.value.toLowerCase() })) }}
          />
        </div>
        {!isNew && <p style={{ margin: '4px 0 0', fontSize: 11.5, opacity: 0.6 }}>{t('adminCat.slugWarn')}</p>}
      </label>
      <div>
        <span style={label}>{t('adminCat.icon')}</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {Object.entries(CATEGORY_ICON_CHOICES).map(([name, Icon]) => {
            const on = c.icon === name
            return (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={on}
                onClick={() => setC(prev => ({ ...prev, icon: name }))}
                style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', border: on ? `2px solid ${c.color}` : '1px solid rgba(var(--fg-rgb),0.1)', background: on ? `${c.color}22` : 'transparent', cursor: 'pointer' }}
              >
                <Icon size={17} color={on ? c.color : 'var(--ink)'} strokeWidth={1.8} />
              </button>
            )
          })}
        </div>
      </div>
      <div>
        <span style={label}>{t('adminCat.color')}</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {COLORS.map(col => (
            <button
              key={col}
              type="button"
              aria-label={col}
              aria-pressed={c.color === col}
              onClick={() => setC(prev => ({ ...prev, color: col }))}
              style={{ width: 26, height: 26, borderRadius: '50%', background: col, border: c.color === col ? '3px solid var(--ink)' : '2px solid transparent', cursor: 'pointer' }}
            />
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button type="submit" disabled={busy} style={{ ...smallBtn, flex: 1, background: '#0ABAB5', color: '#080808', opacity: busy ? 0.6 : 1 }}>{t('adminCat.save')}</button>
        <button type="button" onClick={onClose} style={{ ...smallBtn, flex: 1 }}>{t('adminCat.cancel')}</button>
      </div>
    </form>
  )
}

/** Admin: the categories visitors see, their order, names in three languages, icon and address. */
export default function AdminCategories({ specialists }: { specialists: Specialist[] | null }) {
  const { t, lang } = useI18n()
  const { notify } = useToast()
  const confirm = useConfirm()
  const categories = useCategories()
  const [editing, setEditing] = useState<{ value: CategoryInput; isNew: boolean } | null>(null)

  const countFor = (key: string) => (specialists ?? []).filter(s => s.categoryKey === key || s.extraCategories.includes(key)).length
  const nameOf = (c: Category) => c.names[lang as 'ru' | 'uz' | 'en'] || c.names.en

  async function toggle(c: Category) {
    const err = await saveCategory({ ...c, active: !c.active }, false)
    notify(err ? t('err.updateSession') : t('admin.updated'), err ? undefined : 'success')
  }

  async function remove(c: Category) {
    if (countFor(c.key) > 0) return notify(t('adminCat.inUse', { n: countFor(c.key) }))
    const ok = await confirm({ title: t('adminCat.deleteTitle', { name: nameOf(c) }), confirmLabel: t('portfolio.remove'), danger: true })
    if (!ok) return
    const err = await deleteCategory(c.key)
    if (err === 'in_use') return notify(t('adminCat.inUse', { n: countFor(c.key) || 1 }))
    notify(err ? t('err.updateSession') : t('admin.updated'), err ? undefined : 'success')
  }

  async function move(c: Category, dir: -1 | 1) {
    const err = await moveCategory(c.key, dir)
    if (err) notify(t('err.updateSession'))
  }

  const nextSort = (categories[categories.length - 1]?.sort ?? 0) + 10

  return (
    <>
      <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'rgba(var(--fg-rgb),calc(0.55 * var(--tb)))' }}>{t('adminCat.hint')}</p>

      {editing ? (
        <Editor initial={editing.value} isNew={editing.isNew} onClose={() => setEditing(null)} />
      ) : (
        <button onClick={() => setEditing({ value: blank(nextSort), isNew: true })} style={{ ...smallBtn, background: '#0ABAB5', color: '#080808', padding: '12px 18px' }}>
          + {t('adminCat.add')}
        </button>
      )}

      {categories.map((c, i) => {
        const Icon = CATEGORY_ICON_CHOICES[c.icon] ?? CATEGORY_ICON_CHOICES.sparkles
        const count = countFor(c.key)
        return (
          <div key={c.key} className="glass" style={{ borderRadius: 14, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10, opacity: c.active ? 1 : 0.55 }}>
            <span style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${c.color}1a` }}>
              <Icon size={18} color={c.color} strokeWidth={1.8} />
            </span>
            <button onClick={() => setEditing({ value: { ...c }, isNew: false })} style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none', border: 'none', padding: 0, color: 'var(--ink)', cursor: 'pointer' }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {nameOf(c)}{!c.active ? ` · ${t('adminCat.hidden')}` : ''}
              </p>
              <p style={{ margin: 0, fontSize: 11.5, opacity: 0.6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {t('adminCat.listings', { n: count })} · whaleapp.uz/{c.slug}
              </p>
            </button>
            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
              <button aria-label={t('adminCat.up')} disabled={i === 0} onClick={() => move(c, -1)} style={{ ...smallBtn, padding: 6, opacity: i === 0 ? 0.3 : 1 }}><ChevronUp size={15} /></button>
              <button aria-label={t('adminCat.down')} disabled={i === categories.length - 1} onClick={() => move(c, 1)} style={{ ...smallBtn, padding: 6, opacity: i === categories.length - 1 ? 0.3 : 1 }}><ChevronDown size={15} /></button>
              <button aria-label={c.active ? t('adminCat.hide') : t('adminCat.show')} onClick={() => toggle(c)} style={{ ...smallBtn, padding: 6 }}>{c.active ? <Eye size={15} /> : <EyeOff size={15} />}</button>
              <button aria-label={t('portfolio.remove')} onClick={() => remove(c)} style={{ ...smallBtn, padding: 6, background: 'rgba(255,77,109,0.12)', color: '#ff4d6d' }}><Trash2 size={15} /></button>
            </div>
          </div>
        )
      })}
    </>
  )
}
