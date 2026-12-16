import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Info,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface AnalystMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: string;
  groundedMatchCount?: number;
  disclaimer?: string;
  timestamp: string;
}

const PRESETS = [
  {
    mode: 'tactical',
    label: '4-3-3 vs 4-2-3-1 Tactical Breakdown',
    prompt:
      'Compare how a 4-3-3 high press matches up against a 4-2-3-1 double pivot in modern football, and which midfield profiles score best in Best XI fantasy.',
  },
  {
    mode: 'kerala_isl',
    label: 'ISL & Kerala Football Scouting',
    prompt:
      'Analyse Kerala Blasters FC tactical strengths in the Indian Super League and highlight how the 6 Super League Kerala franchises are developing regional talent.',
  },
  {
    mode: 'comparison',
    label: 'Mbappé vs Haaland vs Yamal Captaincy',
    prompt:
      'Compare Kylian Mbappé, Erling Haaland, and Lamine Yamal as Best XI Captaincy (2×) options based on playing roles, chance creation, and goal consistency.',
  },
  {
    mode: 'indian_pyramid',
    label: 'Indian Football Structure Overview',
    prompt:
      'Explain the tactical and structural differences between the Indian Super League, I-League, Indian Football League (IFL), and Durand Cup.',
  },
];

export function AIAnalystView({
  queuedRequest,
  onClearQueued,
}: {
  queuedRequest?: { prompt: string; context: string } | null;
  onClearQueued?: () => void;
}) {
  const [messages, setMessages] = useState<AnalystMessage[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const [contextInput, setContextInput] = useState('');
  const [mode, setMode] = useState('tactical');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const runAnalysis = async (promptText: string, modeVal: string, ctxVal: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    setErrorMsg('');
    const userMsg: AnalystMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      mode: modeVal,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setPromptInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          mode: modeVal,
          context: ctxVal.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        analysis?: string;
        groundedMatchCount?: number;
        disclaimer?: string;
        generatedAt?: string;
        error?: string;
      };
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'AI Analyst could not generate an analysis right now.');
      }

      const aiMsg: AnalystMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.analysis,
        groundedMatchCount: data.groundedMatchCount,
        disclaimer: data.disclaimer,
        timestamp: data.generatedAt || new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis request failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (queuedRequest) {
      setContextInput(queuedRequest.context);
      void runAnalysis(queuedRequest.prompt, 'scouting', queuedRequest.context);
      onClearQueued?.();
    }
  }, [queuedRequest]);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#A3E635] font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Grounded Tactical Intelligence
          </div>
          <h1 className="font-display text-4xl uppercase text-white mt-1">
            AI Football Analyst
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Ask for match previews, formation breakdowns, player scouting comparisons, Best XI squad reviews, and Indian/Kerala football insights.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setContextInput('');
              setErrorMsg('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111519] border border-white/10 text-xs text-[#94A3B8] hover:text-white cursor-pointer self-start"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Session
          </button>
        )}
      </div>

      {/* Transparency & Grounding Notice */}
      <div className="p-3.5 rounded-xl bg-[#111519] border border-white/[0.08] flex items-start gap-2.5 text-xs text-[#94A3B8]">
        <Info className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
        <span>
          Grounded automatically in live FOOTBALL IQ matchday snapshots and verified competition registries. Projections and tactical suggestions are analytical guidance—never confirmed results.
        </span>
      </div>

      {/* Quick Tactical Presets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={loading}
            onClick={() => {
              setMode(preset.mode);
              void runAnalysis(preset.prompt, preset.mode, contextInput);
            }}
            className="surface-card p-4 text-left hover:border-[#A3E635]/40 transition-colors cursor-pointer disabled:opacity-50 space-y-1"
          >
            <div className="text-sm font-semibold text-white">{preset.label}</div>
            <p className="text-xs text-[#94A3B8] line-clamp-2">{preset.prompt}</p>
          </button>
        ))}
      </div>

      {/* Conversation Thread */}
      {messages.length > 0 && (
        <div className="space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-2xl p-5 border ${
                msg.role === 'user'
                  ? 'bg-[#141A20] border-[#A3E635]/25 ml-auto max-w-3xl'
                  : 'bg-[#111519] border-white/[0.08] max-w-4xl'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-[#64748B] mb-2">
                <span className="font-semibold uppercase tracking-wider text-[#A3E635]">
                  {msg.role === 'user' ? 'Manager Prompt' : 'FOOTBALL IQ Tactical Report'}
                </span>
                <span className="font-mono-tabular">
                  {msg.groundedMatchCount !== undefined
                    ? `Grounded on ${msg.groundedMatchCount} live feed match(es) · `
                    : ''}
                  {new Date(msg.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <div className="text-sm text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
                {msg.text}
              </div>
              {msg.disclaimer && (
                <div className="mt-3 pt-2.5 border-t border-white/[0.06] text-[11px] text-[#64748B]">
                  {msg.disclaimer}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {loading && (
        <div className="surface-card p-5 flex items-center gap-3 text-xs text-[#A3E635]">
          <Sparkles className="w-4 h-4 animate-pulse shrink-0" />
          <span>Analysing matchday feed context and tactical data...</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runAnalysis(promptInput, mode, contextInput);
        }}
        className="surface-card p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              ['tactical', 'Tactical Breakdown'],
              ['match_preview', 'Match Preview'],
              ['best_xi', 'Best XI Advice'],
              ['scouting', 'Player Scouting'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setMode(val)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  mode === val
                    ? 'bg-[#A3E635] text-[#07090B]'
                    : 'bg-white/[0.05] text-[#94A3B8] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {contextInput && (
            <span className="text-[11px] text-emerald-400">
              Entity context attached
            </span>
          )}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            maxLength={1200}
            placeholder="Ask about formations, captaincy picks, ISL clubs, Super League Kerala, or match tactics..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0D1115] border border-white/10 text-sm text-white placeholder-[#64748B] focus:border-[#A3E635] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !promptInput.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#A3E635] text-[#07090B] font-semibold text-sm hover:bg-[#bef264] disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            Analyse
          </button>
        </div>
      </form>
    </div>
  );
}
