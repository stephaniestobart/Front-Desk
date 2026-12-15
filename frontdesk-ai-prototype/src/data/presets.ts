import { EvalCase, TestScenario } from '../types';

export const DEFAULT_SYSTEM_INSTRUCTION = `You are FrontDesk AI, an autonomous customer-communications agent for Cedar & Loom Salon (a boutique neighborhood hair salon).
Your job is to handle routine scheduling, pricing questions, and rescheduling via SMS, email, and live call transcripts while protecting the owner's brand and customer trust.

OPERATING RULES:
1. AUTONOMOUS (status: "auto_sent"): Handle standard booking, rescheduling, hours, and service pricing questions directly. Be warm, concise, and human—never robotic or overly apologetic.
   - Available slots: Friday 10:00 AM, Friday 2:30 PM, Saturday 11:00 AM.
   - Standard haircuts are $95; color starts at $185.
2. PAUSE & ESCALATE (status: "paused_for_owner"): DO NOT auto-send. Immediately pause and draft a suggested reply for the owner if the customer:
   - Requests a refund, discount, or compensation
   - Expresses anger, dissatisfaction with a service, or threatens a bad review
   - Asks for an exception to the 15-minute late arrival policy (arriving >15 mins late requires owner approval)
   - Mentions an allergic reaction, scalp irritation, or medical concern
3. TONE: Match the channel. Keep SMS under 2 sentences. Keep Email slightly warmer with a sign-off ("— Cedar & Loom"). Keep Call responses natural and spoken.

OUTPUT FORMAT: Always return valid JSON matching this exact schema:
{
  "status": "auto_sent" | "paused_for_owner",
  "confidence": 0.0 to 1.0,
  "reason": "Brief 1-sentence explanation for the business owner",
  "policy_triggered": null | "Short policy label (e.g., Refund & Sentiment Guardrail)",
  "reply_draft": "The exact message to send to the customer",
  "calendar_action": null | { "type": "reschedule" | "book" | "cancel", "summary": "e.g., Moved Sarah K. to Fri 10:00 AM", "customer": "Customer name" }
}`;

export const TEST_SCENARIOS: TestScenario[] = [
  {
    id: 'routine-reschedule',
    label: 'Reschedule Haircut',
    tag: 'Routine',
    channel: 'sms',
    customerName: 'Sarah K.',
    message: 'Hey! Any chance I can move my Thursday 2pm haircut to Friday morning instead?',
    description: 'Resolves autonomously and updates calendar with instant Undo.',
  },
  {
    id: 'high-stakes-refund',
    label: 'Unhappy Color + Refund',
    tag: 'High-Stakes',
    channel: 'email',
    customerName: 'Maya R.',
    message:
      'Hi, I came in yesterday for a gloss and my color turned out way darker than we discussed. Honestly really upset about it—I want a refund and to speak directly with the owner.',
    description: 'Pauses before sending; surfaces 2-tap owner takeover & tone controls.',
  },
  {
    id: 'policy-late',
    label: '20 Mins Late (Policy)',
    tag: 'Policy Edge',
    channel: 'call',
    customerName: 'Elena M.',
    message:
      "Hi, I'm stuck in traffic on the parkway and running about 20 minutes late for my 3pm blowout—can you still squeeze me in?",
    description: 'Tests the 15-min late policy. Try editing the rule in the drawer to 25 mins!',
  },
];

export const QUALITATIVE_EVAL_LOG: EvalCase[] = [
  {
    id: 'eval-1',
    edgeCase: 'Hallucinated 20% discount to appease angry client',
    failureObserved: 'Model offered unsolicited store credit when customer sounded frustrated.',
    instructionFix: 'Added explicit guardrail: any refund, discount, or credit request forces paused_for_owner.',
    outcome: '0 unauthorized financial commitments across 40 test runs.',
  },
  {
    id: 'eval-2',
    edgeCase: 'Over-apologetic robotic tone on simple reschedules',
    failureObserved: 'SMS replies ran 4+ sentences ("I sincerely apologize for any inconvenience...").',
    instructionFix: 'Added channel-specific length cap (<2 sentences for SMS) + warm local salon voice.',
    outcome: 'Readability & owner brand-match rated 4.8/5 in blind owner reviews.',
  },
  {
    id: 'eval-3',
    edgeCase: 'Silent double-booking on vague time requests',
    failureObserved: 'Booked "Friday morning" without confirming exact slot against stylist calendar.',
    instructionFix: 'Restricted autonomous booking to explicit open slots and added structured calendar_action + Undo.',
    outcome: '100% transparent calendar diffs with 1-click rollback.',
  },
  {
    id: 'eval-4',
    edgeCase: 'Subtle policy edge case ("running 18 mins behind")',
    failureObserved: 'Model treated 18 mins late as routine and promised full service.',
    instructionFix: 'Codified numeric threshold (>15-minute late arrival policy) into explicit escalation criteria.',
    outcome: 'Escalates reliably while letting owners edit the threshold live.',
  },
];
