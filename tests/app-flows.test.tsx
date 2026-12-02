import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders, AppRoutes } from '../src/App'
import { createLocalData } from '../src/data/local'
import type { DataClient } from '../src/data'
import * as jikanModule from '../src/lib/jikan'
import { APOTHECARY, FRIEREN_S1, FRIEREN_S2, SOLO_LEVELING } from './fixtures'

function renderApp(initialPath: string, client: DataClient) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AppProviders client={client}>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  )
}

describe('Fluxos completos do Meu Diário de Animes', () => {
  beforeEach(() => {
    vi.spyOn(jikanModule, 'getSeasonAnime').mockResolvedValue({
      items: [APOTHECARY, SOLO_LEVELING],
      page: 1,
      hasNextPage: false,
      total: 2,
    })
  })

  it('mostra "Animes da Temporada Atual" na home e permite ao admin "Adicionar na minha lista" com a capa certa', async () => {
    const client = createLocalData({ storage: null })
    await client.signUp('dono@diario.dev', '123456', 'Dono')

    renderApp('/', client)

    expect(
      await screen.findByRole('heading', { name: /Animes da Temporada Atual/i }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Kusuriya no Hitorigoto')).toBeInTheDocument()
    expect(screen.getByText('8,9')).toBeInTheDocument()

    const addButtons = screen.getAllByRole('button', { name: /Adicionar na minha lista/i })
    await userEvent.click(addButtons[0])

    await waitFor(async () => {
      const saved = await client.listAnimes()
      expect(saved).toHaveLength(1)
      expect(saved[0].title).toBe('Kusuriya no Hitorigoto')
      expect(saved[0].coverUrl).toBe(
        'https://cdn.myanimelist.net/images/anime/1708/138033l.webp',
      )
    })

    expect(await screen.findByRole('link', { name: /Ver na lista/i })).toBeInTheDocument()
  })

  it('no painel de admin busca pelo nome, permite escolher entre resultados com o mesmo nome e sugere correção quando digitado errado', async () => {
    const searchSpy = vi.spyOn(jikanModule, 'searchAnime').mockImplementation(async (query) => {
      const q = query.trim().toLowerCase()
      if (q === 'frieren') {
        return { items: [FRIEREN_S1, FRIEREN_S2], page: 1, hasNextPage: false, total: 2 }
      }
      return { items: [], page: 1, hasNextPage: false, total: 0 }
    })

    const client = createLocalData({ storage: null })
    await client.signUp('dono@diario.dev', '123456', 'Dono')

    renderApp('/admin', client)
    const user = userEvent.setup()

    const searchInput = await screen.findByLabelText('Nome do anime')

    // 1) Nome digitado errado -> mostra sugestões parecidas
    await user.type(searchInput, 'Freiren')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(await screen.findByText(/Não encontramos “Freiren”/i)).toBeInTheDocument()
    const suggestionButton = screen.getByRole('button', { name: 'Frieren' })
    expect(suggestionButton).toBeInTheDocument()

    // 2) Clicar na sugestão refaz a busca e mostra as 2 temporadas para escolher antes de salvar
    await user.click(suggestionButton)

    expect(
      await screen.findByText(/Encontramos 2 animes\. Escolha qual é o certo antes de salvar\./i),
    ).toBeInTheDocument()
    expect(screen.getByText('Sousou no Frieren')).toBeInTheDocument()
    expect(screen.getByText('Sousou no Frieren 2nd Season')).toBeInTheDocument()

    const chooseButtons = screen.getAllByRole('button', { name: 'Escolher esse' })
    await user.click(chooseButtons[0])

    // Modal mostra dados puxados da Jikan (capa, sinopse, episódios, ano/temporada) antes de salvar
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Sousou no Frieren')).toBeInTheDocument()
    expect(within(dialog).getByText('28 episódios')).toBeInTheDocument()
    expect(within(dialog).getByText('Outono 2023')).toBeInTheDocument()
    expect(within(dialog).getByText(/maga élfica Frieren/i)).toBeInTheDocument()

    const ownerField = within(dialog).getByLabelText(/Minha nota para esse anime/i)
    await user.type(ownerField, '9.5')
    await user.click(within(dialog).getByRole('button', { name: /Salvar na minha lista/i }))

    // Redireciona para a página do anime salvo
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sousou no Frieren' }),
    ).toBeInTheDocument()
    expect(screen.getByText('9,5')).toBeInTheDocument()
    expect(searchSpy).toHaveBeenCalled()
  })

  it('sem login só vê; com login vota de 0 a 10, pode mudar a nota depois, atualiza média/contagem e pede próximo vídeo', async () => {
    const client = createLocalData({ storage: null })
    // cria admin, cadastra o anime e sai
    await client.signUp('dono@diario.dev', '123456', 'Dono')
    const adminSession = await client.getSession()
    const created = await client.addAnime(
      jikanModule.jikanToAnimeInput(FRIEREN_S1),
      9.5,
      adminSession!.id,
    )
    await client.signOut()

    const view = renderApp(`/animes/${created.id}`, client)
    const user = userEvent.setup()

    // Visitante anônimo vê Minha nota e Nota da galera, mas não pode votar nem pedir vídeo sem entrar
    expect(await screen.findByRole('heading', { name: 'Sousou no Frieren' })).toBeInTheDocument()
    expect(screen.getByText('Minha nota')).toBeInTheDocument()
    expect(screen.getByText('Nota da galera')).toBeInTheDocument()
    expect(screen.getByText('9,5')).toBeInTheDocument()
    expect(screen.getByText(/Entre na sua conta para dar uma nota de 0 a 10\./i)).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: /Sua nota/i })).toBeNull()

    view.unmount()

    // Usuário comum logado dá nota 8, depois muda para 10, e clica em "Quero vídeo sobre esse"
    await client.signUp('leitor@diario.dev', '123456', 'Leitor')
    renderApp(`/animes/${created.id}`, client)

    const group = await screen.findByRole('radiogroup', { name: /Sua nota/i })
    expect(within(group).getAllByRole('radio')).toHaveLength(11) // 0 a 10

    await user.click(within(group).getByRole('radio', { name: 'Nota 8' }))
    await waitFor(() => {
      expect(screen.getAllByText('1 voto').length).toBeGreaterThan(0)
    })
    expect(within(group).getByRole('radio', { name: 'Nota 8' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    // Muda a nota depois para 10 -> continua 1 votante, média vira 10,0
    await user.click(within(group).getByRole('radio', { name: 'Nota 10' }))
    await waitFor(async () => {
      const stats = await client.listStats()
      expect(stats[created.id]).toMatchObject({ ratingCount: 1, ratingAvg: 10, requestCount: 0 })
    })

    // Pede vídeo escolhendo o formato (ex.: Comparar animes) e escrevendo na caixa de texto
    await user.click(screen.getByRole('radio', { name: /Comparar animes/i }))
    const ideaInput = screen.getByLabelText(
      /Escreva como você quer esse vídeo/i,
    )
    await user.type(
      ideaInput,
      'Quero comparar o sistema de magia de Frieren com Dungeon Meshi!',
    )
    await user.click(
      screen.getByRole('button', { name: /Enviar pedido de vídeo/i }),
    )

    await waitFor(async () => {
      const stats = await client.listStats()
      expect(stats[created.id].requestCount).toBe(1)
    })
    expect(
      await screen.findByText(/Seu pedido de vídeo foi enviado!/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Quero comparar o sistema de magia de Frieren com Dungeon Meshi!/i),
    ).toBeInTheDocument()
  })

  it('mostra as ideias de vídeo (análise, comparar animes, teorias) no painel do admin e permite configurar o LivePix', async () => {
    const client = createLocalData({ storage: null })
    await client.signUp('harahellima@gmail.com', '123456', 'Harahel')
    const adminSession = await client.getSession()
    const created = await client.addAnime(
      jikanModule.jikanToAnimeInput(FRIEREN_S1),
      9.8,
      adminSession!.id,
    )
    await client.signOut()

    // Dois inscritos pedem vídeos com tipos e textos diferentes
    await client.signUp('otaku1@gmail.com', '123456', 'Otaku Teórico')
    const u1 = await client.getSession()
    await client.setRequest(u1!.id, created.id, true, {
      videoType: 'teorias',
      idea: 'Teoria sobre o passado de Flamme e Serie em Aureole',
      authorName: 'Otaku Teórico',
    })
    await client.signOut()

    await client.signUp('otaku2@gmail.com', '123456', 'Ana Análises')
    const u2 = await client.getSession()
    await client.setRequest(u2!.id, created.id, true, {
      videoType: 'analise',
      idea: 'Análise completa da direção de arte e da passagem do tempo',
      authorName: 'Ana Análises',
    })
    await client.signOut()

    // Admin entra e vê os pedidos escritos e configura o LivePix
    await client.signIn('harahellima@gmail.com', '123456')
    renderApp('/admin?tab=requests', client)
    const user = userEvent.setup()

    expect(
      await screen.findByText(/Teoria sobre o passado de Flamme e Serie em Aureole/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Análise completa da direção de arte e da passagem do tempo/i),
    ).toBeInTheDocument()
    expect(screen.getByText('Otaku Teórico')).toBeInTheDocument()
    expect(screen.getByText('Ana Análises')).toBeInTheDocument()

    // Vai para a aba Apoio (LivePix) e salva o link oficial
    await user.click(screen.getByRole('tab', { name: /Apoio \(LivePix\)/i }))
    const urlInput = await screen.findByLabelText(/Link da sua página no LivePix/i)
    await user.clear(urlInput)
    await user.type(urlInput, 'https://livepix.gg/meudiarioanimes')
    await user.click(screen.getByRole('button', { name: /Salvar LivePix/i }))

    await waitFor(async () => {
      const saved = await client.getSupportSettings()
      expect(saved.livepixUrl).toBe('https://livepix.gg/meudiarioanimes')
    })

    // Abre o botão LivePix do cabeçalho e verifica o link configurado
    const headerSupportBtn = screen.getAllByRole('button', { name: /LivePix · Apoiar/i })[0]
    await user.click(headerSupportBtn)
    const link = await screen.findByRole('link', { name: /Abrir LivePix e apoiar com Pix/i })
    expect(link).toHaveAttribute('href', 'https://livepix.gg/meudiarioanimes')
  })
})
