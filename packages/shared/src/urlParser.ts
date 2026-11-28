import { MediaSourceType } from './types';

export interface ParsedMediaUrl {
  sourceType: MediaSourceType;
  normalizedUrl: string;
  youtubeId?: string;
  suggestedTitle: string;
  defaultPoster: string;
}

const DEFAULT_CINEMA_POSTER =
  'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1280&q=80';

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && id.length >= 11 ? id.slice(0, 11) : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && v.length >= 11) return v.slice(0, 11);

      const parts = parsed.pathname.split('/').filter(Boolean);
      if (
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') &&
        parts[1] &&
        parts[1].length >= 11
      ) {
        return parts[1].slice(0, 11);
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function parseMediaUrl(rawUrl: string, customTitle?: string): ParsedMediaUrl {
  const trimmed = rawUrl.trim();
  const ytId = extractYouTubeId(trimmed);

  if (ytId) {
    return {
      sourceType: 'youtube',
      normalizedUrl: `https://www.youtube.com/watch?v=${ytId}`,
      youtubeId: ytId,
      suggestedTitle: customTitle?.trim() || `YouTube Feature (${ytId})`,
      defaultPoster: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
    };
  }

  const lower = trimmed.toLowerCase();
  const isHls = lower.includes('.m3u8');

  let filenameTitle = 'Private Screening';
  try {
    const u = new URL(trimmed);
    const lastSeg = u.pathname.split('/').filter(Boolean).pop();
    if (lastSeg) {
      filenameTitle = decodeURIComponent(lastSeg)
        .replace(/\.(mp4|m3u8|webm|mov|mkv)$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim();
    }
  } catch {
    // fallback title
  }

  return {
    sourceType: isHls ? 'hls' : 'mp4',
    normalizedUrl: trimmed,
    suggestedTitle: customTitle?.trim() || filenameTitle || 'Private Screening',
    defaultPoster: DEFAULT_CINEMA_POSTER,
  };
}
