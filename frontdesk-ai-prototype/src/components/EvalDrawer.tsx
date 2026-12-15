import React from 'react';
import { X, RotateCcw, Sparkles, CheckCircle2, Sliders } from 'lucide-react';
import { EvalCase } from '../types';

interface EvalDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  systemInstruction: string;
  onChangeInstruction: (val: string) => void;
  onResetInstruction: () => void;
  evalLog: EvalCase[];
  customRules: string[];
  onRemoveRule: (index: number) => void;
}

export const EvalDrawer: React.FC<EvalDrawerProps> = ({
  isOpen,
  onClose,
  systemInstruction,
  onChangeInstruction,
  onResetInstruction,
  evalLog,
  customRules,
  onRemoveRule,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-stone-900/30 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-stone-50 shadow-2xl border-l border-stone-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-stone-50">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Design Under the Hood: System Instructions & Evals
              </h2>
              <p className="text-xs text-stone-500">
                Edit live model behavior rules and inspect qualitative eval iterations.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 transition-colors"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Live Prompt Editor */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sage-600" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Live System Instruction (Editable)
                </h3>
              </div>
              <button
                onClick={onResetInstruction}
                className="inline-flex items-center gap-1.5 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Default
              </button>
            </div>
            <p className="text-xs text-stone-500">
              Try changing <code className="rounded bg-stone-200/70 px-1 py-0.5 font-mono text-[11px] text-stone-800">15-minute late</code> to{' '}
              <code className="rounded bg-stone-200/70 px-1 py-0.5 font-mono text-[11px] text-stone-800">25-minute late</code> below, then re-run the{' '}
              <span className="font-medium text-stone-700">20 Mins Late</span> scenario to watch the agent switch from paused to autonomous.
            </p>
            <textarea
              value={systemInstruction}
              onChange={(e) => onChangeInstruction(e.target.value)}
              rows={12}
              className="w-full rounded-xl border border-stone-300 bg-white p-3.5 font-mono text-xs leading-relaxed text-stone-800 shadow-inner focus:border-stone-500 focus:outline-none"
            />
          </section>

          {/* Owner-added session rules */}
          {customRules.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                Owner-Added Runtime Rules ({customRules.length})
              </h3>
              <div className="space-y-1.5">
                {customRules.map((rule, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800"
                  >
                    <span>{rule}</span>
                    <button
                      onClick={() => onRemoveRule(idx)}
                      className="text-stone-400 hover:text-terracotta-600 text-xs font-medium ml-3"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Qualitative Eval Log */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-sage-600" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                Qualitative Eval & Iteration Log
              </h3>
            </div>
            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-100/70 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-3.5 py-2.5">Edge Case</th>
                    <th className="px-3.5 py-2.5">Failure Mode</th>
                    <th className="px-3.5 py-2.5">System & UI Fix</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {evalLog.map((item) => (
                    <tr key={item.id} className="align-top">
                      <td className="px-3.5 py-3 font-medium text-stone-900">
                        {item.edgeCase}
                      </td>
                      <td className="px-3.5 py-3 text-stone-600">
                        {item.failureObserved}
                      </td>
                      <td className="px-3.5 py-3 text-stone-700">
                        <div>{item.instructionFix}</div>
                        <div className="mt-1 inline-block rounded bg-sage-50 px-1.5 py-0.5 text-[11px] font-medium text-sage-700">
                          {item.outcome}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};
