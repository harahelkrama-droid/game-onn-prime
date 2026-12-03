import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Clapperboard, Film, Plus, Settings2, Zap } from 'lucide-react'
import { cn } from '../../lib/cn'
import { AddAnimeTab } from './AddAnimeTab'
import { ManageTab } from './ManageTab'
import { PromoVideosTab } from './PromoVideosTab'
import { RequestsTab } from './RequestsTab'
import { SupportTab } from './SupportTab'

const TABS = [
  { id: 'add', label: 'Adicionar anime', icon: Plus },
  { id: 'manage', label: 'Gerenciar lista', icon: Settings2 },
  { id: 'requests', label: 'Pedidos de vídeo', icon: Clapperboard },
  { id: 'support', label: 'Apoio (LivePix)', icon: Zap },
  { id: 'videos', label: 'Vídeos prontos', icon: Film },
] as const

type TabId = (typeof TABS)[number]['id']

function isValidTab(value: string | null): value is TabId {
  return TABS.some((item) => item.id === value)
}

export default function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlTab = searchParams.get('tab')
  const [tab, setTab] = useState<TabId>(isValidTab(urlTab) ? urlTab : 'add')

  useEffect(() => {
    if (isValidTab(urlTab) && urlTab !== tab) {
      setTab(urlTab)
    }
  }, [urlTab, tab])

  const handleSelectTab = (next: TabId) => {
    setTab(next)
    setSearchParams(next === 'add' ? {} : { tab: next }, { replace: true })
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-bold text-zinc-100 sm:text-4xl">
          Painel do admin
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Gerencie seus animes, veja os pedidos de vídeo (análise, comparações e teorias) e configure seu link do LivePix.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Seções do painel"
        className="flex gap-1 overflow-x-auto rounded-2xl bg-white/[0.04] p-1 ring-1 ring-white/8"
      >
        {TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={active}
              aria-controls={`panel-${item.id}`}
              onClick={() => handleSelectTab(item.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition',
                active
                  ? item.id === 'support'
                    ? 'bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-400/30'
                    : 'bg-white/12 text-white'
                  : 'text-zinc-400 hover:text-zinc-200',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'add' ? <AddAnimeTab /> : null}
        {tab === 'manage' ? <ManageTab /> : null}
        {tab === 'requests' ? <RequestsTab /> : null}
        {tab === 'support' ? <SupportTab /> : null}
        {tab === 'videos' ? <PromoVideosTab /> : null}
      </div>
    </div>
  )
}
