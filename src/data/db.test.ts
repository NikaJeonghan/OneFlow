import { describe, expect, it } from 'vitest'
import { parseSnapshot } from './db'

describe('parseSnapshot', () => {
  it('rejects invalid JSON without returning partial data', () => {
    expect(() => parseSnapshot('{not-json')).toThrow('文件不是有效的 JSON')
  })

  it('rejects unsupported versions', () => {
    expect(() => parseSnapshot(JSON.stringify({ version: 2, tasks: [], projects: [] }))).toThrow('不支持')
  })

  it('accepts a complete OneFlow snapshot', () => {
    const now = '2026-12-08T09:00:00.000Z'
    const parsed = parseSnapshot(JSON.stringify({
      version: 1,
      exportedAt: now,
      tasks: [{
        id: 'task-1', title: '测试任务', notes: '', status: 'todo', priority: 'medium',
        tags: [], createdAt: now, updatedAt: now,
      }],
      projects: [{
        id: 'project-1', name: '测试项目', description: '', color: '#2F7C65',
        createdAt: now, updatedAt: now,
      }],
    }))
    expect(parsed.tasks).toHaveLength(1)
    expect(parsed.projects[0].name).toBe('测试项目')
  })
})