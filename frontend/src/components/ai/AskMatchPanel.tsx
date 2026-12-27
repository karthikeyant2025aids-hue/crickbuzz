import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Mic, MicOff, Send, Sparkles, Trash2 } from 'lucide-react';
import { aiService } from '../../services/feature.services';
import { extractApiError } from '../../services/api';
import { Badge, Card } from '../common/UI';

const SUGGESTED = [
  'Who is the top scorer?',
  'Who has taken the most wickets?',
  'What is the current score?',
  'What happened in the last over?',
  'Who is batting now?',
  'Who is bowling now?',
  'How many runs are required?',
  'Summarize the innings',
  'Summarize the last five overs.',
  'Give me three match highlights.',
];

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserSpeechRecognition;
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
};

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: string;
  timestamp?: string;
}

export const AskMatchPanel: React.FC<{ matchId: string }> = ({ matchId }) => {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [listening, setListening] = useState(false);

  const SpeechCtor =
    typeof window !== 'undefined'
      ? (window as SpeechWindow).SpeechRecognition ||
        (window as SpeechWindow).webkitSpeechRecognition
      : undefined;

  const toggleVoice = () => {
    if (!SpeechCtor || listening) {
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (evt) => {
        const transcript = evt.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setQuestion(transcript);
          submitQuestion(transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const askMut = useMutation({
    mutationFn: (q: string) => aiService.ask(matchId, q),
    onSuccess: (res) => {
      setHistory((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          source: res.source,
          timestamp: res.dataTimestamp,
        },
      ]);
    },
    onError: (err) => {
      setHistory((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: extractApiError(err, 'Unable to answer right now. Please retry.'),
          source: 'error',
        },
      ]);
    },
  });

  const submitQuestion = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setHistory((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
    setQuestion('');
    askMut.mutate(trimmed);
  };

  return (
    <Card variant="ai" className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#F1F5FF]">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#00E5FF] text-[#0B1026] shadow-[0_0_16px_-3px_rgba(139,92,246,0.75)]">
              <Sparkles className="h-4 w-4" />
            </span>
            Ask the Match AI
          </h3>
          <p className="mt-1 text-xs text-[#A8B5D1]">
            Strictly grounded in verified stored match statistics. Zero invented numbers.
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={() => setHistory([])}
            className="inline-flex items-center gap-1 rounded-lg border border-[#A8B5D1]/20 bg-[#111936] px-2.5 py-1 text-xs font-semibold text-[#A8B5D1] hover:border-[#FF4D6D]/50 hover:text-[#FF4D6D] transition"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </div>

      {/* Suggested Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => submitQuestion(s)}
            className="rounded-full border border-[#8B5CF6]/35 bg-[#111936]/90 px-3 py-1.5 text-xs font-semibold text-[#F1F5FF] transition hover:border-[#00E5FF] hover:bg-[#8B5CF6]/20"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Conversation */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0B1026]/70 p-4 min-h-[170px] max-h-[380px] overflow-y-auto">
        {history.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#A8B5D1]">
            Tap a suggested prompt or ask about scores, batters, bowlers, overs, or partnerships.
          </p>
        ) : (
          history.map((turn) => (
            <div
              key={turn.id}
              className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                  turn.role === 'user'
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white font-medium'
                    : 'border border-[#8B5CF6]/35 bg-[#182440] text-[#F1F5FF]'
                }`}
              >
                <p>{turn.text}</p>
                {turn.role === 'assistant' && turn.source && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[#A8B5D1]">
                    <Badge
                      tone={
                        turn.source === 'ai_verified'
                          ? 'violet'
                          : turn.source === 'deterministic'
                            ? 'brand'
                            : 'neutral'
                      }
                      className="text-[9px] py-0"
                    >
                      {turn.source === 'ai_verified'
                        ? 'AI Verified'
                        : turn.source === 'deterministic'
                          ? 'Computed Fact'
                          : turn.source}
                    </Badge>
                    {turn.timestamp && (
                      <span>Data: {new Date(turn.timestamp).toLocaleTimeString()}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {askMut.isPending && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#8B5CF6]/40 bg-[#182440] px-3.5 py-2 text-xs font-semibold text-[#C4B5FD]">
            <span>Checking stored match stats</span>
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="ai-dot h-1.5 w-1.5 rounded-full bg-[#00E5FF]" />
              <span className="ai-dot h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" />
              <span className="ai-dot h-1.5 w-1.5 rounded-full bg-[#B6FF3B]" />
            </span>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder={listening ? 'Listening...' : 'Ask anything grounded in this match...'}
          className="flex-1 rounded-xl border border-[#8B5CF6]/40 bg-[#0B1026]/80 px-3.5 py-2.5 text-sm text-[#F1F5FF] placeholder:text-[#A8B5D1]/60 focus:border-[#00E5FF] focus:outline-none"
        />
        {SpeechCtor && (
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
            title="Voice Ask the Match"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
              listening
                ? 'border-[#FF4D6D] bg-[#FF4D6D]/20 text-[#FF4D6D] animate-live-pulse'
                : 'border-[#8B5CF6]/40 bg-[#111936] text-[#C4B5FD] hover:border-[#00E5FF] hover:text-[#00E5FF]'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <button
          type="submit"
          disabled={!question.trim() || askMut.isPending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#00E5FF] px-4 py-2.5 text-sm font-extrabold text-[#0B1026] hover:brightness-110 transition disabled:opacity-45"
        >
          <Send className="h-4 w-4" /> Ask
        </button>
      </form>
    </Card>
  );
};
