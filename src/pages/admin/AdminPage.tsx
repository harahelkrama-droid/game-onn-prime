import { useState } from 'react'
import { Clapperboard, Plus, Settings2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { AddAnimeTab } from './AddAnimeTab'
import { ManageTab } from './ManageTab'
import { RequestsTab } from './RequestsTab'

const TABS = [
  { id: 'add', label: 'Adicionar anime', icon: Plus },
  { id: 'manage', label: 'Gerenciar lista', icon: Settings2 },
  { id: 'requests', label: 'Pedidos de vídeo', icon: Clapperboard },
] as const

type TabId = (typeof TABS)[number]['id']

export default function AdminPage() {
  const [tab, setTab] = useState<TabId>('add')

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-bold text-zinc-100 sm:text-4xl">
          Painel do admin
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Digite só o nome do anime: capa, sinopse, episódios e ano são puxados automaticamente do
          MyAnimeList.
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
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition',
                active ? 'bg-white/12 text-white' : 'text-zinc-400 hover:text-zinc-200',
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
      </div>
    </div>
  )
}
