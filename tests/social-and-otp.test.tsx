import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders, AppRoutes } from '../src/App'
import { createLocalData } from '../src/data/local'
import type { DataClient } from '../src/data'
import * as jikanModule from '../src/lib/jikan'
import { APOTHECARY, FRIEREN_S1, SOLO_LEVELING } from './fixtures'

function renderApp(initialPath: string, client: DataClient) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AppProviders client={client}>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  )
}

describe('Admin OTP sem senha + criação de senha, Comentários e Lista compartilhável', () => {
  beforeEach(() => {
    vi.spyOn(jikanModule, 'getSeasonAnime').mockResolvedValue({
      items: [APOTHECARY, SOLO_LEVELING],
      page: 1,
      hasNextPage: false,
      total: 2,
    })
    vi.spyOn(jikanModule, 'searchAnime').mockResolvedValue({
      items: [FRIEREN_S1],
      page: 1,
      hasNextPage: false,
      total: 1,
    })
  })

  it('libera perfil de admin para harahellima@gmail via código de 6 dígitos (sem pedir senha), pede nova senha e depois permite login com e-mail/senha', async () => {
    const client = createLocalData({ storage: null, fixedOtpCode: '654321' })
    // garante que já existe outro usuário antes (para provar que admin vem do email harahellima@gmail e não de ser o 1º usuário)
    await client.signUp('outro@exemplo.com', '123456', 'Outro')
    await client.signOut()

    const view = renderApp('/entrar?next=%2Fadmin', client)
    const user = userEvent.setup()

    // Escolhe receber código por e-mail e digita "harahellima@gmail" (sem .com e sem senha)
    const emailInput = await screen.findByLabelText(/Seu e-mail \(sem precisar de senha\)/i)
    await user.type(emailInput, 'harahellima@gmail')
    expect(screen.getByText(/E-mail do dono reconhecido!/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Enviar código de 6 dígitos/i }))

    // Digita os 6 dígitos
    const codeInput = await screen.findByLabelText(/Código de 6 dígitos/i)
    await user.type(codeInput, '654321')
    await user.click(screen.getByRole('button', { name: /Verificar código/i }))

    // Pede para criar senha nova
    expect(await screen.findByRole('heading', { name: /Crie sua senha nova/i })).toBeInTheDocument()
    expect(screen.getByText(/Perfil de Administrador liberado!/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/^Nova senha/i), 'minhasenha99')
    await user.type(screen.getByLabelText(/Confirme a nova senha/i), 'minhasenha99')
    await user.click(screen.getByRole('button', { name: /Salvar senha e acessar/i }))

    // Cai direto no /admin liberado
    expect(await screen.findByRole('heading', { name: /Painel do admin/i })).toBeInTheDocument()

    // Faz logout e entra usando E-mail e senha recém-criada
    await client.signOut()
    view.unmount()

    renderApp('/entrar?next=%2Fadmin', client)
    await user.click(await screen.findByRole('tab', { name: /E-mail e senha/i }))
    await user.type(screen.getByLabelText('E-mail'), 'harahellima@gmail.com')
    await user.type(screen.getByLabelText('Senha'), 'minhasenha99')
    await user.click(screen.getByRole('button', { name: /Entrar com senha/i }))

    expect(await screen.findByRole('heading', { name: /Painel do admin/i })).toBeInTheDocument()
  })

  it('também permite escolher o método Telefone (SMS) com código de 6 dígitos e criar senha vinculada ao admin', async () => {
    const client = createLocalData({ storage: null, fixedOtpCode: '112233' })
    renderApp('/entrar?next=%2Fadmin', client)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Telefone \(SMS\)/i }))
    await user.type(screen.getByLabelText(/Seu telefone com DDD/i), '41999998888')
    await user.click(screen.getByRole('checkbox', { name: /Vincular ao e-mail do administrador/i }))
    await user.click(screen.getByRole('button', { name: /Enviar código de 6 dígitos/i }))

    await user.type(await screen.findByLabelText(/Código de 6 dígitos/i), '112233')
    await user.click(screen.getByRole('button', { name: /Verificar código/i }))

    expect(await screen.findByRole('heading', { name: /Crie sua senha nova/i })).toBeInTheDocument()
    await user.type(screen.getByLabelText(/^Nova senha/i), 'senhaSms123')
    await user.type(screen.getByLabelText(/Confirme a nova senha/i), 'senhaSms123')
    await user.click(screen.getByRole('button', { name: /Salvar senha e acessar/i }))

    expect(await screen.findByRole('heading', { name: /Painel do admin/i })).toBeInTheDocument()
  })

  it('permite comentar nos animes e compartilhar a lista pública de animes que já viu nas redes sociais', async () => {
    const client = createLocalData({ storage: null })
    await client.signUp('harahellima@gmail.com', '123456', 'Harahel')
    const admin = await client.getSession()
    const anime = await client.addAnime(jikanModule.jikanToAnimeInput(FRIEREN_S1), 9.8, admin!.id)
    await client.signOut()

    // Usuário leitor entra, comenta e marca como "Já assisti"
    await client.signUp('colega@exemplo.com', '123456', 'Lucas')
    const lucas = await client.getSession()

    const view = renderApp(`/animes/${anime.id}`, client)
    const user = userEvent.setup()

    const commentBox = await screen.findByPlaceholderText(/O que você achou desse anime/i)
    await user.type(commentBox, 'Obra-prima absoluta, trilha sonora impecável!')
    await user.click(screen.getByRole('button', { name: 'Comentar' }))

    expect(
      await screen.findByText('Obra-prima absoluta, trilha sonora impecável!'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Lucas' })).toBeInTheDocument()

    // Marca que já assistiu
    await user.click(screen.getByRole('button', { name: /Marcar como já assisti/i }))
    expect(
      await screen.findByRole('button', { name: /Já marquei como assistido/i }),
    ).toBeInTheDocument()

    view.unmount()

    // Qualquer colega sem login abre o link público /lista/:userId e vê a lista + botões de redes sociais
    await client.signOut()
    renderApp(`/lista/${lucas!.id}`, client)

    expect(
      await screen.findByRole('heading', { name: /Animes que Lucas já viu/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('Sousou no Frieren')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /WhatsApp/i })).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me'),
    )
    expect(screen.getByRole('link', { name: /Postar no X/i })).toHaveAttribute(
      'href',
      expect.stringContaining('twitter.com/intent/tweet'),
    )
    expect(screen.getByRole('link', { name: /Telegram/i })).toHaveAttribute(
      'href',
      expect.stringContaining('t.me/share/url'),
    )
  })
})
