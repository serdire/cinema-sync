import { MediaSourceType } from './types';

export interface ParsedMediaUrl {
  sourceType: MediaSourceType;
  normalizedUrl: string;
  youtubeId?: string;
  imdbId?: string;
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

export function extractVidCoreDetails(rawUrl: string): {
  type: 'movie' | 'tv';
  id: string;
  season?: string;
  episode?: string;
  embedUrl: string;
} | null {
  const trimmed = rawUrl.trim();

  // 1. Direct raw IMDb ID: e.g. "tt12042730"
  const rawImdbMatch = trimmed.match(/^(tt\d{7,10})$/i);
  if (rawImdbMatch) {
    const id = rawImdbMatch[1].toLowerCase();
    return {
      type: 'movie',
      id,
      embedUrl: `https://vidcore.io/movie/${id}?theme=E50914&autoPlay=true`,
    };
  }

  // 2. IMDb URL: e.g. https://www.imdb.com/title/tt12042730/...
  const imdbUrlMatch = trimmed.match(/(?:imdb\.com\/title\/)(tt\d{7,10})/i);
  if (imdbUrlMatch) {
    const id = imdbUrlMatch[1].toLowerCase();
    return {
      type: 'movie',
      id,
      embedUrl: `https://vidcore.io/movie/${id}?theme=E50914&autoPlay=true`,
    };
  }

  // 3. VidCore TV: e.g. https://vidcore.io/tv/id/season/episode
  const vidCoreTvMatch = trimmed.match(/vidcore\.(?:io|org|net)\/tv\/([a-zA-Z0-9_\-]+)\/(\d+)\/(\d+)/i);
  if (vidCoreTvMatch) {
    const [, id, season, episode] = vidCoreTvMatch;
    return {
      type: 'tv',
      id,
      season,
      episode,
      embedUrl: `https://vidcore.io/tv/${id}/${season}/${episode}?theme=E50914&autoPlay=true`,
    };
  }

  // 4. VidCore Movie: e.g. https://vidcore.io/movie/id
  const vidCoreMovieMatch = trimmed.match(/vidcore\.(?:io|org|net)\/movie\/([a-zA-Z0-9_\-]+)/i);
  if (vidCoreMovieMatch) {
    const id = vidCoreMovieMatch[1];
    return {
      type: 'movie',
      id,
      embedUrl: `https://vidcore.io/movie/${id}?theme=E50914&autoPlay=true`,
    };
  }

  // 5. TMDB URL: e.g. https://www.themoviedb.org/movie/687163
  const tmdbMovieMatch = trimmed.match(/themoviedb\.org\/movie\/(\d+)/i);
  if (tmdbMovieMatch) {
    const id = tmdbMovieMatch[1];
    return {
      type: 'movie',
      id,
      embedUrl: `https://vidcore.io/movie/${id}?theme=E50914&autoPlay=true`,
    };
  }

  return null;
}

export function parseMediaUrl(rawUrl: string, customTitle?: string): ParsedMediaUrl {
  const trimmed = rawUrl.trim();

  // Check VidCore / IMDb first
  const vidcore = extractVidCoreDetails(trimmed);
  if (vidcore) {
    const title =
      customTitle?.trim() ||
      (vidcore.type === 'tv'
        ? `TV Series (${vidcore.id.toUpperCase()} S${vidcore.season}E${vidcore.episode})`
        : `Cinema Feature (${vidcore.id.toUpperCase()})`);

    return {
      sourceType: 'vidcore',
      normalizedUrl: vidcore.embedUrl,
      imdbId: vidcore.id,
      suggestedTitle: title,
      defaultPoster: DEFAULT_CINEMA_POSTER,
    };
  }

  // Check YouTube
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

  // Validate protocol for direct streams (only allow http and https)
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return {
        sourceType: 'mp4',
        normalizedUrl: '',
        suggestedTitle: 'Unsupported Media URL',
        defaultPoster: DEFAULT_CINEMA_POSTER,
      };
    }
  } catch {
    return {
      sourceType: 'mp4',
      normalizedUrl: '',
      suggestedTitle: 'Invalid Media URL',
      defaultPoster: DEFAULT_CINEMA_POSTER,
    };
  }

  // Standard direct MP4 / HLS streams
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
