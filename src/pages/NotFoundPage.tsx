import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="page not-found-page">
      <span className="eyebrow">404 · 走远了</span>
      <h1>这条路径没有对应的页面。</h1>
      <p>回到今天，从一个具体的小行动重新开始。</p>
      <button className="button button-primary" onClick={() => navigate('/today')}><ArrowLeft size={16} /> 回到今天</button>
    </div>
  )
}