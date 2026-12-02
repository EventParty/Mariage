// Calque d'annotation au-dessus de la vidéo : l'expert trace une flèche ou un cercle orange au doigt,
// le client les voit en lecture seule. react-native-svg + PanResponder (fonctionne dans Expo Go).
import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { Annotation } from '../data';

export const ANNOTATION_COLOR = '#F97316';
const STROKE = 6;

type Draft = Omit<Annotation, 'id'>;

export function AnnotationLayer({
  annotations,
  editable,
  tool,
  onAdd,
}: {
  annotations: Annotation[];
  editable?: boolean;
  tool: 'arrow' | 'circle';
  onAdd?: (a: Annotation) => void;
}) {
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [draft, setDraft] = useState<Draft | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  // Les valeurs lues par le PanResponder (créé une seule fois) passent par une ref.
  const live = useRef({ size, tool, onAdd });
  live.current = { size, tool, onAdd };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const { w, h } = live.current.size;
          start.current = { x: e.nativeEvent.locationX / w, y: e.nativeEvent.locationY / h };
          setDraft(null);
        },
        onPanResponderMove: (_e, g) => {
          if (!start.current) return;
          const { w, h } = live.current.size;
          setDraft({ kind: live.current.tool, x1: start.current.x, y1: start.current.y, x2: start.current.x + g.dx / w, y2: start.current.y + g.dy / h });
        },
        onPanResponderRelease: (_e, g) => {
          const st = start.current;
          start.current = null;
          setDraft(null);
          if (!st || Math.hypot(g.dx, g.dy) < 14) return; // simple tape : ignorée
          const { w, h } = live.current.size;
          live.current.onAdd?.({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: live.current.tool,
            x1: st.x,
            y1: st.y,
            x2: st.x + g.dx / w,
            y2: st.y + g.dy / h,
          });
        },
        onPanResponderTerminate: () => {
          start.current = null;
          setDraft(null);
        },
      }),
    [],
  );

  const shapes = draft ? [...annotations, { ...draft, id: 'draft' }] : annotations;
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width || 1, h: e.nativeEvent.layout.height || 1 })}
      pointerEvents={editable ? 'auto' : 'none'}
      {...(editable ? responder.panHandlers : {})}
    >
      <Svg width="100%" height="100%">
        {shapes.map((a) => (
          <Shape key={a.id} a={a} w={size.w} h={size.h} />
        ))}
      </Svg>
    </View>
  );
}

function Shape({ a, w, h }: { a: Annotation; w: number; h: number }) {
  const x1 = a.x1 * w, y1 = a.y1 * h, x2 = a.x2 * w, y2 = a.y2 * h;
  if (a.kind === 'circle') {
    const r = Math.hypot(x2 - x1, y2 - y1);
    return <Circle cx={x1} cy={y1} r={r} stroke={ANNOTATION_COLOR} strokeWidth={STROKE} fill="none" />;
  }
  // Flèche : trait + pointe triangulaire au point d'arrivée.
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 26;
  const p = (da: number) => `${x2 - head * Math.cos(angle + da)},${y2 - head * Math.sin(angle + da)}`;
  const bx = x2 - (head * 0.7) * Math.cos(angle), by = y2 - (head * 0.7) * Math.sin(angle);
  return (
    <>
      <Line x1={x1} y1={y1} x2={bx} y2={by} stroke={ANNOTATION_COLOR} strokeWidth={STROKE} strokeLinecap="round" />
      <Polygon points={`${x2},${y2} ${p(0.45)} ${p(-0.45)}`} fill={ANNOTATION_COLOR} />
    </>
  );
}
