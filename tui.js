// OpenCode v2 TUI entrypoint (tui.js). The v1 TUI keeps using index.js via tui.json.
//
// v2 has no slot for the conversation timeline, so the fold-inline UX of v1 cannot
// be reproduced. This entry keeps the reading value: a /runs command (also in the
// command palette) that summarises each run of the current session — calls, turns,
// duration, tokens, cost, model — and opens details per run on demand.
//
// Data model (v2): ctx.data.session.message.list(sessionID) returns SessionMessageInfo[].
// A run = one user message plus the assistant messages that follow it, up to the next
// user message. Tool calls live in assistant `content` items of type "tool".

const COMMAND_ID = 'diginno.run-groups.overview'

const fmtK = (n) => {
  if (!Number.isFinite(n) || n <= 0) return '0'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k'
  return String(n)
}

const fmtDuration = (ms) => {
  if (!Number.isFinite(ms) || ms < 0) return '—'
  const total = Math.round(ms / 1000)
  if (total < 60) return total + 's'
  const m = Math.floor(total / 60)
  const s = total % 60
  if (m < 60) return `${m}m${s.toString().padStart(2, '0')}s`
  return `${Math.floor(m / 60)}h${(m % 60).toString().padStart(2, '0')}m`
}

const fmtCost = (usd) => (Number.isFinite(usd) && usd > 0 ? '$' + usd.toFixed(usd < 0.1 ? 4 : 2) : '')

const oneLine = (text, max = 70) => {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim()
  return flat.length > max ? flat.slice(0, max - 1) + '…' : flat
}

const toolHint = (name, input) => {
  const keys = ['command', 'filePath', 'pattern', 'url', 'query', 'description', 'name', 'path']
  for (const key of keys) {
    const value = input?.[key]
    if (typeof value === 'string' && value) return oneLine(value, 48)
  }
  return ''
}

function computeRuns(messages) {
  const runs = []
  let current = null
  // A user message that never got an assistant reply is not a run worth showing.
  const push = (run) => {
    if (run && run.turns > 0) {
      run.index = runs.length + 1
      runs.push(run)
    }
  }
  for (const message of messages ?? []) {
    if (message?.type === 'user' && typeof message.text === 'string') {
      push(current)
      current = {
        prompt: message.text,
        startedAt: message.time?.created ?? Date.now(),
        turns: 0,
        calls: 0,
        tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
        cost: 0,
        models: new Set(),
        tools: [],
        endedAt: undefined,
      }
      continue
    }
    if (message?.type !== 'assistant' || !current) continue
    current.turns += 1
    current.endedAt = message.time?.completed ?? message.time?.streamed ?? current.endedAt
    if (message.model) current.models.add(`${message.model.providerID}/${message.model.id}`)
    const tokens = message.tokens
    if (tokens) {
      current.tokens.input += tokens.input ?? 0
      current.tokens.output += tokens.output ?? 0
      current.tokens.reasoning += tokens.reasoning ?? 0
      current.tokens.cache.read += tokens.cache?.read ?? 0
      current.tokens.cache.write += tokens.cache?.write ?? 0
    }
    if (typeof message.cost === 'number') current.cost += message.cost
    for (const part of message.content ?? []) {
      if (part?.type !== 'tool') continue
      current.calls += 1
      current.tools.push({
        name: part.name ?? 'tool',
        status: part.state?.status ?? 'unknown',
        hint: toolHint(part.name, part.state?.input),
      })
    }
  }
  push(current)
  return runs
}

const describeRun = (run) => {
  const took = run.endedAt ? fmtDuration(run.endedAt - run.startedAt) : 'đang chạy'
  const tokens = `↑${fmtK(run.tokens.input)} ↓${fmtK(run.tokens.output)} R${fmtK(run.tokens.cache.read)} W${fmtK(run.tokens.cache.write)}`
  const cost = fmtCost(run.cost)
  return [took, tokens, cost, ...(run.models.size ? [...run.models].slice(0, 2) : [])].filter(Boolean).join(' · ')
}

const runDetails = (run) => {
  const lines = [
    `Run ${run.index} · ${run.calls} calls · ${run.turns} turns · ${describeRun(run)}`,
    '',
    'Câu hỏi: ' + oneLine(run.prompt, 200),
    '',
    'Tool calls:',
  ]
  if (!run.tools.length) lines.push('  (không có tool call)')
  run.tools.forEach((tool, i) => {
    lines.push(`  ${i + 1}. ${tool.name} [${tool.status}]${tool.hint ? ' — ' + tool.hint : ''}`)
  })
  return lines.join('\n')
}

export { computeRuns, describeRun }

export default {
  id: 'diginno.opencode-run-groups',
  async setup(ctx) {
    const showOverview = async () => {
      const route = ctx.ui.router.current()
      if (route?.type !== 'session') {
        ctx.ui.toast.show({ variant: 'info', message: 'Run groups: mở lệnh này bên trong một session' })
        return
      }
      const sessionID = route.sessionID
      await ctx.data.session.message.sync(sessionID)
      const runs = computeRuns(ctx.data.session.message.list(sessionID))
      if (!runs.length) {
        ctx.ui.toast.show({ variant: 'info', message: 'Run groups: session này chưa có run nào' })
        return
      }
      let cursor = runs
      while (cursor.length) {
        const chosen = await ctx.ui.dialog.select({
          title: `Run groups — ${cursor.length} runs`,
          placeholder: 'Chọn run để xem chi tiết (Esc để thoát)',
          options: cursor.map((run) => ({
            title: `Run ${run.index} · ${run.calls} calls · ${run.turns} turns`,
            description: describeRun(run),
            footer: oneLine(run.prompt, 60),
            value: run,
          })),
        })
        if (!chosen) return
        await ctx.ui.dialog.alert({ title: `Run ${chosen.index} / ${cursor.length}`, message: runDetails(chosen) })
      }
    }

    // Docs say to register in setup with mode "global". Some builds (2.0.11) throw
    // "Keymap.Provider is missing" there; fall back to registering from a slot render.
    const layer = () => ({
      mode: 'global',
      priority: 10,
      commands: [
        {
          id: COMMAND_ID,
          title: 'Run groups: tổng quan session',
          description: 'Liệt kê các run (câu hỏi → tool calls → trả lời) với calls, turns, tokens, chi phí',
          group: 'Run groups',
          palette: true,
          slash: { name: 'runs' },
          enabled: () => true,
          run: () => showOverview(),
        },
      ],
    })
    let registered = false
    const register = () => {
      if (registered) return
      ctx.keymap.layer(layer)
      registered = true
    }
    let slotDisposers = []
    try {
      register()
    } catch (err) {
      registered = false
      slotDisposers = [
        ctx.ui.slot({ append: 'home.footer', render: () => (register(), null) }),
        ctx.ui.slot({ append: 'session.composer.top', render: () => (register(), null) }),
      ]
    }
    return () => slotDisposers.forEach((dispose) => dispose())
  },
}
