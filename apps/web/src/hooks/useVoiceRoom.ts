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
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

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
          document.body.appendChild(audio);
          audioElsRef.current.set(peerId, audio);
        }
        audio.srcObject = event.streams[0];
      };

      peersRef.current.set(peerId, pc);
      return pc;
    },
    [cleanupPeer, roomId, socket]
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
      setInVoice(true);
      setMuted(false);
      socket.emit('voice:state', { inVoice: true, muted: false });
    } catch {
      setVoiceError('Microphone access denied or unavailable (HTTPS/localhost required).');
    }
  }, [socket]);

  const leaveVoice = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    Array.from(peersRef.current.keys()).forEach(cleanupPeer);
    setInVoice(false);
    setMuted(false);
    socket?.emit('voice:state', { inVoice: false, muted: false });
  }, [cleanupPeer, socket]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current || !inVoice) return;
    const nextMuted = !muted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMuted(nextMuted);
    socket?.emit('voice:state', { inVoice: true, muted: nextMuted });
  }, [inVoice, muted, socket]);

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

  return { inVoice, muted, voiceError, joinVoice, leaveVoice, toggleMute };
}
