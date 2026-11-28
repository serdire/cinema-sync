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

      {/* JioHotstar Style Right Sidebar / Drawer Panel */}
      <div className="w-full h-full bg-[#121212]/95 backdrop-blur-2xl border-l border-white/10 flex flex-col text-white shadow-2xl relative select-none">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/40 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-[#E50914]/20 border border-[#E50914]/30 flex items-center justify-center text-[#E50914]">
              <MessageSquare className="w-3.5 h-3.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold tracking-tight text-white flex items-center gap-1.5">
                Watch Party Chat
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              </h3>
              <p className="text-[10px] text-neutral-400 truncate max-w-[170px]">{partnerNames}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition active:scale-95"
            title="Close Chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Message Stream */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 no-scrollbar select-text">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-neutral-500">
              <span className="text-2xl mb-1.5">🍿</span>
              <p className="text-xs font-medium text-neutral-400">Movie night chat is ready</p>
              <p className="text-[11px] text-neutral-600 mt-0.5">
                Type a message or tap an emoji to react while watching.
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
                    /* SENT BY ME (Right-aligned, warm Netflix red bubble) */
                    <div className="flex flex-col items-end max-w-[85%] gap-0.5">
                      <div className="flex items-center gap-1.5 px-1">
                        <span className="text-[9px] text-neutral-400">
                          {formatMessageTime(m.timestamp)}
                        </span>
                        <span className="text-[10px] font-semibold text-neutral-300">You</span>
                      </div>
                      <div className="rounded-2xl rounded-tr-xs bg-[#E50914] text-white px-3.5 py-2 text-xs leading-relaxed shadow-md break-words text-left">
                        {m.text}
                      </div>
                    </div>
                  ) : (
                    /* SENT BY PARTNER (Left-aligned, neutral bubble with avatar) */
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
                          <span
                            className={`text-[11px] font-bold truncate ${
                              m.userName.toLowerCase().includes('chai')
                                ? 'text-pink-300'
                                : 'text-sky-300'
                            }`}
                          >
                            {m.userName}
                          </span>
                          <span className="text-[9px] text-neutral-500 shrink-0">
                            {formatMessageTime(m.timestamp)}
                          </span>
                        </div>
                        <div className="rounded-2xl rounded-tl-xs bg-white/[0.12] border border-white/10 text-neutral-100 px-3.5 py-2 text-xs leading-relaxed shadow-sm break-words">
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
        <div className="px-3 py-1.5 border-t border-white/10 bg-black/40 flex items-center justify-between shrink-0">
          {QUICK_EMOJIS.map((emo) => (
            <button
              key={emo}
              type="button"
              onClick={() => onSendEmoji(emo)}
              className="w-8 h-8 rounded-full hover:bg-white/15 active:scale-90 flex items-center justify-center text-sm transition"
              title={`React ${emo}`}
            >
              {emo}
            </button>
          ))}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-white/10 bg-black/60 flex items-center gap-2 shrink-0"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Send a message..."
            className="flex-1 bg-white/[0.08] hover:bg-white/[0.12] focus:bg-white/[0.15] border border-white/15 rounded-full px-3.5 py-2 text-sm sm:text-xs text-white placeholder-neutral-400 outline-none focus:border-[#E50914]/50 transition shadow-inner"
          />
          <button
            type="submit"
            className="w-8 h-8 rounded-full bg-[#E50914] hover:bg-[#f40612] active:scale-95 flex items-center justify-center text-white transition shadow-md shrink-0"
            title="Send"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </>
  );
}
