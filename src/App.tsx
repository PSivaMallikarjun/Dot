import { useEffect, useRef, useState, type FormEvent } from 'react'
import './App.css'
import {
  createTask,
  emptyWorkspace,
  loadWorkspace,
  type AgentTask,
  type Page,
  type Reminder,
  type SupportNeed,
  type Workflow,
  type Workspace,
  workflowOptions,
} from './workspace'

const navigation: { id: Page; label: string; short: string }[] = [
  { id: 'today', label: 'Today', short: '01' },
  { id: 'work', label: 'Work with Dot', short: '02' },
  { id: 'memory', label: 'My context', short: '03' },
  { id: 'accessibility', label: 'Access settings', short: '04' },
]

const supportOptions: { id: SupportNeed; label: string; description: string }[] = [
  { id: 'vision', label: 'Visual comfort', description: 'Larger type, clear contrast, and uncluttered screens.' },
  { id: 'hearing', label: 'Hearing access', description: 'Visual-first updates; no sound-only alerts.' },
  { id: 'motor', label: 'Motor access', description: 'Large controls and keyboard-friendly navigation.' },
  { id: 'focus', label: 'Focus and memory', description: 'Simple steps, reminders, and predictable layouts.' },
  { id: 'communication', label: 'Communication support', description: 'Space for drafts, scripts, and alternative wording.' },
  { id: 'sensory', label: 'Sensory preferences', description: 'Reduced motion and a calmer interface.' },
]

function greeting(timestamp: number) {
  const hour = new Date(timestamp).getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function formatReminderDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Time not set'
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function getDefaultReminderTime() {
  const date = new Date(Date.now() + 60 * 60 * 1000)
  date.setMinutes(Math.ceil(date.getMinutes() / 5) * 5, 0, 0)
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 16)
}

function TaskCard({
  task,
  onToggleStep,
  onRemove,
}: {
  task: AgentTask
  onToggleStep: (taskId: string, stepIndex: number) => void
  onRemove: (taskId: string) => void
}) {
  const option = workflowOptions.find((item) => item.id === task.workflow)
  const doneCount = task.steps.filter((step) => step.done).length

  return (
    <article className="task-card">
      <div className="task-card-top">
        <div>
          <span className="eyebrow">{option?.label ?? 'Dot task'} · local demo</span>
          <h3>{task.title}</h3>
        </div>
        <button className="icon-button" type="button" onClick={() => onRemove(task.id)} aria-label={`Remove ${task.title}`}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <p className="task-input-preview">{task.input}</p>
      {task.result && <p className="task-result">{task.result}</p>}
      {task.steps.length > 0 && (
        <div className="task-steps">
          <div className="steps-heading">
            <span>Next steps</span>
            <span>{doneCount} of {task.steps.length} done</span>
          </div>
          {task.steps.map((step, index) => (
            <label className={`step-row${step.done ? ' is-done' : ''}`} key={`${task.id}-${index}`}>
              <input
                type="checkbox"
                checked={step.done}
                onChange={() => onToggleStep(task.id, index)}
              />
              <span>{step.label}</span>
            </label>
          ))}
        </div>
      )}
      <p className="task-footnote">Drafted on this device. Review before sharing or acting.</p>
    </article>
  )
}

