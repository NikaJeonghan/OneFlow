import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from './AppShell'

vi.mock('../data/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data/db')>()
  return {
    ...actual,
    initialiseDatabase: async () => {
      throw new Error('数据库被浏览器拒绝访问')
    },
  }
})

const { useOneFlowStore } = await import('../store/useOneFlowStore')

beforeEach(() => {
  useOneFlowStore.setState({ ready: false, error: undefined })
})

function renderShell() {
  return render(
    <MemoryRouter initialEntries={['/today']}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/today" element={<div>今天页</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('启动失败', () => {
  it('不能永远卡在启动页，要给出错误信息和重试入口', async () => {
    renderShell()
    await screen.findByText(/数据库被浏览器拒绝访问/)
    expect(screen.getByRole('button', { name: /重试/ })).toBeInTheDocument()
    expect(screen.queryByText('正在整理你的行动空间…')).not.toBeInTheDocument()
  })
})
