import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <div className="page narrow center">
      <h1>404</h1>
      <p className="lede">Такой страницы нет. Возможно, урок ещё пишется.</p>
      <Link to="/" className="btn btn-primary">На главную</Link>
    </div>
  )
}
