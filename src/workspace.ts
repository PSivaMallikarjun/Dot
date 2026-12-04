export type Page = 'today' | 'work' | 'memory' | 'accessibility'
export type Workflow = 'summarize' | 'communication' | 'planning' | 'web'
export type SupportNeed = 'vision' | 'hearing' | 'motor' | 'focus' | 'communication' | 'sensory'

export interface TaskStep {
  label: string
  done: boolean
}

export interface AgentTask {
  id: string
  workflow: Workflow
  title: string
  input: string
  result: string
  steps: TaskStep[]
  createdAt: string
}

export interface Reminder {
  id: string
  title: string
  dueAt: string
  done: boolean
}

export interface MemoryNote {
  id: string
  text: string
  createdAt: string
}

export interface Workspace {
  displayName: string
  tasks: AgentTask[]
  reminders: Reminder[]
  notes: MemoryNote[]
  preferences: {
    supportNeeds: SupportNeed[]
    largeText: boolean
    highContrast: boolean
    reduceMotion: boolean
    simpleLayout: boolean
  }
}

export const workflowOptions: {
  id: Workflow
  label: string
  shortLabel: string
  mark: string
  description: string
  detail: string
  placeholder: string
}[] = [
  {
    id: 'summarize',
    label: 'Read & summarize',
    shortLabel: 'Summarize',
    mark: 'Aa',
    description: 'Turn a long passage into a shorter first draft.',
    detail: 'Paste text to get an extractive preview. This prototype does not read uploaded files.',
    placeholder: 'Paste text you want to make easier to scan...',
  },
  {
    id: 'communication',
    label: 'Find the words',
    shortLabel: 'Communicate',
    mark: '↗',
    description: 'Shape your thoughts into a clear message.',
    detail: 'Describe the message you want to send. Dot creates a simple editable template.',
    placeholder: 'What do you want the other person to understand?',
  },
  {
    id: 'planning',
    label: 'Plan a task',
    shortLabel: 'Plan',
    mark: '01',
    description: 'Break a task into smaller, checkable steps.',
    detail: 'Name one thing you want to do. Dot offers a small, editable starting checklist.',
    placeholder: 'What would you like to make progress on?',
  },
  {
    id: 'web',
    label: 'Accessible web task',
    shortLabel: 'Web checklist',
    mark: '⌘',
    description: 'Prepare a careful checklist for an online task.',
    detail: 'Dot can prepare a checklist, but it does not open websites or submit forms.',
    placeholder: 'What online task would you like a checklist for?',
  },
]

export function emptyWorkspace(): Workspace {
  return {
    displayName: 'there',
    tasks: [],
    reminders: [],
    notes: [],
    preferences: {
      supportNeeds: [],
      largeText: false,
      highContrast: false,
      reduceMotion: false,
      simpleLayout: false,
    },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isTask(value: unknown): value is AgentTask {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && typeof value.workflow === 'string'
    && typeof value.title === 'string'
    && typeof value.input === 'string'
    && typeof value.result === 'string'
    && Array.isArray(value.steps)
    && typeof value.createdAt === 'string'
}

function isReminder(value: unknown): value is Reminder {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.title === 'string'
    && typeof value.dueAt === 'string'
    && typeof value.done === 'boolean'
}

function isMemoryNote(value: unknown): value is MemoryNote {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.text === 'string'
    && typeof value.createdAt === 'string'
}

export function loadWorkspace(): { value: Workspace; notice: string } {
  const fallback = emptyWorkspace()
  try {
    const saved = window.localStorage.getItem('dot-workspace-v1')
    if (!saved) return { value: fallback, notice: '' }

    const parsed: unknown = JSON.parse(saved)
    if (!isRecord(parsed)) throw new Error('Saved workspace is not an object.')

    const preferences = isRecord(parsed.preferences) ? parsed.preferences : {}
    return {
      value: {
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName.slice(0, 40) : fallback.displayName,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks.filter(isTask).slice(0, 30) : [],
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders.filter(isReminder) : [],
        notes: Array.isArray(parsed.notes) ? parsed.notes.filter(isMemoryNote) : [],
        preferences: {
          supportNeeds: Array.isArray(preferences.supportNeeds)
            ? preferences.supportNeeds.filter((need): need is SupportNeed =>
                ['vision', 'hearing', 'motor', 'focus', 'communication', 'sensory'].includes(String(need)),
              )
            : [],
          largeText: preferences.largeText === true,
          highContrast: preferences.highContrast === true,
          reduceMotion: preferences.reduceMotion === true,
          simpleLayout: preferences.simpleLayout === true,
        },
      },
      notice: '',
    }
  } catch {
    return {
      value: fallback,
      notice: 'Dot could not read saved data in this browser. Your previous data was left untouched.',
    }
  }
}

function createId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function extractSentences(input: string) {
  return input.trim().replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).filter(Boolean)
}

export function createTask(workflow: Workflow, input: string, displayName: string): AgentTask {
  const option = workflowOptions.find((item) => item.id === workflow) ?? workflowOptions[0]
  let title = option.label
  let result = ''
  let steps: TaskStep[] = []

  if (workflow === 'summarize') {
    title = 'Summary draft'
    const sentences = extractSentences(input)
    result = sentences.slice(0, 3).join(' ')
    if (result.length < input.length) result += ' …'
    if (sentences.length === 1 && input.length <= 180) result = input
  } else if (workflow === 'communication') {
    title = 'Message draft'
    result = `Hi,\n\n${input.trim()}\n\nThanks,\n${displayName.trim() || 'Your name'}`
  } else if (workflow === 'planning') {
    title = 'A small-step plan'
    steps = [
      { label: `Decide what “done” looks like for: ${input.trim()}`, done: false },
      { label: 'Choose one small action you can start with.', done: false },
      { label: 'Take a pause, then review what is left.', done: false },
    ]
    result = 'Here is a gentle starting structure. Change any step so it fits you.'
  } else {
    title = 'Online task checklist'
    steps = [
      { label: `Write down the result you want from: ${input.trim()}`, done: false },
      { label: 'Open the website yourself and check that it is the one you trust.', done: false },
      { label: 'Review every field before saving or submitting anything.', done: false },
      { label: 'Stop if a page asks for information you did not expect.', done: false },
    ]
    result = 'Dot cannot browse or interact with websites in this local prototype. Use this checklist as a planning aid.'
  }

  return {
    id: createId(),
    workflow,
    title,
    input: input.trim(),
    result,
    steps,
    createdAt: new Date().toISOString(),
  }
}
