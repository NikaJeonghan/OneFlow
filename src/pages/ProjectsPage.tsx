import { ArrowUpRight, CalendarClock, FolderPlus, Layers3, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Project } from '../data/types'
import { useOneFlowStore } from '../store/useOneFlowStore'

const projectColors = ['#2F7C65', '#D47D58', '#6385B8', '#A276B5', '#BF9550']

export function ProjectsPage() {
  const navigate = useNavigate()
  const tasks = useOneFlowStore((state) => state.tasks)
  const projects = useOneFlowStore((state) => state.projects)
  const createProject = useOneFlowStore((state) => state.createProject)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(projectColors[0])

  function projectStats(project: Project) {
    const projectTasks = tasks.filter((task) => task.projectId === project.id)
    const done = projectTasks.filter((task) => task.status === 'done').length
    return {
      total: projectTasks.length,
      active: projectTasks.length - done,
      progress: projectTasks.length ? Math.round((done / projectTasks.length) * 100) : 0,
      dueSoon: projectTasks.filter((task) => task.status !== 'done' && task.dueDate).length,
    }
  }

  async function submitProject(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    const project = await createProject(name, color, description)
    setName('')
    setDescription('')
    setCreating(false)
    navigate(`/projects/${project.id}`)
  }

  return (
    <div className="page projects-page">
      <section className="page-intro split-intro">
        <div>
          <span className="eyebrow">PROJECTS · 项目</span>
          <h1>把目标拆成一条看得见的路径。</h1>
          <p>项目负责方向，任务负责下一步。这里展示每个目标真正的推进状态。</p>
        </div>
        <button className="button button-primary" onClick={() => setCreating(true)}><Plus size={17} /> 新建项目</button>
      </section>

      <div className="project-summary-strip">
        <div><Layers3 size={18} /><span><strong>{projects.length}</strong> 个项目</span></div>
        <div><CalendarClock size={18} /><span><strong>{tasks.filter((task) => task.status !== 'done').length}</strong> 项行动中</span></div>
        <p>本周保持节奏，比一次完成很多更重要。</p>
      </div>

      <section className="project-grid">
        {projects.map((project) => {
          const stats = projectStats(project)
          return (
            <button className="project-card" key={project.id} onClick={() => navigate(`/projects/${project.id}`)} style={{ '--project-color': project.color } as React.CSSProperties}>
              <span className="project-card-line" />
              <header>
                <span className="project-icon"><Layers3 size={20} /></span>
                <ArrowUpRight size={18} />
              </header>
              <h2>{project.name}</h2>
              <p>{project.description || '还没有添加项目说明。'}</p>
              <div className="project-progress-row"><span>{stats.active} 项进行中</span><strong>{stats.progress}%</strong></div>
              <div className="progress-track"><i style={{ width: `${stats.progress}%` }} /></div>
              <footer><span>{stats.total} 项任务</span><span>{stats.dueSoon} 项有截止日期</span></footer>
            </button>
          )
        })}

        <button className="project-card project-create-card" onClick={() => setCreating(true)}>
          <span className="create-icon"><FolderPlus size={24} /></span>
          <h2>开启一个新项目</h2>
          <p>让一组行动围绕同一个结果展开。</p>
        </button>
      </section>

      {creating && (
        <div className="modal-layer" onMouseDown={() => setCreating(false)}>
          <form className="project-modal" onSubmit={submitProject} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><span className="eyebrow">新建项目</span><h2>先给目标一个名字。</h2></div><button type="button" className="icon-button" onClick={() => setCreating(false)} aria-label="关闭"><X size={18} /></button></header>
            <label>项目名称<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：产品发布" /></label>
            <label>项目说明<textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="这个项目完成时，会带来什么结果？" /></label>
            <fieldset><legend>项目颜色</legend><div className="color-options">{projectColors.map((item) => <button type="button" key={item} className={color === item ? 'is-selected' : ''} style={{ backgroundColor: item }} onClick={() => setColor(item)} aria-label={`选择颜色 ${item}`} />)}</div></fieldset>
            <button className="button button-primary" type="submit" disabled={!name.trim()}>创建项目</button>
          </form>
        </div>
      )}
    </div>
  )
}