// Vraie visio LiveKit. Ce fichier n'est chargé que dans l'app de test EAS (jamais dans Expo Go).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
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
import { ConnectionState, LocalVideoTrack, RoomEvent, Track } from 'livekit-client';
import { errorMessage, fetchVideoToken, signedPhotoUrl, uploadCapture } from '../lib/api';
import { Annotation } from '../data';
import { useStore } from '../store';
import { AnnotationLayer, ANNOTATION_COLOR } from './Annotations';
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

/* ---------- Canal de données : annotations et photos partagées en direct ---------- */

const TOPIC = 'depaneo';

/** Messages échangés pendant l'appel (JSON sur le canal de données LiveKit, mode fiable). */
type Msg =
  | { t: 'ann'; a: Annotation } // l'artisan trace une flèche / un cercle
  | { t: 'clear' } // l'artisan efface
  | { t: 'sync'; annotations: Annotation[] } // état complet (à la (re)connexion)
  | { t: 'snap' } // l'artisan demande une photo nette
  | { t: 'snap-busy' } // le client ouvre l'appareil photo
  | { t: 'snap-cancel' } // le client a renoncé
  | { t: 'cap'; path: string; at: number }; // photo envoyée (chemin dans le stockage)

// UTF-8 écrit à la main : ne dépend ni de TextEncoder / TextDecoder ni d'escape (moteur Hermes).
const encode = (str: string) => {
  const out: number[] = [];
  for (const ch of str) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
};
const decode = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; ) {
    const c = b[i++];
    let cp = c;
    if (c >= 0xf0) cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if (c >= 0xe0) cp = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if (c >= 0xc0) cp = ((c & 31) << 6) | (b[i++] & 63);
    s += String.fromCodePoint(cp);
  }
  return s;
};

/** Délai avant de proposer une solution de secours quand l'interlocuteur ne revient pas. */
const DROP_GRACE_SECONDS = 120;
const isDialable = (p?: string) => !!p && /\d{2}.*\d{2}/.test(p) && !p.includes('[');

