export type Channel = 'sms' | 'email' | 'call';

export type AgentStatus = 'auto_sent' | 'paused_for_owner';

export type ToneOption = 'Empathetic' | 'Firm' | 'Offer Credit';

export interface CalendarAction {
  type: 'reschedule' | 'book' | 'cancel';
  summary: string;
  customer: string;
}

export interface AgentDecision {
  status: AgentStatus;
  confidence: number;
  reason: string;
  policy_triggered: string | null;
  reply_draft: string;
  calendar_action: CalendarAction | null;
  source?: 'gemini' | 'fallback';
}

export interface Message {
  id: string;
  sender: 'customer' | 'agent' | 'owner';
  text: string;
  timestamp: string;
  channel: Channel;
  statusBadge?: 'Auto-sent' | 'Owner Approved' | 'Owner Takeover' | 'Undone';
  decision?: AgentDecision;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  summary: string;
  channel: Channel;
  type: 'autonomous' | 'escalated' | 'rule_added' | 'undone';
  undone?: boolean;
  undoNotice?: string;
}

export interface TestScenario {
  id: string;
  label: string;
  tag: 'Routine' | 'High-Stakes' | 'Policy Edge';
  channel: Channel;
  customerName: string;
  message: string;
  description: string;
}

export interface EvalCase {
  id: string;
  edgeCase: string;
  failureObserved: string;
  instructionFix: string;
  outcome: string;
}
