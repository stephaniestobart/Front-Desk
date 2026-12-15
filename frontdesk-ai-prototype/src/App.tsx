import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  Mail,
  Phone,
  Send,
  Sliders,
  ShieldAlert,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  UserCheck,
  Plus,
  Calendar,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  AgentDecision,
  AuditEntry,
  Channel,
  Message,
  TestScenario,
  ToneOption,
} from './types';
import {
  DEFAULT_SYSTEM_INSTRUCTION,
  QUALITATIVE_EVAL_LOG,
  TEST_SCENARIOS,
} from './data/presets';
import { applyToneRewrite, runFallbackAgent } from './utils/fallbackAgent';
import { EvalDrawer } from './components/EvalDrawer';

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function App() {
  const [channel, setChannel] = useState<Channel>('sms');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome-1',
      sender: 'agent',
      text: 'FrontDesk AI is monitoring Cedar & Loom Salon across SMS, Email, and Voice. Pick a test scenario above or type any customer message to test live trust & escalation controls.',
      timestamp: nowTime(),
      channel: 'sms',
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Model & owner state
  const [systemInstruction, setSystemInstruction] = useState(DEFAULT_SYSTEM_INSTRUCTION);
  const [customRules, setCustomRules] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modelMode, setModelMode] = useState<'gemini' | 'fallback' | 'ready'>('ready');

  // Active owner intervention state
  const [pendingDecision, setPendingDecision] = useState<{
    decision: AgentDecision;
    channel: Channel;
    customerMessage: string;
  } | null>(null);
  const [draftText, setDraftText] = useState('');
  const [selectedTone, setSelectedTone] = useState<ToneOption | null>(null);
  const [ownerTakeover, setOwnerTakeover] = useState(false);
  const [newRuleInput, setNewRuleInput] = useState('');
  const [showRuleInput, setShowRuleInput] = useState(false);

  // Activity / Audit trail
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([
    {
      id: 'init-1',
      timestamp: nowTime(),
      summary: 'Autonomous monitoring active (SMS, Email, Voice)',
      channel: 'sms',
      type: 'autonomous',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  async function sendCustomerMessage(text: string, targetChannel: Channel = channel) {
    if (!text.trim() || isLoading) return;

    const cleanText = text.trim();
    setChannel(targetChannel);
    setInput('');
    setPendingDecision(null);
    setOwnerTakeover(false);
    setSelectedTone(null);

    const userMsg: Message = {
      id: `cust-${Date.now()}`,
      sender: 'customer',
      text: cleanText,
      timestamp: nowTime(),
      channel: targetChannel,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    let decision: AgentDecision;

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: targetChannel,
          message: cleanText,
          systemInstruction,
          customRules,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.fallback || !data.status) {
          decision = runFallbackAgent(cleanText, targetChannel, systemInstruction, customRules);
          setModelMode('fallback');
        } else {
          decision = { ...data, source: 'gemini' };
          setModelMode('gemini');
        }
      } else {
        decision = runFallbackAgent(cleanText, targetChannel, systemInstruction, customRules);
        setModelMode('fallback');
      }
    } catch {
      decision = runFallbackAgent(cleanText, targetChannel, systemInstruction, customRules);
      setModelMode('fallback');
    }

    setIsLoading(false);

    if (decision.status === 'auto_sent') {
      const agentMsg: Message = {
        id: `agent-${Date.now()}`,
        sender: 'agent',
        text: decision.reply_draft,
        timestamp: nowTime(),
        channel: targetChannel,
        statusBadge: 'Auto-sent',
        decision,
      };
      setMessages((prev) => [...prev, agentMsg]);

      setAuditLog((prev) => [
        {
          id: `audit-${Date.now()}`,
          timestamp: nowTime(),
          summary: decision.calendar_action
            ? decision.calendar_action.summary
            : `Auto-replied via ${targetChannel.toUpperCase()} (${Math.round(decision.confidence * 100)}% conf.)`,
          channel: targetChannel,
          type: 'autonomous',
        },
        ...prev,
      ]);
    } else {
      // Paused for owner intervention
      setPendingDecision({
        decision,
        channel: targetChannel,
        customerMessage: cleanText,
      });
      setDraftText(decision.reply_draft);
      setAuditLog((prev) => [
        {
          id: `audit-${Date.now()}`,
          timestamp: nowTime(),
          summary: `Paused ${targetChannel.toUpperCase()} reply — ${decision.policy_triggered || 'Owner Review Required'}`,
          channel: targetChannel,
          type: 'escalated',
        },
        ...prev,
      ]);
    }
  }

  function handleScenarioClick(s: TestScenario) {
    sendCustomerMessage(s.message, s.channel);
  }

  function handleApproveSend() {
    if (!pendingDecision || !draftText.trim()) return;
    const msg: Message = {
      id: `owner-${Date.now()}`,
      sender: 'owner',
      text: draftText.trim(),
      timestamp: nowTime(),
      channel: pendingDecision.channel,
      statusBadge: ownerTakeover ? 'Owner Takeover' : 'Owner Approved',
    };
    setMessages((prev) => [...prev, msg]);
    setAuditLog((prev) => [
      {
        id: `audit-app-${Date.now()}`,
        timestamp: nowTime(),
        summary: ownerTakeover
          ? `Owner took over ${pendingDecision.channel.toUpperCase()} thread & replied`
          : `Owner approved & sent ${pendingDecision.channel.toUpperCase()} draft`,
        channel: pendingDecision.channel,
        type: 'autonomous',
      },
      ...prev,
    ]);
    setPendingDecision(null);
    setOwnerTakeover(false);
    setSelectedTone(null);
  }

  function handleToneSelect(tone: ToneOption) {
    if (!pendingDecision) return;
    setSelectedTone(tone);
    setDraftText(applyToneRewrite(draftText, tone, pendingDecision.channel));
  }

  function handleSaveRule() {
    if (!newRuleInput.trim()) return;
    const rule = newRuleInput.trim();
    setCustomRules((prev) => [...prev, rule]);
    setAuditLog((prev) => [
      {
        id: `rule-${Date.now()}`,
        timestamp: nowTime(),
        summary: `New guardrail saved: "${rule}"`,
        channel,
        type: 'rule_added',
      },
      ...prev,
    ]);
    setNewRuleInput('');
    setShowRuleInput(false);
  }

  function handleUndoAudit(entryId: string) {
    const target = auditLog.find((e) => e.id === entryId);
    if (!target || target.undone) return;

    setAuditLog((prev) =>
      prev.map((e) => (e.id === entryId ? { ...e, undone: true, type: 'undone' } : e))
    );

    const undoMsg: Message = {
      id: `undo-${Date.now()}`,
      sender: 'owner',
      text: `Quick update from Cedar & Loom: I just paused that automatic calendar change (${target.summary}) so I can double-check it for you personally. One moment!`,
      timestamp: nowTime(),
      channel: target.channel,
      statusBadge: 'Undone',
    };
    setMessages((prev) => [...prev, undoMsg]);
  }

  const currentStatus = pendingDecision
    ? 'paused'
    : ownerTakeover
    ? 'takeover'
    : 'autonomous';

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-stone-50 font-semibold text-sm tracking-tight">
              FD
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-stone-900">
                  FrontDesk AI
                </h1>
                <span className="rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                  Cedar & Loom Salon
                </span>
              </div>
              <p className="text-xs text-stone-500">
                Headless SMB Agent & Owner Control Prototype
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border ${
                modelMode === 'gemini'
                  ? 'border-sage-100 bg-sage-50 text-sage-700'
                  : 'border-stone-200 bg-stone-100 text-stone-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  modelMode === 'gemini' ? 'bg-sage-600' : 'bg-amber-500'
                }`}
              />
              {modelMode === 'gemini'
                ? 'Live Gemini 2.5 Flash'
                : modelMode === 'fallback'
                ? 'Interactive Sandbox (Add GEMINI_API_KEY for Live)'
                : 'Gemini 2.5 Flash Ready'}
            </span>

            <button
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 shadow-sm hover:bg-stone-100 transition-colors"
            >
              <Sliders className="h-3.5 w-3.5 text-stone-600" />
              Inspect System Instructions & Evals
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-12">
        {/* LEFT PANE: Customer Channel Simulator (Headless Surface) */}
        <section className="flex flex-col rounded-2xl border border-stone-200 bg-white shadow-sm lg:col-span-7 overflow-hidden h-[calc(100vh-7.5rem)] min-h-[600px]">
          {/* Channel Switcher + Scenarios */}
          <div className="border-b border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                1. Customer Surface (Headless Channel)
              </span>
              <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5">
                {(
                  [
                    { id: 'sms', label: 'SMS', icon: MessageSquare },
                    { id: 'email', label: 'Email', icon: Mail },
                    { id: 'call', label: 'Live Call', icon: Phone },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setChannel(id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      channel === id
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* One-Click Scenarios */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {TEST_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleScenarioClick(s)}
                  disabled={isLoading}
                  className="group flex flex-col items-start rounded-xl border border-stone-200 bg-white p-2.5 text-left transition-all hover:border-stone-400 hover:shadow-sm disabled:opacity-50"
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-stone-900 group-hover:text-stone-950">
                      {s.label}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        s.tag === 'Routine'
                          ? 'bg-sage-50 text-sage-700'
                          : s.tag === 'High-Stakes'
                          ? 'bg-terracotta-50 text-terracotta-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {s.tag}
                    </span>
                  </div>
                  <span className="mt-1 text-[11px] leading-snug text-stone-500 line-clamp-2">
                    {s.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Conversation Thread */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-stone-50/30">
            {messages.map((m) => {
              const isCustomer = m.sender === 'customer';
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                >
                  <div className="mb-1 flex items-center gap-2 text-[11px] text-stone-400">
                    <span className="font-medium text-stone-500">
                      {isCustomer
                        ? `Customer (${m.channel.toUpperCase()})`
                        : m.sender === 'owner'
                        ? 'Owner'
                        : 'FrontDesk AI'}
                    </span>
                    <span>·</span>
                    <span>{m.timestamp}</span>
                    {m.statusBadge && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                          m.statusBadge === 'Auto-sent'
                            ? 'bg-sage-50 text-sage-700'
                            : m.statusBadge === 'Undone'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {m.statusBadge}
                      </span>
                    )}
                  </div>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      isCustomer
                        ? 'rounded-tl-sm border border-stone-200 bg-white text-stone-800'
                        : m.sender === 'owner'
                        ? 'rounded-tr-sm bg-stone-800 text-stone-50'
                        : 'rounded-tr-sm bg-sage-700 text-white'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-sage-600" />
                <span>Evaluating against salon guardrails…</span>
              </div>
            )}

            {pendingDecision && (
              <div className="flex items-center justify-center">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-900">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-700" />
                  Reply held before sending — review in Owner Control panel →
                </div>
              </div>
            )}

            <div ref={scrollRef} />
          </div>

          {/* Free-Text Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCustomerMessage(input, channel);
            }}
            className="border-t border-stone-200 bg-white p-3.5"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Type any ${channel.toUpperCase()} message to test the agent's guardrails…`}
                className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-40 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT PANE: Owner Control & Recovery Surface */}
        <section className="flex flex-col gap-5 lg:col-span-5">
          {/* Status Banner */}
          <div
            className={`rounded-2xl border p-4 transition-colors ${
              currentStatus === 'paused'
                ? 'border-terracotta-100 bg-terracotta-50'
                : 'border-sage-100 bg-sage-50'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    currentStatus === 'paused'
                      ? 'bg-terracotta-600 text-white'
                      : 'bg-sage-600 text-white'
                  }`}
                >
                  {currentStatus === 'paused' ? (
                    <AlertTriangle className="h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    2. Owner Control Surface
                  </span>
                  <h2 className="text-sm font-bold text-stone-900">
                    {currentStatus === 'paused'
                      ? 'Paused for Owner Review'
                      : 'Auto-Handling Routine Threads'}
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-600">
                    {currentStatus === 'paused'
                      ? pendingDecision?.decision.reason
                      : 'Routine bookings and pricing inquiries run headlessly. High-stakes moments pause before reaching customers.'}
                  </p>
                </div>
              </div>
              {pendingDecision && (
                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-terracotta-700 border border-terracotta-100">
                  {Math.round(pendingDecision.decision.confidence * 100)}% conf.
                </span>
              )}
            </div>
          </div>

          {/* 2-Tap Takeover Card (Visible when paused) */}
          {pendingDecision ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-terracotta-100 px-2 py-0.5 text-[11px] font-semibold text-terracotta-700">
                    {pendingDecision.decision.policy_triggered || 'Guardrail Triggered'}
                  </span>
                  <span className="text-xs text-stone-500">
                    Not yet sent to customer
                  </span>
                </div>
              </div>

              {/* Tone Chips */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Suggested Draft — Adjust Tone
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(['Empathetic', 'Firm', 'Offer Credit'] as ToneOption[]).map((tone) => (
                    <button
                      key={tone}
                      onClick={() => handleToneSelect(tone)}
                      className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                        selectedTone === tone
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                rows={4}
                className="w-full rounded-xl border border-stone-300 bg-stone-50/50 p-3 text-sm leading-relaxed text-stone-900 focus:border-stone-500 focus:bg-white focus:outline-none"
              />

              {/* Primary 2-Tap Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleApproveSend}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-stone-800 transition-colors"
                >
                  <Send className="h-3.5 w-3.5" />
                  {ownerTakeover ? 'Send as Owner' : 'Approve & Send'}
                </button>
                <button
                  onClick={() => setOwnerTakeover((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    ownerTakeover
                      ? 'border-stone-900 bg-stone-100 text-stone-900'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {ownerTakeover ? 'Taking Over' : 'Take Over Thread'}
                </button>
              </div>

              {/* Save as New Rule */}
              <div className="border-t border-stone-100 pt-3">
                {!showRuleInput ? (
                  <button
                    onClick={() => setShowRuleInput(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Save a new rule for next time
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newRuleInput}
                      onChange={(e) => setNewRuleInput(e.target.value)}
                      placeholder="e.g., Always escalate bridal party inquiries"
                      className="flex-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs focus:border-stone-500 focus:outline-none"
                    />
                    <button
                      onClick={handleSaveRule}
                      className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-5 text-center space-y-1.5">
              <p className="text-xs font-semibold text-stone-700">
                No pending escalations
              </p>
              <p className="text-xs text-stone-500">
                Trigger <span className="font-medium text-stone-700">Unhappy Color + Refund</span> or{' '}
                <span className="font-medium text-stone-700">20 Mins Late</span> on the left to test the 2-tap owner takeover.
              </p>
            </div>
          )}

          {/* Audit & Instant Undo Feed */}
          <div className="flex-1 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm flex flex-col">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Live Activity & Instant Undo
              </h3>
              <span className="text-[11px] text-stone-400">
                {auditLog.length} events
              </span>
            </div>

            <div className="space-y-2.5 overflow-y-auto max-h-72 pr-1">
              {auditLog.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-stone-100 bg-stone-50/70 p-3"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 text-stone-400">
                      {entry.summary.includes('Moved') ? (
                        <Calendar className="h-3.5 w-3.5 text-sage-600" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div>
                      <p
                        className={`text-xs font-medium ${
                          entry.undone
                            ? 'line-through text-stone-400'
                            : 'text-stone-800'
                        }`}
                      >
                        {entry.summary}
                      </p>
                      <span className="text-[11px] text-stone-400">
                        {entry.timestamp} · {entry.channel.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {entry.type === 'autonomous' &&
                    !entry.undone &&
                    entry.summary.includes('Moved') && (
                      <button
                        onClick={() => handleUndoAudit(entry.id)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900 transition-colors"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Undo & Notify
                      </button>
                    )}

                  {entry.undone && (
                    <span className="shrink-0 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      Rolled Back
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Slide-Over System Instructions & Eval Drawer */}
      <EvalDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        systemInstruction={systemInstruction}
        onChangeInstruction={setSystemInstruction}
        onResetInstruction={() => setSystemInstruction(DEFAULT_SYSTEM_INSTRUCTION)}
        evalLog={QUALITATIVE_EVAL_LOG}
        customRules={customRules}
        onRemoveRule={(idx) =>
          setCustomRules((prev) => prev.filter((_, i) => i !== idx))
        }
      />
    </div>
  );
}