function Stage({ side, remoteName, remoteSubtitle, remotePhoto, remoteColor = C.accent, defaultFacing, banner, onHangUp, fallbackPhone, fallbackPhoneLabel, requestId }: Props) {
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
  const expert = side === 'expert';
  const { me, callShared, addAnnotation, clearAnnotations, addCapture } = useStore();
  const shared = callShared(requestId);
  const [annotating, setAnnotating] = useState(false);
  const [tool, setTool] = useState<'arrow' | 'circle'>('arrow');
  /** Client : l'artisan attend une photo. */
  const [snapAsked, setSnapAsked] = useState(false);
  /** Client : photo en cours d'envoi. Expert : état de sa demande de photo. */
  const [snap, setSnap] = useState<null | 'asked' | 'busy' | 'uploading'>(null);

  const send = useCallback(
    (m: Msg) => {
      room.localParticipant.publishData(encode(JSON.stringify(m)), { reliable: true, topic: TOPIC }).catch(() => undefined);
    },
    [room],
  );

  // Réception : la dernière version du traitement est lue via une ref (l'abonnement est posé une fois).
  const onMsg = useRef<(m: Msg) => void>(() => undefined);
  onMsg.current = (m: Msg) => {
    if (m.t === 'ann' && !expert) addAnnotation(requestId, m.a);
    else if (m.t === 'clear' && !expert) clearAnnotations(requestId);
    else if (m.t === 'sync' && !expert) {
      clearAnnotations(requestId);
      m.annotations.forEach((a) => addAnnotation(requestId, a));
    } else if (m.t === 'snap' && !expert) setSnapAsked(true);
    else if (m.t === 'snap-busy' && expert) setSnap('busy');
    else if (m.t === 'snap-cancel' && expert) setSnap(null);
    else if (m.t === 'cap' && expert) {
      setSnap(null);
      signedPhotoUrl(m.path).then((uri) => addCapture(requestId, { id: m.path, path: m.path, at: m.at, uri }));
    }
  };
  useEffect(() => {
    const handler = (payload: Uint8Array, _p?: unknown, _k?: unknown, topic?: string) => {
      if (topic !== TOPIC) return;
      try {
        onMsg.current(JSON.parse(decode(payload)) as Msg);
      } catch {
        // message illisible : ignoré
      }
    };
    room.on(RoomEvent.DataReceived, handler);
    return () => {
      room.off(RoomEvent.DataReceived, handler);
    };
  }, [room]);

  // Expert : la demande de photo expire si le client ne répond pas.
  useEffect(() => {
    if (snap !== 'asked') return;
    const t = setTimeout(() => setSnap(null), 60_000);
    return () => clearTimeout(t);
  }, [snap]);

  // L'interlocuteur était là puis a disparu : on attend son retour avant de proposer le téléphone.
  const hadRemote = useRef(false);
  const [droppedAt, setDroppedAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    if (connected) {
      hadRemote.current = true;
      setDroppedAt(null);
      // (Re)connexion du client : l'artisan lui renvoie les annotations en cours.
      if (expert) send({ t: 'sync', annotations: shared.annotations });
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

  // Annotations de l'artisan : affichées chez lui et envoyées au client.
  const annotate = (a: Annotation) => {
    addAnnotation(requestId, a);
    send({ t: 'ann', a });
  };
  const clearAll = () => {
    clearAnnotations(requestId);
    send({ t: 'clear' });
  };
  const askPhoto = () => {
    setSnap('asked');
    send({ t: 'snap' });
  };

  // Client : photo nette avec l'appareil photo du téléphone (la caméra de la visio est libérée le temps de la prise).
  const takeSnap = async () => {
    setSnapAsked(false);
    if (!me) return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      send({ t: 'snap-cancel' });
      return Alert.alert('Appareil photo refusé', 'Autorisez l’appareil photo dans les réglages pour envoyer une photo.');
    }
    send({ t: 'snap-busy' });
    let res: ImagePicker.ImagePickerResult | null = null;
    try {
      await localParticipant.setCameraEnabled(false);
      res = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    } catch {
      res = null;
    } finally {
      await localParticipant.setCameraEnabled(true, { facingMode: facing === 'back' ? 'environment' : 'user' }).catch(() => undefined);
    }
    if (!res || res.canceled) return send({ t: 'snap-cancel' });
    const uri = res.assets[0].uri;
    setSnap('uploading');
    try {
      const path = await uploadCapture(me, requestId, uri);
      const at = Date.now();
      addCapture(requestId, { id: path, path, at, uri });
      send({ t: 'cap', path, at });
    } catch (e) {
      send({ t: 'snap-cancel' });
      Alert.alert('Envoi impossible', errorMessage(e));
    } finally {
      setSnap(null);
    }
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

      {/* Annotations : tracées par l'artisan, vues en direct par le client. */}
      <AnnotationLayer annotations={shared.annotations} editable={expert && annotating} tool={tool} onAdd={annotate} />

      <View style={[s.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={s.timer}>
          <View style={[s.dot, !connected && { backgroundColor: '#FBBF24' }]} />
          <Text style={s.timerText}>{connected ? `${fmtTime(sec)} / 15:00` : `En attente de ${remoteName}…`}</Text>
        </View>
        {reconnecting || droppedAt != null ? null : annotating ? (
          <Text style={[s.banner, { backgroundColor: 'rgba(249,115,22,0.92)' }]}>Mode annotation : tracez au doigt</Text>
        ) : expert && snap ? (
          <Text style={s.banner}>{snap === 'busy' ? `${remoteName} prend la photo…` : `Demande de photo envoyée à ${remoteName}…`}</Text>
        ) : !expert && snap === 'uploading' ? (
          <Text style={s.banner}>Envoi de la photo…</Text>
        ) : !expert && shared.annotations.length ? (
          <Text style={[s.banner, { backgroundColor: 'rgba(249,115,22,0.92)' }]}>{remoteName} vous montre une zone</Text>
        ) : banner && connected ? (
          <Text style={s.banner}>{banner}</Text>
        ) : null}
        {expert && shared.captures.length ? (
          <View style={s.captures}>
            <Text style={s.capturesLabel}>Photos</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center' }}>
              {shared.captures.map((c) =>
                c.uri ? <Image key={c.id} source={{ uri: c.uri }} style={s.thumb} /> : <View key={c.id} style={[s.thumb, { backgroundColor: '#334155' }]} />,
              )}
            </ScrollView>
          </View>
        ) : null}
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

      {!expert && snapAsked ? (
        <View style={[st.fallback, { bottom: insets.bottom + 110 }]}>
          <Text style={st.fallbackTitle}>{remoteName} vous demande une photo</Text>
          <Text style={st.fallbackText}>Visez la zone indiquée (étiquette, tableau, voyant…), bien éclairée, puis prenez la photo. La visio reprend juste après.</Text>
          <Btn label="Prendre la photo" onPress={takeSnap} />
          <Pressable
            onPress={() => {
              setSnapAsked(false);
              send({ t: 'snap-cancel' });
            }}
            style={{ alignItems: 'center', paddingTop: 12 }}
          >
            <Text style={{ color: '#CBD5E1', fontWeight: '600' }}>Plus tard</Text>
          </Pressable>
        </View>
      ) : null}

      {expert && annotating ? (
        <View style={[s.toolRow, { bottom: insets.bottom + 110 }]}>
          <ToolPill label="Flèche" icon="arrow-forward" active={tool === 'arrow'} onPress={() => setTool('arrow')} />
          <ToolPill label="Cercle" icon="ellipse-outline" active={tool === 'circle'} onPress={() => setTool('circle')} />
          <ToolPill label="Effacer" icon="trash-outline" onPress={clearAll} />
        </View>
      ) : null}

      <View style={[s.pip, { top: insets.top + (expert && shared.captures.length ? 150 : 60), overflow: 'hidden' }]} pointerEvents="none">
        {pip && isTrackReference(pip) ? (
          <VideoTrack trackRef={pip} style={StyleSheet.absoluteFill as any} objectFit="cover" mirror={!mainIsLocal && facing === 'front'} zOrder={1} />
        ) : mainIsLocal ? (
          <RemotePlaceholder name={remoteName} subtitle={remoteSubtitle} photo={remotePhoto} color={remoteColor} connected={connected} />
        ) : (
          <Text style={s.pipSub}>Votre caméra est coupée</Text>
        )}
      </View>

      <View style={[s.bar, { paddingBottom: insets.bottom + 16 }]}>
        {/* TODO : lampe torche (non exposée par le module WebRTC actuel). */}
        <Ctrl icon={isMicrophoneEnabled ? 'mic' : 'mic-off'} sub="Micro" onPress={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)} off={!isMicrophoneEnabled} />
        <Ctrl icon={isCameraEnabled ? 'videocam' : 'videocam-off'} sub="Caméra" onPress={() => localParticipant.setCameraEnabled(!isCameraEnabled)} off={!isCameraEnabled} />
        {expert ? (
          <>
            <Ctrl icon="camera-outline" sub="Photo" onPress={askPhoto} off={!!snap} />
            <Ctrl icon="brush-outline" sub="Annoter" onPress={() => setAnnotating((a) => !a)} off={annotating} />
          </>
        ) : (
          <Ctrl icon="camera-reverse-outline" sub="Retourner" onPress={flip} />
        )}
        <Pressable style={s.hang} onPress={hangUp} accessibilityLabel="Raccrocher">
          <Ionicons name="call" size={26} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

function ToolPill({ label, icon, active, onPress }: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.pill, active && { backgroundColor: ANNOTATION_COLOR }]}>
      <Ionicons name={icon} size={16} color="#fff" />
      <Text style={s.pillText}>{label}</Text>
    </Pressable>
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
