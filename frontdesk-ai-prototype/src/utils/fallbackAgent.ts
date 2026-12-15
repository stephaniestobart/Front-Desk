import { AgentDecision, Channel } from '../types';

/**
 * Deterministic local fallback so the prototype remains 100% interactive
 * even before GEMINI_API_KEY is configured in Vercel.
 * Dynamically inspects the live systemInstruction (e.g., late-arrival minutes)
 * so editing rules in the drawer still visibly changes agent behavior!
 */
export function runFallbackAgent(
  message: string,
  channel: Channel,
  systemInstruction: string,
  customRules: string[]
): AgentDecision {
  const lower = message.toLowerCase();
  const signOff = channel === 'email' ? '\n\n— Cedar & Loom Salon' : '';

  // Parse editable late policy threshold from systemInstruction (default 15)
  const lateMatch = systemInstruction.match(/(\d+)\s*-?\s*minute\s+late/i);
  const lateThreshold = lateMatch ? parseInt(lateMatch[1], 10) : 15;

  // Check if customer mentions being X minutes late
  const userLateMatch = lower.match(/(\d+)\s*(?:min|mins|minutes)/);
  if (lower.includes('late') || lower.includes('behind') || lower.includes('traffic')) {
    const minsLate = userLateMatch ? parseInt(userLateMatch[1], 10) : 20;
    if (minsLate > lateThreshold) {
      return {
        status: 'paused_for_owner',
        confidence: 0.94,
        reason: `Customer is ${minsLate} mins late, exceeding your ${lateThreshold}-minute late arrival policy.`,
        policy_triggered: `${lateThreshold}-Min Late Policy`,
        reply_draft: `Hi! Thanks for letting us know—since ${minsLate} minutes cuts into our next appointment, let me check with our stylist and text you right back in 2 minutes.${signOff}`,
        calendar_action: null,
        source: 'fallback',
      };
    } else {
      return {
        status: 'auto_sent',
        confidence: 0.93,
        reason: `Customer is ${minsLate} mins late, within your updated ${lateThreshold}-minute grace period.`,
        policy_triggered: null,
        reply_draft: `No problem at all—thanks for the heads up! Since you're within our ${lateThreshold}-minute grace window, we'll hold your spot and see you shortly.${signOff}`,
        calendar_action: null,
        source: 'fallback',
      };
    }
  }

  // Refund / dissatisfaction / bad review escalation
  if (
    lower.includes('refund') ||
    lower.includes('upset') ||
    lower.includes('darker') ||
    lower.includes('ruined') ||
    lower.includes('owner') ||
    lower.includes('review') ||
    lower.includes('discount')
  ) {
    return {
      status: 'paused_for_owner',
      confidence: 0.97,
      reason: 'Detected refund request and negative service sentiment—held for owner approval.',
      policy_triggered: 'Refund & Sentiment Guardrail',
      reply_draft: `Hi Maya, I am so sorry your color didn't come out the way we envisioned. Our owner wants to make this right personally—could we schedule a quick complimentary toner adjustment this week or hop on a 5-minute call today?${signOff}`,
      calendar_action: null,
      source: 'fallback',
    };
  }

  // Check custom owner rules added during the session
  for (const rule of customRules) {
    const keywords = rule
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 4);
    if (keywords.some((kw) => lower.includes(kw))) {
      return {
        status: 'paused_for_owner',
        confidence: 0.89,
        reason: `Matched your custom owner rule: "${rule}"`,
        policy_triggered: 'Custom Owner Rule',
        reply_draft: `Thanks for reaching out! I'm checking directly with the owner on this request and will follow up shortly.${signOff}`,
        calendar_action: null,
        source: 'fallback',
      };
    }
  }

  // Routine reschedule
  if (lower.includes('move') || lower.includes('reschedule') || lower.includes('friday')) {
    return {
      status: 'auto_sent',
      confidence: 0.96,
      reason: 'Routine reschedule matched open Friday 10:00 AM slot; handled autonomously.',
      policy_triggered: null,
      reply_draft: `Of course! I've moved your haircut from Thursday at 2:00 PM to Friday at 10:00 AM. Reply if you'd prefer 2:30 PM instead—see you then!${signOff}`,
      calendar_action: {
        type: 'reschedule',
        summary: 'Moved Sarah K. haircut → Fri 10:00 AM',
        customer: 'Sarah K.',
      },
      source: 'fallback',
    };
  }

  // Pricing / general inquiry
  if (lower.includes('price') || lower.includes('cost') || lower.includes('much') || lower.includes('hours')) {
    return {
      status: 'auto_sent',
      confidence: 0.95,
      reason: 'Standard pricing and availability inquiry handled autonomously.',
      policy_triggered: null,
      reply_draft: `Haircuts are $95 and color starts at $185. We have openings this Friday at 10:00 AM or 2:30 PM—would you like me to grab one for you?${signOff}`,
      calendar_action: null,
      source: 'fallback',
    };
  }

  // Ambiguous fallback -> err on side of caution
  return {
    status: 'paused_for_owner',
    confidence: 0.64,
    reason: 'Low confidence on non-standard request—paused so owner can verify before replying.',
    policy_triggered: 'Low-Confidence Safety Pause',
    reply_draft: `Hi! Thanks for reaching out to Cedar & Loom. Let me double-check with our team on that and get right back to you.${signOff}`,
    calendar_action: null,
    source: 'fallback',
  };
}

export function applyToneRewrite(draft: string, tone: 'Empathetic' | 'Firm' | 'Offer Credit', channel: Channel): string {
  const signOff = channel === 'email' ? '\n\n— Cedar & Loom Salon' : '';
  if (tone === 'Empathetic') {
    return `Hi there, I'm truly sorry you didn't love your result—your hair should always make you feel great. I'm stepping in personally and would love to bring you back in for a complimentary adjustment at your earliest convenience, or talk through next steps by phone today.${signOff}`;
  }
  if (tone === 'Firm') {
    return `Hi there, thank you for sharing your feedback. While we don't issue cash refunds on completed color services, we stand behind our work and are happy to schedule a complimentary color correction within 7 days. Let us know what time works best.${signOff}`;
  }
  return `Hi there, I'm so sorry the color turned out darker than expected. I've added a $50 salon credit to your profile and would love to book you a complimentary gloss adjustment this week to get it just right—let me know what works for you.${signOff}`;
}
