import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/Feedback'

export default function NotFoundPage() {
  return (
    <EmptyState
      className="my-12"
      title="Página não encontrada"
      description="O endereço que você abriu não existe no diário."
      action={
        <Link to="/">
          <Button variant="secondary">Voltar ao início</Button>
        </Link>
      }
    />
  )
}
