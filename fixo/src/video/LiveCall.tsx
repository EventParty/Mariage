// Vraie visio LiveKit. Ce fichier n'est chargé que dans l'app de test EAS (jamais dans Expo Go).
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  AudioSession,
  LiveKitRoom,
  VideoTrack,
  isTrackReference,
  useConnectionState,
  useLocalParticipant,
  useRemoteParticipants,
  useRoomContext,
  useTracks,
} from '@livekit/react-native';
import { ConnectionState, LocalVideoTrack, Track } from 'livekit-client';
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

/** Délai avant de proposer une solution de secours quand l'interlocuteur ne revient pas. */
const DROP_GRACE_SECONDS = 120;
const isDialable = (p?: string) => !!p && /\d{2}.*\d{2}/.test(p) && !p.includes('[');

function Stage({ side, remoteName, remoteSubtitle, remotePhoto, remoteColor = C.accent, defaultFacing, banner, onHangUp, fallbackPhone, fallbackPhoneLabel }: Props) {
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
  const connState = useConnectionState();
  const reconnecting = connState === ConnectionState.Reconnecting || connState === ConnectionState.SignalReconnecting;

  // L'interlocuteur était là puis a disparu : on attend son retour avant de proposer le téléphone.
  const hadRemote = useRef(false);
  const [droppedAt, setDroppedAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    if (connected) {
      hadRemote.current = true;
      setDroppedAt(null);
    } else if (hadRemote.current && droppedAt == null) setDroppedAt(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);
  useEffect(() => {
    if (droppedAt == null) return;
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [droppedAt]);
  const droppedFor = droppedAt ? Math.floor((Date.now() - droppedAt) / 1000) : 0;
  const giveUp = droppedAt != null && droppedFor >= DROP_GRACE_SECONDS;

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
        {banner && connected && !reconnecting ? <Text style={s.banner}>{banner}</Text> : null}
        {reconnecting ? (
          <View style={st.alert}>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={st.alertText}>Connexion instable, reconnexion…</Text>
          </View>
        ) : droppedAt != null && !giveUp ? (
          <View style={st.alert}>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={st.alertText}>
              {remoteName} s’est déconnecté, il revient dans un instant… {fmtTime(Math.max(0, DROP_GRACE_SECONDS - droppedFor))}
            </Text>
          </View>
        ) : null}
      </View>

      {giveUp ? (
        <View style={[st.fallback, { bottom: insets.bottom + 110 }]}>
          <Text style={st.fallbackTitle}>{remoteName} n’est pas revenu</Text>
          <Text style={st.fallbackText}>
            {side === 'expert'
              ? 'Appelez le client par téléphone, ou raccrochez pour le rappeler plus tard, proposer un créneau ou le rembourser.'
              : 'Restez sur cet écran : l’artisan peut vous rappeler. Vous pouvez aussi raccrocher, vous serez prévenu s’il vous rappelle.'}
          </Text>
          {isDialable(fallbackPhone) ? (
            <Btn label={fallbackPhoneLabel ?? 'Appeler par téléphone'} onPress={() => Linking.openURL(`tel:${fallbackPhone!.replace(/[^\d+]/g, '')}`)} />
          ) : null}
        </View>
      ) : null}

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
        {/* TODO (development build) : lampe torche, Photo et Annoter (annotations via le canal de données LiveKit),
            comme dans la visio simulée (src/VideoCall.tsx). */}
        <Ctrl icon={isMicrophoneEnabled ? 'mic' : 'mic-off'} sub="Micro" onPress={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)} off={!isMicrophoneEnabled} />
        <Ctrl icon={isCameraEnabled ? 'videocam' : 'videocam-off'} sub="Caméra" onPress={() => localParticipant.setCameraEnabled(!isCameraEnabled)} off={!isCameraEnabled} />
        <Ctrl icon="camera-reverse-outline" sub="Retourner" onPress={flip} />
        <Pressable style={s.hang} onPress={hangUp} accessibilityLabel="Raccrocher">
          <Ionicons name="call" size={26} color="#fff" />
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
  alert: { flexDirection: 'row', alignItems: 'center', marginTop: 8, backgroundColor: 'rgba(217,119,6,0.92)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, maxWidth: '92%' },
  alertText: { color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 8, flexShrink: 1 },
  fallback: { position: 'absolute', left: 16, right: 16, backgroundColor: 'rgba(15,23,42,0.94)', borderRadius: 18, padding: 16 },
  fallbackTitle: { color: '#fff', fontSize: 17, fontWeight: '800', marginBottom: 6 },
  fallbackText: { color: '#CBD5E1', fontSize: 14, lineHeight: 20, marginBottom: 12 },
  waitText: { color: '#CBD5E1', marginTop: 12, fontSize: 15 },
  errTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  errText: { color: '#CBD5E1', fontSize: 15, textAlign: 'center', marginBottom: 20 },
});
