import { useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, Save, Zap } from 'lucide-react'
import { LivePixSupportModal } from '../../components/support/LivePixSupportModal'
import { Button } from '../../components/ui/Button'
import { useAnimes } from '../../context/AnimesContext'
import { useToast } from '../../context/ToastContext'

export function SupportTab() {
  const { supportSettings, saveSupportSettings } = useAnimes()
  const { toast } = useToast()

  const [livepixUrl, setLivepixUrl] = useState(supportSettings.livepixUrl)
  const [supportMessage, setSupportMessage] = useState(supportSettings.supportMessage)
  const [monthlyGoal, setMonthlyGoal] = useState(
    supportSettings.monthlyGoalBrl ? String(supportSettings.monthlyGoalBrl) : '',
  )
  const [saving, setSaving] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)

  useEffect(() => {
    setLivepixUrl(supportSettings.livepixUrl)
    setSupportMessage(supportSettings.supportMessage)
    setMonthlyGoal(
      supportSettings.monthlyGoalBrl ? String(supportSettings.monthlyGoalBrl) : '',
    )
  }, [
    supportSettings.livepixUrl,
    supportSettings.supportMessage,
    supportSettings.monthlyGoalBrl,
  ])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const parsedGoal = monthlyGoal.trim() ? Number(monthlyGoal.trim()) : null
      await saveSupportSettings({
        livepixUrl,
        supportMessage,
        monthlyGoalBrl:
          parsedGoal !== null && !Number.isNaN(parsedGoal) && parsedGoal > 0
            ? parsedGoal
            : null,
      })
      toast('Configuração do LivePix salva com sucesso!', 'success')
    } catch (e) {
      toast(
        e instanceof Error ? e.message : 'Não foi possível salvar a configuração.',
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-5 rounded-3xl border border-emerald-400/20 bg-night-850 p-6"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30">
            <Zap className="size-5 fill-current" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Financiamento &amp; Apoio pelo LivePix
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Conecte sua página do LivePix para receber Pix instantâneo com mensagens dos inscritos direto pelo cabeçalho, rodapé e pedidos de vídeo.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="livepix-url-input"
            className="block text-xs font-semibold text-zinc-300"
          >
            Link da sua página no LivePix
          </label>
          <input
            id="livepix-url-input"
            type="url"
            value={livepixUrl}
            onChange={(event) => setLivepixUrl(event.target.value)}
            placeholder="https://livepix.gg/seu-usuario"
            className="mt-1.5 w-full rounded-xl border border-white/12 bg-night-900 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/20 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-zinc-500">
            Crie grátis em{' '}
            <a
              href="https://livepix.gg"
              target="_blank"
              rel="noreferrer"
              className="text-emerald-300 underline underline-offset-2 hover:text-emerald-200"
            >
              livepix.gg
            </a>{' '}
            e cole seu link público acima (ex.: <code>https://livepix.gg/meudiarioanimes</code>).
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="livepix-message-input"
              className="block text-xs font-semibold text-zinc-300"
            >
              Mensagem exibida aos apoiadores
            </label>
            <span className="text-[11px] text-zinc-500">{supportMessage.length}/400</span>
          </div>
          <textarea
            id="livepix-message-input"
            rows={3}
            maxLength={400}
            value={supportMessage}
            onChange={(event) => setSupportMessage(event.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/12 bg-night-900 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="livepix-goal-input"
            className="block text-xs font-semibold text-zinc-300"
          >
            Meta mensal em R$ (opcional)
          </label>
          <input
            id="livepix-goal-input"
            type="number"
            min={0}
            step={10}
            value={monthlyGoal}
            onChange={(event) => setMonthlyGoal(event.target.value)}
            placeholder="Ex.: 150"
            className="mt-1.5 w-44 rounded-xl border border-white/12 bg-night-900 px-3.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-400/60 focus:ring-2 focus:ring-emerald-400/20 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            type="submit"
            disabled={saving}
            className="bg-gradient-to-r from-emerald-400 to-teal-400 font-extrabold text-night-950 hover:brightness-105"
            leftIcon={<Save className="size-4" aria-hidden="true" />}
          >
            {saving ? 'Salvando...' : 'Salvar LivePix'}
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={() => setPreviewOpen(true)}
            leftIcon={<ExternalLink className="size-4" aria-hidden="true" />}
          >
            Testar janela de apoio
          </Button>
        </div>
      </form>

      <aside className="space-y-4 rounded-3xl border border-white/8 bg-night-850/70 p-6">
        <h3 className="font-display text-base font-bold text-zinc-100">
          Como usar o LivePix junto com os pedidos de vídeo
        </h3>
        <ol className="space-y-3 text-xs leading-relaxed text-zinc-400">
          <li className="flex gap-2.5">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>
              <strong className="text-zinc-200">1. Crie sua conta em livepix.gg:</strong> cadastre sua chave Pix para receber na hora sem expor seus dados pessoais.
            </span>
          </li>
          <li className="flex gap-2.5">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>
              <strong className="text-zinc-200">2. Cole seu link aqui:</strong> o botão <strong>LivePix · Apoiar</strong> no topo do site e dentro dos pedidos de vídeo passa a abrir direto sua página de Pix.
            </span>
          </li>
          <li className="flex gap-2.5">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>
              <strong className="text-zinc-200">3. Prioridade nos vídeos:</strong> quem envia um pedido de vídeo (análise, comparação ou teoria) já recebe o convite para apoiar pelo LivePix!
            </span>
          </li>
        </ol>
      </aside>

      <LivePixSupportModal open={previewOpen} onClose={() => setPreviewOpen(false)} />
    </div>
  )
}
