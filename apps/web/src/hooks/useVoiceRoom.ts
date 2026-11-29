import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface UseVoiceRoomOptions {
  socket: Socket | null;
  roomId: string;
}

export function useVoiceRoom({ socket, roomId }: UseVoiceRoomOptions) {
  const [inVoice, setInVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPeerSpeaking, setIsPeerSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const peerAnalyserRef = useRef<AnalyserNode | null>(null);

  const cleanupPeer = useCallback((peerId: string) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      pc.close();
      peersRef.current.delete(peerId);
    }
    const audio = audioElsRef.current.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      audioElsRef.current.delete(peerId);
    }
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string) => {
      cleanupPeer(peerId);
      const pc = new RTCPeerConnection(ICE_SERVERS);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('webrtc:signal', {
            roomId,
            targetUserId: peerId,
            type: 'ice-candidate',
            data: event.candidate,
          });
        }
      };

      pc.ontrack = (event) => {
        let audio = audioElsRef.current.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.setAttribute('playsinline', 'true');
          audio.muted = speakerMuted;
          document.body.appendChild(audio);
          audioElsRef.current.set(peerId, audio);
        }
        audio.srcObject = event.streams[0];

        try {
          if (audioContextRef.current && event.streams[0]) {
            const peerSrc = audioContextRef.current.createMediaStreamSource(event.streams[0]);
            const peerAnalyser = audioContextRef.current.createAnalyser();
            peerAnalyser.fftSize = 256;
            peerSrc.connect(peerAnalyser);
            peerAnalyserRef.current = peerAnalyser;
          }
        } catch {}
      };

      peersRef.current.set(peerId, pc);
      return pc;
    },
    [cleanupPeer, roomId, socket, speakerMuted]
  );

  const joinVoice = useCallback(async () => {
    if (!socket) return;
    setVoiceError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStreamRef.current = stream;

      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioContextRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          analyserRef.current = analyser;
        }
      } catch {}

      setInVoice(true);
      setMuted(false);
      socket.emit('voice:state', { inVoice: true, muted: false });
    } catch {
      setVoiceError('Microphone access denied or unavailable (HTTPS/localhost required).');
      window.setTimeout(() => {
        setVoiceError(null);
      }, 6000);
    }
  }, [socket]);

  const leaveVoice = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    try {
      audioContextRef.current?.close();
    } catch {}
    audioContextRef.current = null;
    analyserRef.current = null;
    peerAnalyserRef.current = null;
    Array.from(peersRef.current.keys()).forEach(cleanupPeer);
    setInVoice(false);
    setMuted(false);
    setIsSpeaking(false);
    setIsPeerSpeaking(false);
    socket?.emit('voice:state', { inVoice: false, muted: false });
  }, [cleanupPeer, socket]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current || !inVoice) return;
    const nextMuted = !muted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMuted(nextMuted);
    if (nextMuted) setIsSpeaking(false);
    socket?.emit('voice:state', { inVoice: true, muted: nextMuted });
  }, [inVoice, muted, socket]);

  const setMutedState = useCallback(
    (nextMuted: boolean) => {
      if (!localStreamRef.current || !inVoice) return;
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
      setMuted(nextMuted);
      if (nextMuted) setIsSpeaking(false);
      socket?.emit('voice:state', { inVoice: true, muted: nextMuted });
    },
    [inVoice, socket]
  );

  const toggleSpeakerMute = useCallback(() => {
    const next = !speakerMuted;
    setSpeakerMuted(next);
    audioElsRef.current.forEach((el) => {
      el.muted = next;
    });
  }, [speakerMuted]);

  // Audio level monitoring loop for BGMI-style speaking pulse
  useEffect(() => {
    if (!inVoice) return;
    const interval = window.setInterval(() => {
      // Local mic level
      if (analyserRef.current && !muted) {
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(data);
        const sum = data.reduce((a, b) => a + b, 0);
        const avg = sum / (data.length || 1);
        setIsSpeaking(avg > 14);
      } else {
        setIsSpeaking(false);
      }

      // Peer mic level
      if (peerAnalyserRef.current && !speakerMuted) {
        const pdata = new Uint8Array(peerAnalyserRef.current.frequencyBinCount);
        peerAnalyserRef.current.getByteFrequencyData(pdata);
        const psum = pdata.reduce((a, b) => a + b, 0);
        const pavg = psum / (pdata.length || 1);
        setIsPeerSpeaking(pavg > 14);
      } else {
        setIsPeerSpeaking(false);
      }
    }, 150);

    return () => window.clearInterval(interval);
  }, [inVoice, muted, speakerMuted]);

  useEffect(() => {
    if (!socket) return;

    const handlePeerJoined = async ({ peerId }: { peerId: string }) => {
      if (!localStreamRef.current) return;
      const pc = createPeerConnection(peerId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('webrtc:signal', {
        roomId,
        targetUserId: peerId,
        type: 'offer',
        data: offer,
      });
    };

    const handlePeerLeft = ({ peerId }: { peerId: string }) => {
      cleanupPeer(peerId);
    };

    const handleSignal = async (payload: {
      fromUserId: string;
      type: 'offer' | 'answer' | 'ice-candidate';
      data: unknown;
    }) => {
      const { fromUserId, type, data } = payload;
      if (!localStreamRef.current) return;

      if (type === 'offer') {
        const pc = createPeerConnection(fromUserId);
        await pc.setRemoteDescription(new RTCSessionDescription(data as RTCSessionDescriptionInit));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:signal', {
          roomId,
          targetUserId: fromUserId,
          type: 'answer',
          data: answer,
        });
      } else if (type === 'answer') {
        const pc = peersRef.current.get(fromUserId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(data as RTCSessionDescriptionInit));
        }
      } else if (type === 'ice-candidate') {
        const pc = peersRef.current.get(fromUserId);
        if (pc && data) {
          await pc.addIceCandidate(new RTCIceCandidate(data as RTCIceCandidateInit));
        }
      }
    };

    socket.on('voice:peer-joined', handlePeerJoined);
    socket.on('voice:peer-left', handlePeerLeft);
    socket.on('webrtc:signal', handleSignal);

    return () => {
      socket.off('voice:peer-joined', handlePeerJoined);
      socket.off('voice:peer-left', handlePeerLeft);
      socket.off('webrtc:signal', handleSignal);
    };
  }, [cleanupPeer, createPeerConnection, roomId, socket]);

  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      Array.from(peersRef.current.keys()).forEach(cleanupPeer);
    };
  }, [cleanupPeer]);

  return {
    inVoice,
    muted,
    speakerMuted,
    isSpeaking,
    isPeerSpeaking,
    voiceError,
    joinVoice,
    leaveVoice,
    toggleMute,
    setMutedState,
    toggleSpeakerMute,
  };
}
