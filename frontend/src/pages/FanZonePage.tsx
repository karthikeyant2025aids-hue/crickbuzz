import React, { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import type { ChatMessageDTO, WsServerEvent } from '@krikbuzz/shared';
import { chatService } from '../services/feature.services';
import { connectMatchSocket, type WsConnectionStatus } from '../services/websocket.service';
import { FanChatPanel } from '../components/chat/FanChatPanel';
import { ConnectionPill } from '../components/common/UI';

export const FanZonePage: React.FC = () => {
  const matchId = 'demo';
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [status, setStatus] = useState<WsConnectionStatus>('reconnecting');
  const [viewers, setViewers] = useState(0);

  useEffect(() => {
    void chatService.list(matchId, 80).then(setMessages).catch(() => undefined);
    const disconnect = connectMatchSocket(matchId, {
      onStatusChange: setStatus,
      onEvent: (evt: WsServerEvent) => {
        if (evt.type === 'chat') {
          setMessages((prev) => (prev.some((m) => m.id === evt.data.id) ? prev : [...prev, evt.data]));
        } else if (evt.type === 'chat_removed') {
          setMessages((prev) => prev.filter((m) => m.id !== evt.data.messageId));
        } else if (evt.type === 'reaction') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === evt.data.targetEventId ? { ...m, reactions: evt.data.counts } : m
            )
          );
        } else if (evt.type === 'match_status' && typeof evt.data.viewers === 'number') {
          setViewers(evt.data.viewers);
        }
      },
    });
    return disconnect;
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#10243A]">
            <MessageCircle className="h-6 w-6 text-[#087F5B]" /> Fan Zone
          </h1>
          <p className="text-sm text-[#64748B]">
            Real-time moderated chat room for the live Demo Match (Emerald Chargers vs Harbor Kings).
          </p>
        </div>
        <ConnectionPill status={status} />
      </div>
      <FanChatPanel matchId={matchId} messages={messages} viewers={viewers} />
    </div>
  );
};
