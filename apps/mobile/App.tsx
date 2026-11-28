import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import { WebView } from 'react-native-webview';
import { io, Socket } from 'socket.io-client';

interface MediaItem {
  id: string;
  title: string;
  sourceType: 'mp4' | 'hls' | 'youtube';
  url: string;
  youtubeId?: string;
  posterUrl: string;
  durationSec: number;
  progressSec: number;
}

interface RoomUser {
  id: string;
  name: string;
  avatarInitials: string;
  online: boolean;
  inVoice: boolean;
  muted: boolean;
}

interface PlaybackState {
  isPlaying: boolean;
  currentTime: number;
  updatedBy: string;
}

interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  text: string;
}

interface RoomState {
  roomId: string;
  users: RoomUser[];
  activeMedia: MediaItem | null;
  playback: PlaybackState;
  continueWatching: MediaItem[];
  recentMessages: ChatMessage[];
}

const QUICK_EMOJIS = ['❤️', '😂', '🔥', '😮', '👏'];

export default function App() {
  const [userName, setUserName] = useState('');
  const [roomId, setRoomId] = useState('CINEMA-01');
  const [password, setPassword] = useState('');
  const [serverUrl, setServerUrl] = useState('https://cinema-sync-server.onrender.com');
  const [joined, setJoined] = useState(false);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastEmoji, setLastEmoji] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);

  const socketRef = useRef<Socket | null>(null);
  const videoRef = useRef<Video | null>(null);
  const suppressSyncRef = useRef(false);

  useEffect(() => {
    if (!joined) return;
    const socket = io(serverUrl.trim(), { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', { roomId: roomId.trim().toUpperCase(), userName: userName.trim(), password: password.trim() });
    });

    socket.on('room:auth_error', (err: { message?: string }) => {
      alert(err?.message || 'Incorrect room password');
      setJoined(false);
      socket.disconnect();
    });

    socket.on('room:state', (next: RoomState) => {
      setRoom(next);
      setMessages(next.recentMessages || []);
      setIsPlaying(next.playback.isPlaying);
    });

    socket.on('chat:message', (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-49), msg]);
    });

    socket.on('emoji:burst', (burst: { emoji: string; userName: string }) => {
      setLastEmoji(`${burst.emoji}  ${burst.userName}`);
      setTimeout(() => setLastEmoji(null), 2000);
    });

    socket.on(
      'sync:update',
      async ({ action, playback }: { action: string; playback: PlaybackState }) => {
        suppressSyncRef.current = true;
        if (videoRef.current) {
          const targetMs = Math.max(0, Math.floor(playback.currentTime * 1000));
          if (action === 'seek' || Math.abs(positionSec - playback.currentTime) > 0.4) {
            await videoRef.current.setPositionAsync(targetMs).catch(() => {});
          }
          if (action === 'play') {
            setIsPlaying(true);
            await videoRef.current.playAsync().catch(() => {});
          } else if (action === 'pause') {
            setIsPlaying(false);
            await videoRef.current.pauseAsync().catch(() => {});
          }
        }
        setTimeout(() => {
          suppressSyncRef.current = false;
        }, 250);
      }
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [joined, roomId, serverUrl, userName]);

  const sendCommand = (action: 'play' | 'pause' | 'seek', currentTime: number) => {
    if (!room) return;
    socketRef.current?.emit('sync:command', { roomId: room.roomId, action, currentTime });
  };

  const togglePlay = async () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      setIsPlaying(false);
      await videoRef.current.pauseAsync().catch(() => {});
      sendCommand('pause', positionSec);
    } else {
      setIsPlaying(true);
      await videoRef.current.playAsync().catch(() => {});
      sendCommand('play', positionSec);
    }
  };

  const seekBy = async (deltaSec: number) => {
    const next = Math.max(0, positionSec + deltaSec);
    setPositionSec(next);
    await videoRef.current?.setPositionAsync(Math.floor(next * 1000)).catch(() => {});
    sendCommand('seek', next);
  };

  const sendMessage = () => {
    if (!chatDraft.trim() || !room) return;
    socketRef.current?.emit('chat:send', { roomId: room.roomId, text: chatDraft.trim() });
    setChatDraft('');
  };

  const sendEmoji = (emoji: string) => {
    if (!room) return;
    socketRef.current?.emit('emoji:send', { roomId: room.roomId, emoji });
  };

  const loadMedia = (url: string, title?: string, posterUrl?: string) => {
    if (!room || !url.trim()) return;
    socketRef.current?.emit('media:load', { roomId: room.roomId, url: url.trim(), title, posterUrl });
    setUrlInput('');
  };

  if (!joined) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.joinCard}>
          <Text style={styles.brand}>CINEMA</Text>
          <Text style={styles.sub}>Private Watch Together (Android)</Text>

          <Text style={styles.label}>Your Name</Text>
          <TextInput
            value={userName}
            onChangeText={setUserName}
            placeholder="e.g. Alex"
            placeholderTextColor="#737373"
            style={styles.input}
          />

          <Text style={styles.label}>Room Code</Text>
          <TextInput
            value={roomId}
            onChangeText={(t) => setRoomId(t.toUpperCase())}
            placeholder="CINEMA-01"
            placeholderTextColor="#737373"
            style={styles.input}
          />

          <Text style={styles.label}>Room Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password..."
            placeholderTextColor="#737373"
            secureTextEntry
            style={styles.input}
          />

          <Text style={styles.label}>Server URL</Text>
          <TextInput
            value={serverUrl}
            onChangeText={setServerUrl}
            placeholder="http://192.168.1.5:4000"
            placeholderTextColor="#737373"
            autoCapitalize="none"
            style={styles.input}
          />

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              if (userName.trim() && roomId.trim()) setJoined(true);
            }}
          >
            <Text style={styles.primaryBtnText}>Enter Room</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!room) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <StatusBar style="light" />
        <Text style={styles.sub}>Connecting to {serverUrl}...</Text>
      </SafeAreaView>
    );
  }

  // Mobile Vertical Split-Screen Player (Video top-center, Chat & Emojis stacked below)
  if (room.activeMedia) {
    const media = room.activeMedia;
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.playerHeader}>
          <TouchableOpacity onPress={() => socketRef.current?.emit('media:close')}>
            <Text style={styles.backText}>← Lobby</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {media.title}
          </Text>
          <Text style={styles.onlinePill}>{room.users.length} live</Text>
        </View>

        <View style={styles.videoBox}>
          {media.sourceType === 'youtube' && media.youtubeId ? (
            <WebView
              source={{
                uri: `https://www.youtube.com/embed/${media.youtubeId}?playsinline=1&rel=0`,
              }}
              allowsFullscreenVideo
              mediaPlaybackRequiresUserAction={false}
              style={styles.video}
            />
          ) : (
            <Video
              ref={videoRef}
              source={{ uri: media.url }}
              style={styles.video}
              resizeMode={ResizeMode.CONTAIN}
              shouldPlay={room.playback.isPlaying}
              onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
                if (status.isLoaded && !suppressSyncRef.current) {
                  setPositionSec(status.positionMillis / 1000);
                  setIsPlaying(status.isPlaying);
                }
              }}
            />
          )}

          {lastEmoji && (
            <View style={styles.emojiToast}>
              <Text style={styles.emojiToastText}>{lastEmoji}</Text>
            </View>
          )}
        </View>

        {/* One-handed playback + emoji controls */}
        <View style={styles.controlsBar}>
          <TouchableOpacity style={styles.ctrlBtn} onPress={() => seekBy(-10)}>
            <Text style={styles.ctrlText}>-10s</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.playBtn} onPress={togglePlay}>
            <Text style={styles.playBtnText}>{isPlaying ? 'Pause' : 'Play'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ctrlBtn} onPress={() => seekBy(10)}>
            <Text style={styles.ctrlText}>+10s</Text>
          </TouchableOpacity>

          <View style={styles.emojiRow}>
            {QUICK_EMOJIS.map((emo) => (
              <TouchableOpacity key={emo} onPress={() => sendEmoji(emo)} style={styles.emojiBtn}>
                <Text style={{ fontSize: 18 }}>{emo}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Stacked Mobile Room Chat */}
        <KeyboardAvoidingView
          style={styles.chatContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <FlatList
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 12, gap: 8 }}
            renderItem={({ item }) => (
              <View style={styles.msgRow}>
                <Text style={styles.msgName}>{item.userName}: </Text>
                <Text style={styles.msgText}>{item.text}</Text>
              </View>
            )}
          />
          <View style={styles.chatInputRow}>
            <TextInput
              value={chatDraft}
              onChangeText={setChatDraft}
              placeholder="Message the room..."
              placeholderTextColor="#808080"
              style={styles.chatInput}
            />
            <TouchableOpacity style={styles.sendBtn} onPress={sendMessage}>
              <Text style={styles.primaryBtnText}>Send</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Mobile Home Lobby
  const hero = room.continueWatching[0];
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.topNav}>
          <Text style={styles.brand}>CINEMA</Text>
          <Text style={styles.onlinePill}>
            {room.roomId} · {room.users.length} online
          </Text>
        </View>

        {hero && (
          <View style={styles.heroCard}>
            <Image source={{ uri: hero.posterUrl }} style={styles.heroImg} />
            <View style={styles.heroOverlay}>
              <Text style={styles.heroTitle}>{hero.title}</Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => loadMedia(hero.url, hero.title, hero.posterUrl)}
              >
                <Text style={styles.primaryBtnText}>▶ Play Together</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.urlBox}>
          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            placeholder="Paste MP4, HLS (.m3u8), or YouTube link..."
            placeholderTextColor="#737373"
            autoCapitalize="none"
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
          />
          <TouchableOpacity style={styles.sendBtn} onPress={() => loadMedia(urlInput)}>
            <Text style={styles.primaryBtnText}>Go</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Continue Watching</Text>
        {room.continueWatching.map((item) => {
          const pct =
            item.durationSec > 0
              ? Math.min(100, Math.round((item.progressSec / item.durationSec) * 100))
              : 0;
          return (
            <TouchableOpacity
              key={item.id}
              style={styles.cwCard}
              onPress={() => loadMedia(item.url, item.title, item.posterUrl)}
            >
              <Image source={{ uri: item.posterUrl }} style={styles.cwImg} />
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.cwTitle}>{item.title}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#141414' },
  center: { alignItems: 'center', justifyContent: 'center' },
  joinCard: { margin: 20, marginTop: 60, padding: 24, backgroundColor: '#000', borderRadius: 16 },
  brand: { color: '#E50914', fontSize: 26, fontWeight: '900', letterSpacing: 1 },
  sub: { color: '#a3a3a3', fontSize: 13, marginBottom: 20 },
  label: { color: '#a3a3a3', fontSize: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#1f1f1f',
    color: '#fff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: '#E50914',
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  onlinePill: {
    color: '#4ade80',
    backgroundColor: '#1f1f1f',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    fontSize: 12,
    fontWeight: '600',
  },
  heroCard: { marginHorizontal: 16, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' },
  heroImg: { width: '100%', height: 220 },
  heroOverlay: { padding: 16, backgroundColor: '#1a1a1a' },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 12 },
  urlBox: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 16 },
  sectionTitle: { color: '#fff', fontSize: 18, fontWeight: '700', margin: 16, marginBottom: 10 },
  cwCard: { marginHorizontal: 16, marginBottom: 14, backgroundColor: '#1f1f1f', borderRadius: 10, overflow: 'hidden' },
  cwImg: { width: '100%', height: 150 },
  progressTrack: { height: 4, backgroundColor: '#404040' },
  progressFill: { height: 4, backgroundColor: '#E50914' },
  cwTitle: { color: '#fff', fontWeight: '600', padding: 12, fontSize: 14 },
  playerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#000',
  },
  backText: { color: '#E50914', fontWeight: '700', fontSize: 14 },
  headerTitle: { color: '#fff', fontWeight: '600', fontSize: 14, flex: 1, marginHorizontal: 10 },
  videoBox: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', position: 'relative' },
  video: { width: '100%', height: '100%' },
  emojiToast: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    backgroundColor: 'rgba(0,0,0,0.75)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  emojiToastText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#262626',
  },
  ctrlBtn: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#2a2a2a', borderRadius: 8 },
  ctrlText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  playBtn: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#E50914', borderRadius: 8 },
  playBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  emojiRow: { flexDirection: 'row', gap: 4 },
  emojiBtn: { padding: 4 },
  chatContainer: { flex: 1, backgroundColor: '#141414' },
  msgRow: { flexDirection: 'row', flexWrap: 'wrap' },
  msgName: { color: '#fff', fontWeight: '700', fontSize: 13 },
  msgText: { color: '#d4d4d4', fontSize: 13 },
  chatInputRow: {
    flexDirection: 'row',
    padding: 10,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#262626',
    backgroundColor: '#141414',
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#262626',
    color: '#fff',
    borderRadius: 99,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    backgroundColor: '#E50914',
    paddingHorizontal: 16,
    borderRadius: 99,
    justifyContent: 'center',
  },
});
