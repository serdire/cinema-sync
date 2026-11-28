import { FormEvent, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage, EmojiBurst } from '@cinema-sync/shared';

const QUICK_EMOJIS = ['❤️', '😂', '🔥', '😮', '👏', '🍿'];

interface FloatingChatProps {
  messages: ChatMessage[];
  emojis: EmojiBurst[];
  onSendMessage: (text: string) => void;
  onSendEmoji: (emoji: string) => void;
  mode: 'overlay' | 'stacked';
}

export function FloatingChat({
  messages,
  emojis,
  onSendMessage,
  onSendEmoji,
  mode,
}: FloatingChatProps) {
  const [draft, setDraft] = useState('');
  const [isOpen, setIsOpen] = useState(true);
  const [hasUnread, setHasUnread] = useState(false);
  const prevMsgCountRef = useRef(messages.length);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
    if (!isOpen && messages.length > prevMsgCountRef.current) {
      setHasUnread(true);
    }
    prevMsgCountRef.current = messages.length;
  }, [messages, isOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft);
    setDraft('');
  };

  const toggleOpen = () => {
    setIsOpen(!isOpen);
    if (!isOpen) setHasUnread(false);
  };

  if (mode === 'stacked') {
    return (
      <div className="flex flex-col flex-1 min-h-0 bg-[#141414] border-t border-white/10">
        <div className="flex items-center justify-between px-4 py-2 border-b border-white/10">
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Room Chat
          </span>
          <div className="flex items-center gap-1.5">
            {QUICK_EMOJIS.map((emo) => (
              <button
                key={emo}
                type="button"
                onClick={() => onSendEmoji(emo)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 active:scale-95 flex items-center justify-center text-base transition"
              >
                {emo}
              </button>
            ))}
          </div>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {messages.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center mt-6">
              Say something or tap a reaction while watching together.
            </p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="text-sm leading-snug">
                <span className="font-semibold text-white mr-1.5">{m.userName}</span>
                <span className="text-neutral-300">{m.text}</span>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-3 border-t border-white/10 flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message the room..."
            className="flex-1 bg-white/10 text-sm text-white placeholder-neutral-400 rounded-full px-4 py-2.5 outline-none focus:ring-1 focus:ring-[#E50914]"
          />
          <button
            type="submit"
            className="w-10 h-10 rounded-full bg-[#E50914] hover:bg-[#f40612] flex items-center justify-center text-white transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      {/* Fullscreen Floating Emoji Burst Layer */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-40">
        {emojis.map((b, i) => (
          <div
            key={b.id}
            style={{
              right: `${24 + ((i * 47) % 220)}px`,
              bottom: '90px',
            }}
            className="animate-emoji-float absolute flex flex-col items-center"
          >
            <span className="text-4xl drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">{b.emoji}</span>
          </div>
        ))}
      </div>

      {/* Floating Chat Panel & Reaction Bar */}
      <div className="pointer-events-none relative w-80 max-w-[calc(100vw-32px)] flex flex-col items-end">
        {/* Chat message bubbles (visible when open) */}
        {isOpen && (
          <div
            ref={listRef}
            className="w-full max-h-48 overflow-y-auto no-scrollbar flex flex-col gap-1.5 mb-2 px-1 pointer-events-auto"
          >
            {messages.slice(-7).map((m) => (
              <div
                key={m.id}
                className="self-end max-w-[90%] rounded-2xl bg-black/60 backdrop-blur-md border border-white/10 px-3.5 py-1.5 text-xs text-white shadow-lg animate-fadeIn"
              >
                <span className="font-semibold text-rose-300 mr-1.5">{m.userName}</span>
                <span className="text-neutral-200">{m.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* Input box (visible when open) */}
        {isOpen && (
          <div className="pointer-events-auto w-full mb-2 animate-fadeIn">
            <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Whisper something..."
                className="flex-1 bg-black/70 hover:bg-black/85 focus:bg-black/90 backdrop-blur-md border border-white/15 text-xs text-white placeholder-white/50 rounded-full px-3.5 py-2 outline-none focus:border-rose-500/60 transition shadow-lg"
              />
              <button
                type="submit"
                className="w-8 h-8 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center text-white transition active:scale-95 shadow-md flex-shrink-0"
                title="Send"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* Quick Reaction Bar & Chat Toggle Button */}
        <div className="pointer-events-auto flex items-center gap-1 bg-black/75 backdrop-blur-md border border-white/15 px-2 py-1 rounded-full shadow-2xl">
          {/* Chat toggle button */}
          <button
            type="button"
            onClick={toggleOpen}
            className={`relative p-1.5 rounded-full transition active:scale-90 ${
              isOpen
                ? 'bg-white/20 text-white'
                : 'bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white'
            }`}
            title={isOpen ? 'Hide chat' : 'Open chat'}
          >
            {isOpen ? <X className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
            {hasUnread && !isOpen && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-black animate-pulse" />
            )}
          </button>

          <div className="w-px h-3.5 bg-white/20 mx-0.5" />

          {/* Emojis */}
          {QUICK_EMOJIS.map((emo) => (
            <button
              key={emo}
              type="button"
              onClick={() => onSendEmoji(emo)}
              className="w-7 h-7 rounded-full hover:bg-white/20 active:scale-90 flex items-center justify-center text-sm transition"
              title={`React ${emo}`}
            >
              {emo}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
