// Vraie visio LiveKit. Ce fichier n'est chargé que dans l'app de test EAS (jamais dans Expo Go).
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AudioSession,
  LiveKitRoom,
  VideoTrack,
  isTrackReference,
  useLocalParticipant,
  useRemoteParticipants,
  useRoomContext,
  useTracks,
} from '@livekit/react-native';
import { LocalVideoTrack, Track } from 'livekit-client';
import { errorMessage, fetchVideoToken } from '../lib/api';
import { Avatar, Btn, C, fmtTime } from '../ui';
import { Ctrl, VideoCallProps, callStyles as s } from '../VideoCall';

type Props = VideoCallProps & { requestId: string };

export function LiveCall(props: Props) {
  const [conn, setConn] = useState<{ token: string; url: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    AudioSession.startAudioSession();
    return () => {
      AudioSession.stopAudioSession();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    setErr(null);
    setConn(null);
    fetchVideoToken(props.requestId)
      .then((c) => alive && setConn(c))
      .catch((e) => alive && setErr(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [props.requestId, tries]);

  if (err) {
    return (
      <View style={[s.root, st.center]}>
        <Text style={st.errTitle}>Visio impossible</Text>
        <Text style={st.errText}>{err}</Text>
        <Btn label="Réessayer" onPress={() => setTries((t) => t + 1)} style={{ alignSelf: 'stretch', marginHorizontal: 32 }} />
        <Pressable onPress={() => props.onHangUp(0)} style={{ padding: 16 }}>
          <Text style={{ color: '#CBD5E1', fontWeight: '600' }}>Quitter</Text>
        </Pressable>
      </View>
    );
  }
  if (!conn) {
    return (
      <View style={[s.root, st.center]}>
        <ActivityIndicator color="#fff" size="large" />
        <Text style={st.waitText}>Connexion à la visio…</Text>
      </View>
    );
  }
  return (
    <LiveKitRoom
      serverUrl={conn.url}
      token={conn.token}
      connect
      audio
      video={{ facingMode: props.defaultFacing === 'back' ? 'environment' : 'user' }}
      options={{ adaptiveStream: { pixelDensity: 'screen' } }}
      onError={(e) => setErr(errorMessage(e))}
    >
      <Stage {...props} />
    </LiveKitRoom>
  );
}

function Stage({ side, remoteName, remoteSubtitle, remotePhoto, remoteColor = C.accent, defaultFacing, banner, onHangUp }: Props) {
  const insets = useSafeAreaInsets();
  const room = useRoomContext();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const remotes = useRemoteParticipants();
  const tracks = useTracks([Track.Source.Camera]);
  const local = tracks.find((t) => t.participant.isLocal && isTrackReference(t));
  const remote = tracks.find((t) => !t.participant.isLocal && isTrackReference(t));
  const [facing, setFacing] = useState<'back' | 'front'>(defaultFacing);
  const [sec, setSec] = useState(0);
  const connected = remotes.length > 0;

  // Le chronomètre démarre quand l'interlocuteur est là.
  useEffect(() => {
    if (!connected) return;
    const t = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [connected]);

  // Client : sa propre caméra en grand (ce qu'il filme). Expert : la caméra du client en grand.
  const main = side === 'client' ? local : remote;
  const pip = side === 'client' ? remote : local;
  const mainIsLocal = side === 'client';

  const flip = async () => {
    const next = facing === 'back' ? 'front' : 'back';
    const track = localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined;
    await track?.restartTrack({ facingMode: next === 'back' ? 'environment' : 'user' });
    setFacing(next);
  };

  const hangUp = async () => {
    await room.disconnect();
    onHangUp(sec);
  };

  return (
    <View style={s.root}>
      {main && isTrackReference(main) ? (
        <VideoTrack trackRef={main} style={StyleSheet.absoluteFill as any} objectFit="cover" mirror={mainIsLocal && facing === 'front'} />
      ) : (
        <View style={[StyleSheet.absoluteFill, s.noCam]}>
          {mainIsLocal ? <Text style={s.noCamText}>Caméra coupée</Text> : <RemotePlaceholder name={remoteName} photo={remotePhoto} color={remoteColor} big connected={connected} />}
        </View>
      )}

      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <View style={s.timer}>
          <View style={[s.dot, !connected && { backgroundColor: '#FBBF24' }]} />
          <Text style={s.timerText}>{connected ? `${fmtTime(sec)} / 15:00` : `En attente de ${remoteName}…`}</Text>
        </View>
        {banner && connected ? <Text style={s.banner}>{banner}</Text> : null}
      </View>

      <View style={[s.pip, { top: insets.top + 60, overflow: 'hidden' }]}>
        {pip && isTrackReference(pip) ? (
          <VideoTrack trackRef={pip} style={StyleSheet.absoluteFill as any} objectFit="cover" mirror={!mainIsLocal && facing === 'front'} zOrder={1} />
        ) : mainIsLocal ? (
          <RemotePlaceholder name={remoteName} subtitle={remoteSubtitle} photo={remotePhoto} color={remoteColor} connected={connected} />
        ) : (
          <Text style={s.pipSub}>Votre caméra est coupée</Text>
        )}
      </View>

      <View style={[s.bar, { paddingBottom: insets.bottom + 16 }]}>
        <Ctrl label={isMicrophoneEnabled ? '🎙️' : '🔇'} sub="Micro" onPress={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)} off={!isMicrophoneEnabled} />
        <Ctrl label={isCameraEnabled ? '📷' : '🚫'} sub="Caméra" onPress={() => localParticipant.setCameraEnabled(!isCameraEnabled)} off={!isCameraEnabled} />
        <Ctrl label="🔄" sub="Retourner" onPress={flip} />
        <Pressable style={s.hang} onPress={hangUp} accessibilityLabel="Raccrocher">
          <Text style={{ fontSize: 24 }}>📞</Text>
        </Pressable>
      </View>
    </View>
  );
}

function RemotePlaceholder({ name, subtitle, photo, color, big, connected }: { name: string; subtitle?: string; photo?: string; color: string; big?: boolean; connected: boolean }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Avatar initial={name[0] ?? '?'} size={big ? 96 : 52} color={color} uri={photo} />
      <Text style={[s.pipName, big && { fontSize: 18 }]}>{name}</Text>
      {subtitle ? <Text style={s.pipSub}>{subtitle}</Text> : null}
      <Text style={[s.sim, { color: connected ? '#86EFAC' : '#FBBF24' }]}>{connected ? 'caméra coupée' : 'pas encore connecté'}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  waitText: { color: '#CBD5E1', marginTop: 12, fontSize: 15 },
  errTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  errText: { color: '#CBD5E1', fontSize: 15, textAlign: 'center', marginBottom: 20 },
});
