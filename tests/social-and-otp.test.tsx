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

describe('Fluxo de cadastro em etapas (e-mail sem temporário → método E-mail/SMS → nome, nascimento e idade), Login OTP sem caixinha e Social', () => {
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

  it('no cadastro pede apenas o e-mail (bloqueando e-mails temporários), pede um dos dois métodos (SMS ou E-mail) e finaliza com nome, data de nascimento e idade', async () => {
    const client = createLocalData({ storage: null, fixedOtpCode: '778899' })
    renderApp('/cadastro?next=%2Fadmin', client)
    const user = userEvent.setup()

    // Etapa 1: só pede o e-mail pessoal
    const emailInput = await screen.findByLabelText(/Seu e-mail pessoal/i)
    expect(screen.queryByLabelText(/Seu nome/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()

    // Tenta usar e-mail temporário -> deve bloquear
    await user.type(emailInput, 'teste@yopmail.com')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      await screen.findByText(/E-mails temporários ou descartáveis não são permitidos/i),
    ).toBeInTheDocument()

    // Corrige para o e-mail real do admin
    await user.clear(emailInput)
    await user.type(emailInput, 'harahellima@gmail.com')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    // Etapa 2: escolher um dos dois métodos (E-mail ou SMS) — sem nenhuma caixinha extra!
    expect(await screen.findByRole('heading', { name: /Confirme sua conta/i })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Código por SMS/i }))
    await user.type(
      screen.getByLabelText(/Seu celular com DDD para receber o SMS/i),
      '41999998888',
    )
    await user.click(screen.getByRole('button', { name: /Enviar código por SMS/i }))

    // Etapa 3: confirma código de 6 dígitos
    await user.type(await screen.findByLabelText(/Código de confirmação/i), '778899')
    await user.click(screen.getByRole('button', { name: /Confirmar conta/i }))

    // Etapa 4: pede Nome, Data de nascimento, Idade e senha
    expect(await screen.findByRole('heading', { name: /Complete seu perfil/i })).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Seu nome/i), 'Harahel Lima')
    const birthInput = screen.getByLabelText(/Data de nascimento/i)
    await user.type(birthInput, '2000-05-15')

    // Idade já foi preenchida automaticamente pela data de nascimento (2026 - 2000 = 26)
    const ageInput = screen.getByLabelText(/Idade/i) as HTMLInputElement
    expect(Number(ageInput.value)).toBeGreaterThanOrEqual(25)

    await user.type(screen.getByLabelText(/Crie sua senha/i), 'minhaSenhaForte')
    await user.type(screen.getByLabelText(/Confirme sua senha/i), 'minhaSenhaForte')
    await user.click(screen.getByRole('button', { name: /Concluir cadastro/i }))

    // Entra direto no painel do Admin já com nome, nascimento e idade salvos
    expect(await screen.findByRole('heading', { name: /Painel do admin/i })).toBeInTheDocument()
    const logged = await client.getSession()
    expect(logged?.name).toBe('Harahel Lima')
    expect(logged?.birthDate).toBe('2000-05-15')
    expect(logged?.age).toBe(Number(ageInput.value))
    expect(logged?.profileCompleted).toBe(true)
  })

  it('no login permite entrar com harahellima@gmail via código de 6 dígitos sem senha e sem nenhuma caixinha checkbox', async () => {
    const client = createLocalData({ storage: null, fixedOtpCode: '654321' })
    await client.signUp('outro@gmail.com', '123456', 'Outro')
    await client.signOut()

    const view = renderApp('/entrar?next=%2Fadmin', client)
    const user = userEvent.setup()

    // Garante que aquela caixinha (checkbox) não existe nem na aba Telefone nem na aba E-mail
    await user.click(await screen.findByRole('button', { name: /Telefone \(SMS\)/i }))
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^E-mail$/i }))
    const emailInput = await screen.findByLabelText(/Seu e-mail \(sem precisar de senha\)/i)
    await user.type(emailInput, 'harahellima@gmail')
    expect(screen.getByText(/E-mail do dono reconhecido!/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Enviar código de 6 dígitos/i }))

    const codeInput = await screen.findByLabelText(/Código de 6 dígitos/i)
    await user.type(codeInput, '654321')
    await user.click(screen.getByRole('button', { name: /Verificar código/i }))

    expect(await screen.findByRole('heading', { name: /Crie sua senha nova/i })).toBeInTheDocument()
    await user.type(screen.getByLabelText(/^Nova senha/i), 'minhasenha99')
    await user.type(screen.getByLabelText(/Confirme a nova senha/i), 'minhasenha99')
    await user.click(screen.getByRole('button', { name: /Salvar senha e acessar/i }))

    expect(await screen.findByRole('heading', { name: /Painel do admin/i })).toBeInTheDocument()

    await client.signOut()
    view.unmount()

    renderApp('/entrar?next=%2Fadmin', client)
    await user.click(await screen.findByRole('tab', { name: /E-mail e senha/i }))
    await user.type(screen.getByLabelText('E-mail'), 'harahellima@gmail.com')
    await user.type(screen.getByLabelText('Senha'), 'minhasenha99')
    await user.click(screen.getByRole('button', { name: /Entrar com senha/i }))

    expect(await screen.findByRole('heading', { name: /Painel do admin/i })).toBeInTheDocument()
  })

  it('permite comentar nos animes e compartilhar a lista pública de animes que já viu nas redes sociais', async () => {
    const client = createLocalData({ storage: null })
    await client.signUp('harahellima@gmail.com', '123456', 'Harahel')
    const admin = await client.getSession()
    const anime = await client.addAnime(jikanModule.jikanToAnimeInput(FRIEREN_S1), 9.8, admin!.id)
    await client.signOut()

    await client.signUp('colega@gmail.com', '123456', 'Lucas')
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

    await user.click(screen.getByRole('button', { name: /Marcar como já assisti/i }))
    expect(
      await screen.findByRole('button', { name: /Já marquei como assistido/i }),
    ).toBeInTheDocument()

    view.unmount()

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
