import { useRef, useEffect } from 'react';
import { Rect, Transformer } from 'react-konva';
import type Konva from 'konva';
import { useViewerStore } from '../../store/viewerStore';

export function NewToothDraftLayer() {
  const { addToothMode, pendingNewToothBbox, setPendingNewToothBbox, xray } = useViewerStore();
  const rectRef = useRef<Konva.Rect>(null);
  const trRef = useRef<Konva.Transformer>(null);

  useEffect(() => {
    if (trRef.current && rectRef.current && addToothMode && pendingNewToothBbox) {
      trRef.current.nodes([rectRef.current]);
      trRef.current.getLayer()?.batchDraw();
    } else if (trRef.current) {
      trRef.current.nodes([]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [addToothMode, pendingNewToothBbox]);

  if (!addToothMode || !pendingNewToothBbox) return null;

  const imgWidth = xray?.width || 1000;
  const imgHeight = xray?.height || 800;

  const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

  return (
    <>
      <Rect
        ref={rectRef}
        x={pendingNewToothBbox.x}
        y={pendingNewToothBbox.y}
        width={pendingNewToothBbox.w}
        height={pendingNewToothBbox.h}
        stroke="#00D4AA"
        strokeWidth={2}
        dash={[6, 4]}
        fill="rgba(0,212,170,0.15)"
        draggable
        onDragEnd={(e) => {
          const node = e.target;
          const x = clamp(node.x(), 0, imgWidth - node.width());
          const y = clamp(node.y(), 0, imgHeight - node.height());
          setPendingNewToothBbox({
            x,
            y,
            w: node.width(),
            h: node.height(),
          });
        }}
        onTransformEnd={() => {
          const node = rectRef.current;
          if (!node) return;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          let w = node.width() * scaleX;
          let h = node.height() * scaleY;
          let x = node.x();
          let y = node.y();
          if (w < 8) w = 8;
          if (h < 8) h = 8;
          x = clamp(x, 0, imgWidth - w);
          y = clamp(y, 0, imgHeight - h);
          const next = { x, y, w, h };
          setPendingNewToothBbox(next);
          node.position({ x, y });
          node.width(w);
          node.height(h);
          node.getLayer()?.batchDraw();
        }}
      />
      <Transformer
        ref={trRef}
        boundBoxFunc={(oldBox, newBox) => {
          if (Math.abs(newBox.width) < 8 || Math.abs(newBox.height) < 8) return oldBox;
          return newBox;
        }}
      />
    </>
  );
}
