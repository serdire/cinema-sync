import { FormEvent, useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import type { ChatMessage, EmojiBurst } from '@cinema-sync/shared';

const QUICK_EMOJIS = ['❤️', '😂', '🔥', '😮', '👏'];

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
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft);
    setDraft('');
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
    <div className="pointer-events-none relative w-80 flex flex-col items-end">
      {/* Floating emoji burst layer */}
      <div className="pointer-events-none absolute -top-36 right-2 w-36 h-40 overflow-visible">
        {emojis.map((b, i) => (
          <div
            key={b.id}
            style={{ right: `${(i % 4) * 26}px` }}
            className="animate-emoji-float absolute bottom-0 flex flex-col items-center"
          >
            <span className="text-3xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">{b.emoji}</span>
          </div>
        ))}
      </div>

      {/* Borderless translucent chat bubbles */}
      <div
        ref={listRef}
        className="w-full max-h-52 overflow-y-auto no-scrollbar flex flex-col gap-1.5 mb-2.5 px-1"
      >
        {messages.slice(-7).map((m) => (
          <div
            key={m.id}
            className="self-end max-w-[92%] rounded-2xl bg-black/45 backdrop-blur-md px-3.5 py-1.5 text-sm shadow-sm"
          >
            <span className="font-semibold text-white/95 mr-1.5">{m.userName}</span>
            <span className="text-white/85">{m.text}</span>
          </div>
        ))}
      </div>

      {/* Quick emoji bar + minimal translucent input */}
      <div className="pointer-events-auto w-full flex flex-col gap-1.5">
        <div className="flex items-center justify-end gap-1">
          {QUICK_EMOJIS.map((emo) => (
            <button
              key={emo}
              type="button"
              onClick={() => onSendEmoji(emo)}
              className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md flex items-center justify-center text-base transition active:scale-90"
            >
              {emo}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Whisper in chat..."
            className="flex-1 bg-black/55 hover:bg-black/70 focus:bg-black/80 backdrop-blur-md text-sm text-white placeholder-white/55 rounded-full px-4 py-2 outline-none transition"
          />
          <button
            type="submit"
            className="w-9 h-9 rounded-full bg-[#E50914]/90 hover:bg-[#E50914] flex items-center justify-center text-white transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
