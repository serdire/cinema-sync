import { FormEvent, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage, EmojiBurst, RoomUser } from '@cinema-sync/shared';
import { NetflixAvatar } from './NetflixAvatar';

export const QUICK_EMOJIS = ['❤️', '😂', '🔥', '😮', '👏', '🍿'];

interface FloatingChatProps {
  messages: ChatMessage[];
  emojis: EmojiBurst[];
  users: RoomUser[];
  currentUser?: string;
  onSendMessage: (text: string) => void;
  onSendEmoji: (emoji: string) => void;
  onClose: () => void;
}

function formatMessageTime(ts: number): string {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function FloatingChat({
  messages,
  emojis,
  users,
  currentUser = '',
  onSendMessage,
  onSendEmoji,
  onClose,
}: FloatingChatProps) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft.trim());
    setDraft('');
  };

  const partnerNames = users.length > 1 ? 'Both in watch party' : `${users[0]?.name || '1 viewer'} connected`;

  return (
    <>
      {/* Fullscreen Floating Emoji Reaction Burst Layer */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-50">
        {emojis.map((b, i) => (
          <div
            key={b.id}
            style={{
              right: `${40 + ((i * 43) % 260)}px`,
              bottom: '90px',
            }}
            className="animate-emoji-float absolute flex flex-col items-center"
          >
            <span className="text-4xl drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">{b.emoji}</span>
          </div>
        ))}
      </div>

      {/* Cinema Right Sidebar / Drawer Panel */}
      <div className="w-full h-full bg-[#131418] border-l border-white/[0.08] flex flex-col text-[#f0f1f4] relative select-none font-sans">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] bg-[#090a0d]/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#1a1b21] border border-white/[0.08] flex items-center justify-center text-[#e50914]">
              <MessageSquare className="w-3.5 h-3.5 stroke-[1.5]" />
            </div>
            <div>
              <h3 className="text-xs font-medium tracking-tight text-[#f0f1f4] flex items-center gap-1.5">
                Screening Chat
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              </h3>
              <p className="text-[10px] font-mono text-[#6b7080] truncate max-w-[170px]">{partnerNames}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6b7080] hover:text-[#f0f1f4] hover:bg-white/[0.06] transition-colors"
            title="Close Chat"
          >
            <X className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>

        {/* Message Stream */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 no-scrollbar select-text">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-[#6b7080]">
              <div className="w-8 h-8 rounded-lg bg-[#1a1b21] border border-white/[0.08] flex items-center justify-center mb-2 text-[#9ba0ad]">
                <MessageSquare className="w-4 h-4 stroke-[1.5]" />
              </div>
              <p className="text-xs font-medium text-[#9ba0ad]">Chat is ready</p>
              <p className="text-[11px] font-mono text-[#6b7080] mt-0.5">
                Send messages or reactions during playback
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isMe =
                currentUser &&
                m.userName.toLowerCase().trim() === currentUser.toLowerCase().trim();

              return (
                <div
                  key={m.id}
                  className={`flex flex-col animate-fadeIn ${
                    isMe ? 'items-end' : 'items-start'
                  }`}
                >
                  {isMe ? (
                    /* SENT BY ME */
                    <div className="flex flex-col items-end max-w-[85%] gap-0.5">
                      <div className="flex items-center gap-1.5 px-1 font-mono text-[9px] text-[#6b7080]">
                        <span>{formatMessageTime(m.timestamp)}</span>
                        <span className="text-[#9ba0ad]">You</span>
                      </div>
                      <div className="rounded-xl bg-[#1e2027] border border-white/[0.08] text-[#f0f1f4] px-3.5 py-2 text-xs leading-relaxed break-words text-left">
                        {m.text}
                      </div>
                    </div>
                  ) : (
                    /* SENT BY PARTNER */
                    <div className="flex items-start gap-2 max-w-[90%]">
                      <NetflixAvatar
                        name={m.userName}
                        isOnline={true}
                        size="xs"
                        showSleepAnimation={false}
                        className="mt-1 shrink-0"
                      />
                      <div className="flex flex-col min-w-0 gap-0.5">
                        <div className="flex items-baseline gap-2 px-1">
                          <span className="text-[11px] font-medium text-[#9ba0ad] truncate">
                            {m.userName}
                          </span>
                          <span className="font-mono text-[9px] text-[#6b7080] shrink-0">
                            {formatMessageTime(m.timestamp)}
                          </span>
                        </div>
                        <div className="rounded-xl bg-[#1a1b21] border border-white/[0.08] text-[#f0f1f4] px-3.5 py-2 text-xs leading-relaxed break-words">
                          {m.text}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Quick Reaction Row */}
        <div className="px-3 py-2 border-t border-white/[0.08] bg-[#090a0d]/40 flex items-center justify-between shrink-0">
          {QUICK_EMOJIS.map((emo) => (
            <button
              key={emo}
              type="button"
              onClick={() => onSendEmoji(emo)}
              className="w-8 h-8 rounded-lg hover:bg-white/[0.08] active:scale-95 flex items-center justify-center text-sm transition-colors"
              title={`React ${emo}`}
            >
              {emo}
            </button>
          ))}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-white/[0.08] bg-[#090a0d]/60 flex items-center gap-2 shrink-0"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 bg-[#1a1b21] border border-white/[0.08] focus:border-white/20 rounded-lg px-3.5 py-2 text-xs text-[#f0f1f4] placeholder-[#6b7080] outline-none transition-colors"
          />
          <button
            type="submit"
            className="w-8 h-8 rounded-lg bg-[#e50914] hover:bg-[#d80812] flex items-center justify-center text-white transition-colors shrink-0"
            title="Send"
          >
            <Send className="w-3.5 h-3.5 stroke-[1.5]" />
          </button>
        </form>
      </div>
    </>
  );
}
