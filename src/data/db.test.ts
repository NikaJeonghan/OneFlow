import { describe, expect, it } from 'vitest'
import { parseSnapshot } from './db'

const NOW = '2026-12-08T09:00:00.000Z'
const LATER = '2026-12-08T09:05:42.000Z'

describe('parseSnapshot', () => {
  it('rejects invalid JSON without returning partial data', () => {
    expect(() => parseSnapshot('{not-json')).toThrow('文件不是有效的 JSON')
  })

  it('rejects unsupported versions', () => {
    expect(() => parseSnapshot(JSON.stringify({ version: 5, tasks: [], projects: [] }))).toThrow('不支持')
  })

  it('accepts a complete OneFlow snapshot', () => {
    const parsed = parseSnapshot(JSON.stringify({
      version: 4,
      exportedAt: NOW,
      tasks: [{
        id: 'task-1', title: '测试任务', notes: '', status: 'todo', priority: 'medium',
        tags: [], createdAt: NOW, updatedAt: NOW,
      }],
      projects: [{
        id: 'project-1', name: '测试项目', description: '', color: '#2F7C65',
        createdAt: NOW, updatedAt: NOW,
      }],
      moments: [{
        id: 'moment-1',
        record: '这一条是记录',
        notes: [{ id: 'note-1', text: '这一条是备注', createdAt: LATER }],
        capturedAt: NOW, createdAt: NOW, updatedAt: NOW,
      }],
    }))
    expect(parsed.version).toBe(4)
    expect(parsed.tasks).toHaveLength(1)
    expect(parsed.projects[0].name).toBe('测试项目')
    expect(parsed.moments[0].record).toBe('这一条是记录')
    expect(parsed.moments[0].notes[0].text).toBe('这一条是备注')
  })

  it('accepts a moment that only holds a time point', () => {
    const parsed = parseSnapshot(JSON.stringify({
      version: 4,
      exportedAt: NOW,
      tasks: [],
      projects: [],
      moments: [{ id: 'm-1', record: '', notes: [], capturedAt: NOW, createdAt: NOW, updatedAt: NOW }],
    }))
    expect(parsed.moments[0].record).toBe('')
    expect(parsed.moments[0].notes).toEqual([])
  })

  it('promotes the first note of a version 3 moment into the record', () => {
    const parsed = parseSnapshot(JSON.stringify({
      version: 3,
      exportedAt: NOW,
      tasks: [],
      projects: [],
      moments: [{
        id: 'moment-1',
        notes: [
          { id: 'n-1', text: '原来的一条备注', createdAt: NOW },
          { id: 'n-2', text: '后来追加的备注', createdAt: LATER },
        ],
        capturedAt: NOW, createdAt: NOW, updatedAt: NOW,
      }],
    }))
    expect(parsed.version).toBe(4)
    expect(parsed.moments[0].record).toBe('原来的一条备注')
    expect(parsed.moments[0].notes).toHaveLength(1)
    expect(parsed.moments[0].notes[0].text).toBe('后来追加的备注')
    expect(parsed.moments[0].notes[0].createdAt).toBe(LATER)
  })

  it('promotes the single note of a version 2 moment into the record', () => {
    const parsed = parseSnapshot(JSON.stringify({
      version: 2,
      exportedAt: NOW,
      tasks: [],
      projects: [],
      moments: [{ id: 'moment-1', note: '旧格式的一句备注', capturedAt: NOW, createdAt: NOW, updatedAt: NOW }],
    }))
    expect(parsed.version).toBe(4)
    expect(parsed.moments[0].record).toBe('旧格式的一句备注')
    expect(parsed.moments[0].notes).toEqual([])
  })

  it('upgrades a version 1 backup that predates moments', () => {
    const parsed = parseSnapshot(JSON.stringify({
      version: 1, exportedAt: NOW, tasks: [], projects: [],
    }))
    expect(parsed.version).toBe(4)
    expect(parsed.moments).toEqual([])
  })

  it('rejects a moment whose note is blank', () => {
    expect(() => parseSnapshot(JSON.stringify({
      version: 4,
      exportedAt: NOW,
      tasks: [],
      projects: [],
      moments: [{
        id: 'm-1', record: '记录', notes: [{ id: 'n-1', text: '  ', createdAt: NOW }],
        capturedAt: NOW, createdAt: NOW, updatedAt: NOW,
      }],
    }))).toThrow('时刻数据格式不正确')
  })

  it('rejects a moment whose record is not a string', () => {
    expect(() => parseSnapshot(JSON.stringify({
      version: 4,
      exportedAt: NOW,
      tasks: [],
      projects: [],
      moments: [{ id: 'm-1', record: 42, notes: [], capturedAt: NOW, createdAt: NOW, updatedAt: NOW }],
    }))).toThrow('时刻数据格式不正确')
  })
})
