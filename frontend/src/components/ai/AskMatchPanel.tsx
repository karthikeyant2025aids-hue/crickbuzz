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
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-[#10243A]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E6F4EF] text-[#087F5B]">
              <Sparkles className="h-4 w-4" />
            </span>
            Ask the Match
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Answers are strictly grounded in verified stored match statistics. No invented numbers.
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={() => setHistory([])}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#64748B] hover:text-[#E53935]"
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
            className="rounded-full border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-1.5 text-xs font-medium text-[#10243A] transition hover:border-[#087F5B] hover:bg-[#E6F4EF]"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Conversation */}
      <div className="space-y-3 rounded-xl bg-[#F5F7FA] p-4 min-h-[160px] max-h-[380px] overflow-y-auto">
        {history.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#64748B]">
            Tap a suggested question or ask about scores, batters, bowlers, overs, or partnerships.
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
                    ? 'bg-[#10243A] text-white'
                    : 'border border-[#E2E8F0] bg-white text-[#10243A]'
                }`}
              >
                <p>{turn.text}</p>
                {turn.role === 'assistant' && turn.source && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[#64748B]">
                    <Badge
                      tone={
                        turn.source === 'ai_verified'
                          ? 'brand'
                          : turn.source === 'deterministic'
                            ? 'demo'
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
          <div className="text-xs font-medium text-[#64748B] animate-pulse">
            Checking stored match data...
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
          className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm focus:border-[#087F5B] focus:outline-none"
        />
        {SpeechCtor && (
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
            title="Voice Ask the Match"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
              listening
                ? 'border-red-300 bg-red-50 text-[#E53935]'
                : 'border-[#E2E8F0] bg-white text-[#10243A] hover:border-[#087F5B]'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <button
          type="submit"
          disabled={!question.trim() || askMut.isPending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F5B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#066347] disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> Ask
        </button>
      </form>
    </Card>
  );
};
