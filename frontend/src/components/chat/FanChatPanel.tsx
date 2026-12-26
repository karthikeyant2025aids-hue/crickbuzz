import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Flame, Heart, Send, ShieldCheck, Users } from 'lucide-react';
import type { ChatMessageDTO, ReactionType } from '@krikbuzz/shared';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import { chatService } from '../../services/feature.services';
import { Card } from '../common/UI';

const QUICK_REACTIONS: { type: ReactionType; label: string; emoji: string }[] = [
  { type: 'six', label: 'Six!', emoji: '6️⃣' },
  { type: 'wicket', label: 'Wicket!', emoji: '🔥' },
  { type: 'great_shot', label: 'Great Shot', emoji: '👏' },
  { type: 'heart', label: 'Love It', emoji: '❤️' },
];

interface FanChatPanelProps {
  matchId: string;
  messages: ChatMessageDTO[];
  viewers?: number;
  compact?: boolean;
}

export const FanChatPanel: React.FC<FanChatPanelProps> = ({
  matchId,
  messages,
  viewers,
  compact = false,
}) => {
  const { user } = useAuth();
  const toast = useToast();
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState<{
    kind: 'rejected' | 'rate_limited' | 'unavailable' | 'error';
    message: string;
  } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    // Only auto-scroll if user is already close to bottom
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottom) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const sendMut = useMutation({
    mutationFn: (msg: string) => chatService.send(matchId, msg),
    onSuccess: () => {
      setText('');
      setFeedback(null);
    },
    onError: (err) => {
      const msg = extractApiError(err, 'Message blocked or failed');
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 422) {
        setFeedback({ kind: 'rejected', message: `Blocked by moderation: ${msg}` });
      } else if (status === 429) {
        setFeedback({ kind: 'rate_limited', message: `Slow down: ${msg}` });
      } else if (status === 503) {
        setFeedback({ kind: 'unavailable', message: `Moderation unavailable — please retry shortly.` });
      } else {
        setFeedback({ kind: 'error', message: msg });
      }
      toast.push(msg, 'error');
    },
  });

  const reactMut = useMutation({
    mutationFn: ({ eventId, type }: { eventId: string; type: ReactionType }) =>
      chatService.react(matchId, eventId, type),
    onError: (err) => toast.push(extractApiError(err, 'Could not react'), 'error'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !user) return;
    sendMut.mutate(clean);
  };

  return (
    <Card padded={false} className="flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-[#10243A]">Live Fan Chat</h3>
          <p className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
            <ShieldCheck className="h-3 w-3 text-[#087F5B]" /> Moderated community
          </p>
        </div>
        {typeof viewers === 'number' && viewers > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EF] px-2.5 py-0.5 text-[11px] font-bold text-[#087F5B]">
            <Users className="h-3 w-3" /> {viewers}
          </span>
        )}
      </div>

      <div
        ref={listRef}
        className={`flex-1 overflow-y-auto px-4 py-3 space-y-2.5 ${compact ? 'max-h-72 min-h-48' : 'max-h-[420px] min-h-[260px]'}`}
      >
        {messages.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#64748B]">
            No messages yet. Kick off the conversation!
          </p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="rounded-xl bg-[#F5F7FA] px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10243A] text-[10px] font-bold text-white">
                    {m.userName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate text-xs font-bold text-[#10243A]">{m.userName}</span>
                  {m.userRole === 'admin' && (
                    <span className="rounded bg-[#087F5B] px-1 text-[9px] font-bold text-white">
                      ADMIN
                    </span>
                  )}
                </div>
                <span className="shrink-0 text-[10px] text-[#64748B]">
                  {new Date(m.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              {/* Plain text rendering ONLY — prevents XSS */}
              <p className="mt-1 text-sm text-[#10243A] break-words">{m.text}</p>
              <div className="mt-1.5 flex items-center gap-1.5">
                {user && (
                  <button
                    type="button"
                    onClick={() => reactMut.mutate({ eventId: m.id, type: 'heart' })}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#64748B] border border-[#E2E8F0] hover:text-[#E53935]"
                  >
                    <Heart className="h-2.5 w-2.5" /> {m.reactions?.heart || 0}
                  </button>
                )}
                {user && (
                  <button
                    type="button"
                    onClick={() => reactMut.mutate({ eventId: m.id, type: 'fire' })}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#64748B] border border-[#E2E8F0] hover:text-amber-600"
                  >
                    <Flame className="h-2.5 w-2.5" /> {m.reactions?.fire || 0}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Quick match reactions */}
      {user && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 no-scrollbar">
          {QUICK_REACTIONS.map((r) => (
            <button
              key={r.type}
              type="button"
              onClick={() => reactMut.mutate({ eventId: `match-${matchId}`, type: r.type })}
              className="shrink-0 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#10243A] hover:border-[#087F5B]"
            >
              {r.emoji} {r.label}
            </button>
          ))}
        </div>
      )}

      <div className="border-t border-[#E2E8F0] p-3 space-y-2">
        {sendMut.isPending && (
          <div role="status" className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-[#64748B]">
            Sending and checking moderation...
          </div>
        )}
        {feedback && !sendMut.isPending && (
          <div
            role="alert"
            className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold ${
              feedback.kind === 'rejected'
                ? 'border-red-200 bg-red-50 text-[#E53935]'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {feedback.message}
          </div>
        )}
        {user ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={300}
              placeholder="Say something about the match..."
              className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-2 text-sm text-[#10243A] focus:border-[#087F5B] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!text.trim() || sendMut.isPending}
              aria-label="Send message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#087F5B] text-white hover:bg-[#066347] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <p className="text-center text-xs text-[#64748B]">
            <Link to="/login" className="font-bold text-[#087F5B] hover:underline">
              Log in
            </Link>{' '}
            to join the live fan chat and post reactions.
          </p>
        )}
      </div>
    </Card>
  );
};
