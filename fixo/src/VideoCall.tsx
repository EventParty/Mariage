import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraType, CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, C, fmtTime } from './ui';

import { canUseLiveKit } from './video/env';
import { AnnotationLayer, ANNOTATION_COLOR } from './video/Annotations';
import { Capture } from './data';
import { useStore } from './store';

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

// Visio SIMULÉE (Expo Go) : la caméra locale est réelle (expo-camera), l'interlocuteur est un placeholder.
// Expert : « Photo » (flash + bande Captures) et « Annoter » (flèche / cercle orange). Client : annotations
// de l'expert en lecture seule. État partagé localement via le store (même téléphone en démo).
function SimulatedCall({
  remoteName,
  remoteSubtitle,
  defaultFacing,
  onHangUp,
  banner,
  remoteColor = C.accent,
  remotePhoto,
  requestId,
  side,
}: VideoCallProps) {
  const insets = useSafeAreaInsets();
  const { callShared, addAnnotation, clearAnnotations, addCapture } = useStore();
  const shared = callShared(requestId);
  const [perm, requestPerm] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [facing, setFacing] = useState<CameraType>(defaultFacing);
  const [mic, setMic] = useState(true);
  const [torch, setTorch] = useState(false);
  const [sec, setSec] = useState(0);
  const [annotating, setAnnotating] = useState(false);
  const [tool, setTool] = useState<'arrow' | 'circle'>('arrow');
  const camRef = useRef<CameraView>(null);
  const flash = useRef(new Animated.Value(0)).current;
  const expert = side === 'expert';

  useEffect(() => {
    if (perm && !perm.granted && perm.canAskAgain) requestPerm();
    if (micPerm && !micPerm.granted && micPerm.canAskAgain) requestMic();
  }, [perm, micPerm]);

  useEffect(() => {
    const t = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const showCam = !!perm?.granted;

  // Photo : flash blanc + vignette. Image réelle de la caméra si possible, sinon vignette simulée.
  const takePhoto = async () => {
    if (!requestId) return;
    Animated.sequence([
      Animated.timing(flash, { toValue: 1, duration: 70, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start();
    let uri: string | undefined;
    try {
      const pic = await camRef.current?.takePictureAsync({ quality: 0.3, base64: true, skipProcessing: true });
      if (pic?.base64) uri = `data:image/jpeg;base64,${pic.base64}`;
    } catch {
      // caméra indisponible : vignette simulée
    }
    addCapture(requestId, { id: `${Date.now()}`, at: Date.now(), uri });
  };

  return (
    <View style={s.root}>
      {showCam ? (
        <CameraView ref={camRef} style={StyleSheet.absoluteFill} facing={facing} enableTorch={torch && facing === 'back'} />
      ) : (
        <View style={[StyleSheet.absoluteFill, s.noCam]}>
          <Text style={s.noCamText}>{perm?.granted === false ? 'Autorisez la caméra pour filmer' : 'Caméra en cours d’ouverture…'}</Text>
          {perm?.granted === false ? (
            <Pressable onPress={requestPerm} style={s.permBtn}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>Autoriser</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      {/* Annotations de l'expert : modifiables côté expert en mode Annoter, en lecture seule côté client. */}
      <AnnotationLayer
        annotations={shared.annotations}
        editable={expert && annotating}
        tool={tool}
        onAdd={(a) => requestId && addAnnotation(requestId, a)}
      />

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', opacity: flash }]} />

      <View style={[s.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={s.timer}>
          <View style={s.dot} />
          <Text style={s.timerText}>{fmtTime(sec)} / 15:00</Text>
        </View>
        {annotating ? (
          <Text style={[s.banner, { backgroundColor: 'rgba(249,115,22,0.92)' }]}>Mode annotation : tracez au doigt</Text>
        ) : !expert && shared.annotations.length ? (
          <Text style={[s.banner, { backgroundColor: 'rgba(249,115,22,0.92)' }]}>{remoteName} vous montre une zone</Text>
        ) : banner ? (
          <Text style={s.banner}>{banner}</Text>
        ) : null}
        {expert && shared.captures.length ? (
          <View style={s.captures}>
            <Text style={s.capturesLabel}>Captures</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center' }}>
              {shared.captures.map((c, i) => (
                <CaptureThumb key={c.id} capture={c} index={i + 1} />
              ))}
            </ScrollView>
          </View>
        ) : null}
      </View>

      <View style={[s.pip, { top: insets.top + (expert && shared.captures.length ? 150 : 60) }]} pointerEvents="none">
        <Avatar initial={remoteName[0] ?? '?'} size={52} color={remoteColor} uri={remotePhoto} />
        <Text style={s.pipName}>{remoteName}</Text>
        <Text style={s.pipSub}>{remoteSubtitle}</Text>
        <Text style={s.sim}>visio simulée</Text>
      </View>

      {expert && annotating ? (
        <View style={[s.toolRow, { bottom: insets.bottom + 110 }]}>
          <Pill label="Flèche" icon="arrow-forward" active={tool === 'arrow'} onPress={() => setTool('arrow')} />
          <Pill label="Cercle" icon="ellipse-outline" active={tool === 'circle'} onPress={() => setTool('circle')} />
          <Pill label="Effacer" icon="trash-outline" onPress={() => requestId && clearAnnotations(requestId)} />
        </View>
      ) : null}

      <View style={[s.bar, { paddingBottom: insets.bottom + 16 }]}>
        <Ctrl icon={mic ? 'mic' : 'mic-off'} sub="Micro" onPress={() => setMic((m) => !m)} off={!mic} />
        <Ctrl icon="camera-reverse-outline" sub={facing === 'back' ? 'Arrière' : 'Avant'} onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} />
        <Ctrl icon={torch ? 'flashlight' : 'flashlight-outline'} sub="Lampe" onPress={() => setTorch((t) => !t)} off={torch} />
        {expert ? <Ctrl icon="camera-outline" sub="Photo" onPress={takePhoto} /> : null}
        {expert ? <Ctrl icon="brush-outline" sub="Annoter" onPress={() => setAnnotating((a) => !a)} off={annotating} /> : null}
        <Pressable style={s.hang} onPress={() => onHangUp(sec)} accessibilityLabel="Raccrocher">
          <Ionicons name="call" size={26} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

function CaptureThumb({ capture, index }: { capture: Capture; index: number }) {
  return capture.uri ? (
    <Image source={{ uri: capture.uri }} style={s.thumb} />
  ) : (
    <View style={[s.thumb, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#334155' }]}>
      <Ionicons name="image-outline" size={18} color="#CBD5E1" />
      <Text style={{ color: '#CBD5E1', fontSize: 10, fontWeight: '700' }}>#{index}</Text>
    </View>
  );
}

function Pill({ label, icon, active, onPress }: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.pill, active && { backgroundColor: ANNOTATION_COLOR }]}>
      <Ionicons name={icon} size={16} color="#fff" />
      <Text style={s.pillText}>{label}</Text>
    </Pressable>
  );
}

export function Ctrl({ label, icon, sub, onPress, off }: { label?: string; icon?: React.ComponentProps<typeof Ionicons>['name']; sub: string; onPress: () => void; off?: boolean }) {
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center' }} accessibilityRole="button" accessibilityLabel={sub}>
      <View style={[s.ctrl, off && { backgroundColor: 'rgba(255,255,255,0.85)' }]}>
        {icon ? <Ionicons name={icon} size={24} color={off ? C.dark : '#fff'} /> : <Text style={{ fontSize: 22 }}>{label}</Text>}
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
  captures: { flexDirection: 'row', alignItems: 'center', marginTop: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 6, maxWidth: '94%' },
  capturesLabel: { color: '#fff', fontWeight: '800', fontSize: 12, marginRight: 8 },
  thumb: { width: 44, height: 58, borderRadius: 6, marginRight: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  toolRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(15,23,42,0.85)', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, marginHorizontal: 5 },
  pillText: { color: '#fff', fontWeight: '700', marginLeft: 6 },
  hang: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.danger, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '135deg' }], marginBottom: 14 },
});
const s = callStyles;