function App() {
  const [initialWorkspace] = useState(loadWorkspace)
  const [workspace, setWorkspace] = useState<Workspace>(initialWorkspace.value)
  const [storageNotice, setStorageNotice] = useState(initialWorkspace.notice)
  const [page, setPage] = useState<Page>('today')
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow>('summarize')
  const [taskInput, setTaskInput] = useState('')
  const [reminderTitle, setReminderTitle] = useState('')
  const [reminderTime, setReminderTime] = useState(getDefaultReminderTime)
  const [liveMessage, setLiveMessage] = useState('')
  const workspaceRef = useRef(initialWorkspace.value)
  const [clock, setClock] = useState(() => Date.now())
  const headingRef = useRef<HTMLHeadingElement>(null)

  function updateWorkspace(update: (current: Workspace) => Workspace) {
    const next = update(workspaceRef.current)
    workspaceRef.current = next
    setWorkspace(next)
    try {
      window.localStorage.setItem('dot-workspace-v1', JSON.stringify(next))
      setStorageNotice('')
    } catch {
      setStorageNotice('Dot could not save to this browser. Keep a copy of anything important before leaving.')
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    headingRef.current?.focus()
  }, [page])

  const dueReminders = workspace.reminders.filter(
    (reminder) => !reminder.done && new Date(reminder.dueAt).getTime() <= clock,
  )
  const nextReminders = workspace.reminders
    .filter((reminder) => !reminder.done)
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, 3)

  function handleTaskSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedInput = taskInput.trim()
    if (!trimmedInput) {
      setLiveMessage('Add a little detail so Dot knows what to help with.')
      return
    }
    const task = createTask(selectedWorkflow, trimmedInput, workspace.displayName)
    updateWorkspace((current) => ({ ...current, tasks: [task, ...current.tasks].slice(0, 30) }))
    setTaskInput('')
    setPage('work')
    setLiveMessage(`${workflowOptions.find((item) => item.id === selectedWorkflow)?.label ?? 'Task'} draft is ready on this device.`)
  }

  function handleReminderSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = reminderTitle.trim()
    const dueAt = new Date(reminderTime)
    if (!title || Number.isNaN(dueAt.getTime())) {
      setLiveMessage('Enter a reminder and a valid time.')
      return
    }
    const reminder: Reminder = {
      id: crypto.randomUUID(),
      title,
      dueAt: dueAt.toISOString(),
      done: false,
    }
    updateWorkspace((current) => ({ ...current, reminders: [...current.reminders, reminder] }))
    setReminderTitle('')
    setReminderTime(getDefaultReminderTime())
    setLiveMessage(`Reminder saved for ${formatReminderDate(reminder.dueAt)}. It will alert you while this page is open.`)
  }

  function toggleTaskStep(taskId: string, stepIndex: number) {
    updateWorkspace((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              steps: task.steps.map((step, index) =>
                index === stepIndex ? { ...step, done: !step.done } : step,
              ),
            }
          : task,
      ),
    }))
  }

  function completeReminder(reminderId: string) {
    updateWorkspace((current) => ({
      ...current,
      reminders: current.reminders.map((reminder) =>
        reminder.id === reminderId ? { ...reminder, done: true } : reminder,
      ),
    }))
    setLiveMessage('Reminder marked complete.')
  }

  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const text = String(formData.get('note') ?? '').trim()
    if (!text) {
      setLiveMessage('Write a note before saving it.')
      return
    }
    updateWorkspace((current) => ({
      ...current,
      notes: [{ id: crypto.randomUUID(), text, createdAt: new Date().toISOString() }, ...current.notes],
    }))
    event.currentTarget.reset()
    setLiveMessage('Your note is saved in this browser.')
  }

  function toggleSupport(id: SupportNeed) {
    updateWorkspace((current) => {
      const active = current.preferences.supportNeeds.includes(id)
      const preferences = {
        ...current.preferences,
        supportNeeds: active
          ? current.preferences.supportNeeds.filter((need) => need !== id)
          : [...current.preferences.supportNeeds, id],
      }

      if (!active && id === 'vision') {
        preferences.largeText = true
        preferences.highContrast = true
      }
      if (!active && id === 'focus') preferences.simpleLayout = true
      if (!active && id === 'sensory') preferences.reduceMotion = true

      return {
        ...current,
        preferences,
      }
    })
  }

  function updatePreference<K extends keyof Workspace['preferences']>(
    key: K,
    value: Workspace['preferences'][K],
  ) {
    updateWorkspace((current) => ({
      ...current,
      preferences: { ...current.preferences, [key]: value },
    }))
  }

  function handleClearData() {
    if (!window.confirm('Clear all Dot tasks, reminders, notes, and preferences saved in this browser? This cannot be undone.')) return
    updateWorkspace(() => emptyWorkspace())
    setLiveMessage('Your local Dot workspace has been cleared.')
  }

  function selectWorkflow(workflow: Workflow) {
    setSelectedWorkflow(workflow)
    setPage('work')
    setLiveMessage(`${workflowOptions.find((item) => item.id === workflow)?.label ?? 'Workflow'} selected.`)
  }

  const appClasses = [
    'app-shell',
    workspace.preferences.largeText ? 'large-text' : '',
    workspace.preferences.highContrast ? 'high-contrast' : '',
    workspace.preferences.reduceMotion ? 'reduce-motion' : '',
    workspace.preferences.simpleLayout ? 'simple-layout' : '',
    workspace.preferences.supportNeeds.includes('motor') ? 'motor-friendly' : '',
    workspace.preferences.supportNeeds.includes('focus') ? 'focus-friendly' : '',
  ].filter(Boolean).join(' ')

  return (
    <div className={appClasses}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="sidebar" aria-label="Main navigation">
        <a className="brand" href="#today" onClick={(event) => { event.preventDefault(); setPage('today') }}>
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>dot<span className="brand-period">.</span></span>
        </a>
        <p className="sidebar-caption">YOUR PERSONAL SPACE</p>
        <nav className="primary-nav">
          {navigation.map((item) => (
            <button
              className={`nav-item${page === item.id ? ' active' : ''}`}
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              aria-current={page === item.id ? 'page' : undefined}
            >
              <span className="nav-number" aria-hidden="true">{item.short}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-badge"><span aria-hidden="true" /> On this device</div>
          <p>Private by default.<br />Your notes stay in this browser.</p>
        </div>
      </aside>

      <div className="app-content">
        <header className="topbar">
          <p className="breadcrumb">Dot <span aria-hidden="true">/</span> {navigation.find((item) => item.id === page)?.label}</p>
          <div className="topbar-right">
            <span className="demo-label"><span aria-hidden="true" /> Local demo</span>
            <button className="profile-button" type="button" onClick={() => setPage('accessibility')} aria-label="Open access settings">
              {workspace.displayName.trim().charAt(0).toUpperCase() || 'D'}
            </button>
          </div>
        </header>

        <main id="main-content" className="main-content">
          <div className="visually-hidden" role="status" aria-live="polite">{liveMessage}</div>
          {storageNotice && <div className="notice notice-warning" role="status">{storageNotice}</div>}
          {dueReminders.length > 0 && (
            <div className="notice notice-reminder" role="status" aria-live="polite">
              <strong>Reminder{dueReminders.length > 1 ? 's' : ''} due:</strong>{' '}
              {dueReminders.map((reminder) => reminder.title).join(', ')}
              <span> This alert appears only while Dot is open.</span>
            </div>
          )}

          {page === 'today' && (
            <section aria-labelledby="page-title">
              <div className="page-heading">
                <div>
                  <p className="eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(clock))}</p>
                  <h1 id="page-title" tabIndex={-1} ref={headingRef}>{greeting(clock)}, {workspace.displayName || 'there'}.</h1>
                  <p className="page-subtitle">A little help, whenever you need it.</p>
                </div>
                <div className="ready-chip"><span aria-hidden="true" /> Ready in this browser</div>
              </div>

              <div className="agent-banner">
                <div className="agent-orbit" aria-hidden="true"><span /><span /><span /></div>
                <div className="agent-banner-copy">
                  <p className="eyebrow">YOUR DOT SPACE</p>
                  <h2>Make room for what matters.</h2>
                  <p>Dot can help you shape a plan, make a message clearer, or get through a long read — at your pace.</p>
                </div>
                <div className="agent-banner-state">
                  <span className="state-dot" aria-hidden="true" />
                  <span>Cloud agent not connected</span>
                </div>
              </div>

              <div className="section-title-row">
                <div>
                  <p className="eyebrow">START ANYWHERE</p>
                  <h2>What would make today easier?</h2>
                </div>
                <span className="local-hint">Your draft stays on this device</span>
              </div>

              <form className="composer-card" onSubmit={handleTaskSubmit}>
                <label className="composer-label" htmlFor="task-input">Tell Dot what you need, in your own words</label>
                <textarea
                  id="task-input"
                  value={taskInput}
                  onChange={(event) => setTaskInput(event.target.value)}
                  placeholder="For example: help me prepare for an appointment next week..."
                  rows={3}
                />
                <div className="composer-footer">
                  <div className="workflow-select" role="group" aria-label="Choose a kind of help">
                    {workflowOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        className={`workflow-chip${selectedWorkflow === option.id ? ' selected' : ''}`}
                        aria-pressed={selectedWorkflow === option.id}
                        onClick={() => setSelectedWorkflow(option.id)}
                      >
                        {option.shortLabel}
                      </button>
                    ))}
                  </div>
                  <button className="button button-primary" type="submit">
                    Make a draft <span aria-hidden="true">↗</span>
                  </button>
                </div>
                <p className="composer-footnote">This preview uses simple local demo logic — it does not send text to an AI service.</p>
              </form>

              <div className="section-title-row quick-title">
                <div>
                  <p className="eyebrow">A FEW WAYS DOT CAN HELP</p>
                  <h2>Choose a starting point</h2>
                </div>
                <button className="text-button" type="button" onClick={() => setPage('work')}>All tools <span aria-hidden="true">→</span></button>
              </div>
              <div className="workflow-grid">
                {workflowOptions.map((option, index) => (
                  <button className="workflow-card" type="button" key={option.id} onClick={() => selectWorkflow(option.id)}>
                    <span className={`workflow-card-mark mark-${index + 1}`} aria-hidden="true">{option.mark}</span>
                    <span className="workflow-card-title">{option.label}</span>
                    <span className="workflow-card-description">{option.description}</span>
                    <span className="workflow-card-arrow" aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>

              <div className="lower-grid">
                <section className="panel" aria-labelledby="reminders-title">
                  <div className="panel-heading">
                    <div><p className="eyebrow">GENTLE NUDGES</p><h2 id="reminders-title">Reminders</h2></div>
                    <span className="count-badge">{workspace.reminders.filter((item) => !item.done).length}</span>
                  </div>
                  <form className="reminder-form" onSubmit={handleReminderSubmit}>
                    <label className="visually-hidden" htmlFor="reminder-title">Reminder details</label>
                    <input id="reminder-title" value={reminderTitle} onChange={(event) => setReminderTitle(event.target.value)} placeholder="Add a reminder..." maxLength={100} />
                    <label className="visually-hidden" htmlFor="reminder-time">Reminder date and time</label>
                    <input id="reminder-time" type="datetime-local" value={reminderTime} onChange={(event) => setReminderTime(event.target.value)} />
                    <button className="button button-secondary" type="submit">Add reminder</button>
                  </form>
                  {nextReminders.length === 0 ? (
                    <p className="empty-copy">Nothing scheduled. Add a gentle nudge for later.</p>
                  ) : (
                    <ul className="reminder-list">
                      {nextReminders.map((reminder) => (
                        <li key={reminder.id}>
                          <span className="reminder-indicator" aria-hidden="true" />
                          <div><strong>{reminder.title}</strong><span>{formatReminderDate(reminder.dueAt)}</span></div>
                          <button type="button" className="icon-button" onClick={() => completeReminder(reminder.id)} aria-label={`Complete reminder: ${reminder.title}`}>✓</button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="panel-footnote">Reminders alert only while this page is open.</p>
                </section>

                <section className="panel recent-panel" aria-labelledby="recent-title">
                  <div className="panel-heading">
                    <div><p className="eyebrow">PICK UP WHERE YOU LEFT OFF</p><h2 id="recent-title">Recent help</h2></div>
                    <button className="text-button" type="button" onClick={() => setPage('work')}>See all <span aria-hidden="true">→</span></button>
                  </div>
                  {workspace.tasks.length === 0 ? (
                    <p className="empty-copy">Your drafts and plans will show up here.</p>
                  ) : (
                    <ul className="recent-list">
                      {workspace.tasks.slice(0, 3).map((task) => (
                        <li key={task.id}>
                          <button type="button" onClick={() => setPage('work')}>
                            <span className="recent-mark" aria-hidden="true">↗</span>
                            <span><strong>{task.title}</strong><small>{new Date(task.createdAt).toLocaleDateString()}</small></span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </section>
          )}

          {page === 'work' && (
            <section aria-labelledby="page-title">
              <div className="page-heading">
                <div>
                  <p className="eyebrow">YOUR PERSONAL HELPER</p>
                  <h1 id="page-title" tabIndex={-1} ref={headingRef}>Work with Dot.</h1>
                  <p className="page-subtitle">Choose a tool, share only what you want, and review every draft.</p>
                </div>
                <span className="local-hint">Demo mode · no external services</span>
              </div>
              <div className="workflow-grid work-tools">
                {workflowOptions.map((option, index) => (
                  <button
                    className={`workflow-card${selectedWorkflow === option.id ? ' active-tool' : ''}`}
                    type="button"
                    key={option.id}
                    onClick={() => setSelectedWorkflow(option.id)}
                    aria-pressed={selectedWorkflow === option.id}
                  >
                    <span className={`workflow-card-mark mark-${index + 1}`} aria-hidden="true">{option.mark}</span>
                    <span className="workflow-card-title">{option.label}</span>
                    <span className="workflow-card-description">{option.description}</span>
                  </button>
                ))}
              </div>
              <div className="selected-tool-note">
                <span className="note-star" aria-hidden="true">✳</span>
                <p><strong>{workflowOptions.find((item) => item.id === selectedWorkflow)?.label}:</strong> {workflowOptions.find((item) => item.id === selectedWorkflow)?.detail}</p>
              </div>
              <form className="composer-card work-composer" onSubmit={handleTaskSubmit}>
                <label className="composer-label" htmlFor="work-input">What would you like help with?</label>
                <textarea
                  id="work-input"
                  value={taskInput}
                  onChange={(event) => setTaskInput(event.target.value)}
                  placeholder={workflowOptions.find((item) => item.id === selectedWorkflow)?.placeholder}
                  rows={4}
                />
                <div className="composer-footer">
                  <span className="local-hint">Your input stays in this browser</span>
                  <button className="button button-primary" type="submit">Create a draft <span aria-hidden="true">↗</span></button>
                </div>
              </form>
              <div className="section-title-row tasks-heading">
                <div><p className="eyebrow">SAVED IN THIS BROWSER</p><h2>Your drafts and plans</h2></div>
                <span className="count-badge">{workspace.tasks.length}</span>
              </div>
              {workspace.tasks.length === 0 ? (
                <div className="empty-panel"><span className="empty-mark" aria-hidden="true">✳</span><h3>Your workspace is ready</h3><p>Try a tool above. Dot’s demo drafts are created on this device and can be removed any time.</p></div>
              ) : (
                <div className="task-list">
                  {workspace.tasks.map((task) => (
                    <TaskCard key={task.id} task={task} onToggleStep={toggleTaskStep} onRemove={(id) => updateWorkspace((current) => ({ ...current, tasks: current.tasks.filter((item) => item.id !== id) }))} />
                  ))}
                </div>
              )}
            </section>
          )}

          {page === 'memory' && (
            <section aria-labelledby="page-title">
              <div className="page-heading">
                <div>
                  <p className="eyebrow">YOUR CONTEXT, YOUR CHOICE</p>
                  <h1 id="page-title" tabIndex={-1} ref={headingRef}>A space to remember.</h1>
                  <p className="page-subtitle">Keep small notes that help Dot understand what matters to you.</p>
                </div>
                <span className="local-hint">Saved only in this browser</span>
              </div>
              <div className="memory-intro">
                <span className="memory-symbol" aria-hidden="true">✳</span>
                <div><h2>Your notes belong to you.</h2><p>Add preferences or helpful context. Avoid passwords, financial details, or anything you don’t want saved on this device.</p></div>
              </div>
              <form className="memory-form" onSubmit={saveNote}>
                <label htmlFor="memory-note">What would be helpful for Dot to remember?</label>
                <textarea id="memory-note" name="note" rows={3} maxLength={500} placeholder="For example: I prefer short instructions, one step at a time." />
                <div className="memory-form-footer"><span>Up to 500 characters</span><button className="button button-primary" type="submit">Save note</button></div>
              </form>
              <div className="section-title-row tasks-heading">
                <div><p className="eyebrow">YOUR SAVED NOTES</p><h2>My context</h2></div>
                <span className="count-badge">{workspace.notes.length}</span>
              </div>
              {workspace.notes.length === 0 ? (
                <div className="empty-panel"><span className="empty-mark" aria-hidden="true">○</span><h3>No notes yet</h3><p>Start with a preference that makes instructions or communication easier for you.</p></div>
              ) : (
                <div className="memory-list">
                  {workspace.notes.map((note) => (
                    <article className="memory-note" key={note.id}>
                      <p>{note.text}</p>
                      <div><span>Saved {new Date(note.createdAt).toLocaleDateString()}</span><button className="text-button danger-button" type="button" onClick={() => updateWorkspace((current) => ({ ...current, notes: current.notes.filter((item) => item.id !== note.id) }))}>Delete note</button></div>
                    </article>
                  ))}
                </div>
              )}
              <div className="privacy-callout"><strong>Good to know</strong><span>In this prototype, notes are stored in your browser and are not sent to an AI. A future connected agent should ask before using or sharing them.</span></div>
            </section>
          )}

          {page === 'accessibility' && (
            <section aria-labelledby="page-title">
              <div className="page-heading">
                <div>
                  <p className="eyebrow">MAKE DOT FIT YOU</p>
                  <h1 id="page-title" tabIndex={-1} ref={headingRef}>Set your pace.</h1>
                  <p className="page-subtitle">These are preferences, not labels. Choose what feels useful and change it whenever you like.</p>
                </div>
              </div>
              <div className="settings-card">
                <div className="settings-section-head"><div><p className="eyebrow">HOW DOT CAN SHOW UP</p><h2>Support preferences</h2><p className="settings-hint">Some choices also turn on related display settings below. You can adjust those separately.</p></div><span>Optional</span></div>
                <div className="support-grid">
                  {supportOptions.map((option) => (
                    <button
                      className={`support-option${workspace.preferences.supportNeeds.includes(option.id) ? ' selected' : ''}`}
                      key={option.id}
                      type="button"
                      aria-pressed={workspace.preferences.supportNeeds.includes(option.id)}
                      onClick={() => toggleSupport(option.id)}
                    >
                      <span className="support-check" aria-hidden="true">{workspace.preferences.supportNeeds.includes(option.id) ? '✓' : '+'}</span>
                      <span><strong>{option.label}</strong><small>{option.description}</small></span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="settings-card appearance-card">
                <div className="settings-section-head"><div><p className="eyebrow">DISPLAY AND COMFORT</p><h2>Make this space comfortable</h2></div></div>
                <div className="preference-list">
                  <label className="preference-row"><span><strong>Larger text</strong><small>Increase text size across Dot.</small></span><input type="checkbox" checked={workspace.preferences.largeText} onChange={(event) => updatePreference('largeText', event.target.checked)} /></label>
                  <label className="preference-row"><span><strong>High contrast</strong><small>Use stronger borders and darker text.</small></span><input type="checkbox" checked={workspace.preferences.highContrast} onChange={(event) => updatePreference('highContrast', event.target.checked)} /></label>
                  <label className="preference-row"><span><strong>Reduce motion</strong><small>Turn off decorative movement and transitions.</small></span><input type="checkbox" checked={workspace.preferences.reduceMotion} onChange={(event) => updatePreference('reduceMotion', event.target.checked)} /></label>
                  <label className="preference-row"><span><strong>Simple layout</strong><small>Hide extra descriptions and reduce visual density.</small></span><input type="checkbox" checked={workspace.preferences.simpleLayout} onChange={(event) => updatePreference('simpleLayout', event.target.checked)} /></label>
                </div>
              </div>
              <div className="settings-card profile-card">
                <div className="settings-section-head"><div><p className="eyebrow">A NAME THAT FEELS RIGHT</p><h2>What should Dot call you?</h2></div></div>
                <label className="field-label" htmlFor="display-name">Name or nickname <span>Optional</span></label>
                <input id="display-name" className="text-input" value={workspace.displayName} maxLength={40} onChange={(event) => updateWorkspace((current) => ({ ...current, displayName: event.target.value }))} placeholder="Your name" />
              </div>
              <div className="danger-zone">
                <div><strong>Clear your local workspace</strong><span>Delete all tasks, reminders, notes, and preferences stored by Dot in this browser.</span></div>
                <button className="button button-danger" type="button" onClick={handleClearData}>Clear my data</button>
              </div>
            </section>
          )}
          <footer className="app-footer">
            <span><span className="brand-mark tiny-mark" aria-hidden="true"><i /><i /><i /></span> Dot is a local prototype</span>
            <span>Designed to adapt. Never to define you.</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

export default App
