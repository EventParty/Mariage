import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraType, CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, C, fmtTime } from './ui';

import { canUseLiveKit } from './video/env';

export type VideoCallProps = {
  remoteColor?: string;
  remotePhoto?: string;
  remoteName: string;
  remoteSubtitle: string;
  defaultFacing: CameraType;
  onHangUp: (seconds: number) => void;
  banner?: string;
  /** Demande concernée : nécessaire pour la vraie visio (salle LiveKit « request-<id> »). */
  requestId?: string;
  /** Côté client : on voit en grand sa propre caméra (ce qu'on filme). Côté expert : la caméra du client. */
  side: 'client' | 'expert';
  /** Numéro à appeler si la visio ne revient pas (expert : le client ; client : Bornes&Co). */
  fallbackPhone?: string;
  fallbackPhoneLabel?: string;
};

/** Vraie visio LiveKit dans l'app de test ; visio simulée dans Expo Go. */
export function VideoCall(props: VideoCallProps) {
  if (canUseLiveKit && props.requestId) {
    // Chargé à la demande : le module natif n'existe pas dans Expo Go.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { LiveCall } = require('./video/LiveCall') as typeof import('./video/LiveCall');
    return <LiveCall {...props} requestId={props.requestId} />;
  }
  return <SimulatedCall {...props} />;
}

// Visio SIMULÉE : la caméra locale est réelle (expo-camera, OK dans Expo Go), l'interlocuteur est un placeholder.
function SimulatedCall({
  remoteName,
  remoteSubtitle,
  defaultFacing,
  onHangUp,
  banner,
  remoteColor = C.accent,
  remotePhoto,
}: VideoCallProps) {
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [facing, setFacing] = useState<CameraType>(defaultFacing);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [torch, setTorch] = useState(false);
  const [sec, setSec] = useState(0);

  useEffect(() => {
    if (perm && !perm.granted && perm.canAskAgain) requestPerm();
    if (micPerm && !micPerm.granted && micPerm.canAskAgain) requestMic();
  }, [perm, micPerm]);

  useEffect(() => {
    const t = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const showCam = cam && perm?.granted;

  return (
    <View style={s.root}>
      {showCam ? (
        <CameraView style={StyleSheet.absoluteFill} facing={facing} enableTorch={torch && facing === 'back'} />
      ) : (
        <View style={[StyleSheet.absoluteFill, s.noCam]}>
          <Text style={s.noCamText}>{perm?.granted === false ? 'Autorisez la caméra pour filmer' : 'Caméra coupée'}</Text>
          {perm?.granted === false ? (
            <Pressable onPress={requestPerm} style={s.permBtn}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>Autoriser</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <View style={s.timer}>
          <View style={s.dot} />
          <Text style={s.timerText}>{fmtTime(sec)} / 15:00</Text>
        </View>
        {banner ? <Text style={s.banner}>{banner}</Text> : null}
      </View>

      <View style={[s.pip, { top: insets.top + 60 }]}>
        <Avatar initial={remoteName[0] ?? '?'} size={52} color={remoteColor} uri={remotePhoto} />
        <Text style={s.pipName}>{remoteName}</Text>
        <Text style={s.pipSub}>{remoteSubtitle}</Text>
        <Text style={s.sim}>visio simulée</Text>
      </View>

      <View style={[s.bar, { paddingBottom: insets.bottom + 16 }]}>
        <Ctrl label={mic ? '🎙️' : '🔇'} sub="Micro" onPress={() => setMic((m) => !m)} off={!mic} />
        <Ctrl label={cam ? '📷' : '🚫'} sub="Caméra" onPress={() => setCam((c) => !c)} off={!cam} />
        <Ctrl label="🔄" sub="Retourner" onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} />
        <Ctrl label="🔦" sub="Lampe" onPress={() => setTorch((t) => !t)} off={!torch} />
        <Pressable style={s.hang} onPress={() => onHangUp(sec)}>
          <Text style={{ fontSize: 24 }}>📞</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function Ctrl({ label, sub, onPress, off }: { label: string; sub: string; onPress: () => void; off?: boolean }) {
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center' }}>
      <View style={[s.ctrl, off && { backgroundColor: 'rgba(255,255,255,0.85)' }]}>
        <Text style={{ fontSize: 22 }}>{label}</Text>
      </View>
      <Text style={s.ctrlSub}>{sub}</Text>
    </Pressable>
  );
}

export const callStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  noCam: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.dark },
  noCamText: { color: '#CBD5E1', fontSize: 16 },
  permBtn: { marginTop: 12, backgroundColor: C.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  top: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  timer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444', marginRight: 8 },
  timerText: { color: '#fff', fontWeight: '700', fontVariant: ['tabular-nums'] },
  banner: { marginTop: 8, color: '#fff', backgroundColor: 'rgba(10,91,255,0.85)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, overflow: 'hidden', fontSize: 13, maxWidth: '90%', textAlign: 'center' },
  pip: { position: 'absolute', right: 16, width: 120, height: 165, borderRadius: 16, backgroundColor: '#1E293B', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)' },
  pipName: { color: '#fff', fontWeight: '700', marginTop: 6 },
  pipSub: { color: '#94A3B8', fontSize: 11, textAlign: 'center', paddingHorizontal: 6 },
  sim: { color: '#FBBF24', fontSize: 10, marginTop: 6 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-end', paddingTop: 16, backgroundColor: 'rgba(0,0,0,0.45)' },
  ctrl: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  ctrlSub: { color: '#fff', fontSize: 11, marginTop: 4 },
  hang: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.danger, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '135deg' }], marginBottom: 14 },
});
const s = callStyles;
