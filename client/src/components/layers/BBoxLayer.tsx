import { useRef, useEffect, useCallback } from 'react';
import { Rect, Transformer, Group, Text } from 'react-konva';
import type Konva from 'konva';
import { useViewerStore } from '../../store/viewerStore';
import api from '../../lib/axios';
import type { Annotation } from '../../types';
import { toast } from '../ui/Toast';

const statusColors: Record<string, string> = {
  normal: '#00D4AA',
  concern: '#F59E0B',
  missing: '#64748B',
  impacted: '#EF4444',
};

function clampBbox(
  bbox: { x: number; y: number; w: number; h: number },
  imgWidth: number,
  imgHeight: number
): { x: number; y: number; w: number; h: number } {
  const minSize = 8;
  let { x, y, w, h } = bbox;
  if (w < 0) {
    x += w;
    w = -w;
  }
  if (h < 0) {
    y += h;
    h = -h;
  }
  w = Math.max(minSize, w);
  h = Math.max(minSize, h);
  x = Math.max(0, Math.min(imgWidth - w, x));
  y = Math.max(0, Math.min(imgHeight - h, y));
  w = Math.min(w, imgWidth - x);
  h = Math.min(h, imgHeight - y);
  return { x, y, w, h };
}

export function BBoxLayer() {
  const {
    annotation,
    xray,
    selectedToothId,
    hoveredToothId,
    setSelectedTooth,
    setHoveredTooth,
    setAnnotation,
  } = useViewerStore();
  const selectedRectRef = useRef<Konva.Rect>(null);
  const trRef = useRef<Konva.Transformer>(null);

  useEffect(() => {
    if (trRef.current && selectedRectRef.current && selectedToothId) {
      trRef.current.nodes([selectedRectRef.current]);
      trRef.current.getLayer()?.batchDraw();
    } else if (trRef.current) {
      trRef.current.nodes([]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [selectedToothId]);

  const handleTransformEnd = useCallback(() => {
    if (!selectedToothId || !annotation || !xray) return;
    const node = selectedRectRef.current;
    if (!node) return;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);
    const w = Math.max(5, node.width() * scaleX);
    const h = Math.max(5, node.height() * scaleY);
    const x = node.x();
    const y = node.y();
    const imgWidth = xray.width || 1000;
    const imgHeight = xray.height || 800;
    const bbox = clampBbox({ x, y, w, h }, imgWidth, imgHeight);
    node.position({ x: bbox.x, y: bbox.y });
    node.width(bbox.w);
    node.height(bbox.h);
    node.getLayer()?.batchDraw();

    const updatedTeeth = annotation.teeth.map((t) =>
      t.id === selectedToothId ? { ...t, bbox } : t
    );
    setAnnotation({ ...annotation, teeth: updatedTeeth });

    api
      .patch<Annotation>(`/api/xrays/${xray.id}/annotation`, {
        teeth: [{ id: selectedToothId, bbox }],
      })
      .then((res) => setAnnotation(res.data))
      .then(() => toast({ title: 'Bounding box updated', variant: 'success' }))
      .catch((err) => {
        setAnnotation({ ...annotation, teeth: annotation.teeth });
        const msg = err instanceof Error ? err.message : 'Failed to save';
        toast({ title: 'Save failed', description: msg, variant: 'error' });
      });
  }, [selectedToothId, annotation, xray, setAnnotation]);

  if (!annotation?.teeth) return null;

  const imgWidth = xray?.width || 1000;
  const imgHeight = xray?.height || 800;

  return (
    <>
      {annotation.teeth.map((tooth, index) => {
        const isSelected = selectedToothId === tooth.id;
        const isHovered = hoveredToothId === tooth.id;
        const color = statusColors[tooth.status] || '#00D4AA';

        return (
          <Rect
            key={`bbox-${tooth.id}-${index}`}
            ref={isSelected ? selectedRectRef : undefined}
            x={tooth.bbox.x}
            y={tooth.bbox.y}
            width={tooth.bbox.w}
            height={tooth.bbox.h}
            stroke={color}
            strokeWidth={isSelected ? 3 : isHovered ? 2.5 : 1.5}
            cornerRadius={3}
            fill={isSelected ? `${color}22` : isHovered ? `${color}11` : 'transparent'}
            shadowColor={isSelected ? color : undefined}
            shadowBlur={isSelected ? 12 : 0}
            shadowOpacity={isSelected ? 0.6 : 0}
            draggable={isSelected}
            onMouseEnter={() => {
              setHoveredTooth(tooth.id);
              document.body.style.cursor = 'pointer';
            }}
            onMouseLeave={() => {
              setHoveredTooth(null);
              document.body.style.cursor = 'default';
            }}
            onClick={() => setSelectedTooth(tooth.id)}
            onTap={() => setSelectedTooth(tooth.id)}
            onContextMenu={(e) => {
              e.evt.preventDefault();
              handleDeleteTooth(tooth.id);
            }}
            onDragEnd={(e) => {
              const node = e.target;
              const bbox = clampBbox(
                { x: node.x(), y: node.y(), w: node.width(), h: node.height() },
                imgWidth,
                imgHeight
              );
              node.position({ x: bbox.x, y: bbox.y });
              const updatedTeeth = annotation.teeth.map((t) =>
                t.id === tooth.id ? { ...t, bbox } : t
              );
              setAnnotation({ ...annotation, teeth: updatedTeeth });
              if (!xray) return;
              api
                .patch<Annotation>(`/api/xrays/${xray.id}/annotation`, {
                  teeth: [{ id: tooth.id, bbox }],
                })
                .then((res) => setAnnotation(res.data))
                .then(() => toast({ title: 'Bounding box updated', variant: 'success' }))
                .catch(() => {
                  setAnnotation({ ...annotation, teeth: annotation.teeth });
                  toast({ title: 'Save failed', variant: 'error' });
                });
            }}
            onTransformEnd={handleTransformEnd}
          />
        );
      })}
      {selectedToothId && (
        <>
          <Transformer
            ref={trRef}
            boundBoxFunc={(oldBox, newBox) => {
              const minSize = 8;
              if (Math.abs(newBox.width) < minSize || Math.abs(newBox.height) < minSize) {
                return oldBox;
              }
              return newBox;
            }}
          />
          {(() => {
            const tooth = annotation.teeth.find((t) => t.id === selectedToothId);
            if (!tooth) return null;
            const { bbox } = tooth;
            const btnX = bbox.x + bbox.w - 26;
            const btnY = bbox.y - 22;
            return (
              <Group x={btnX} y={btnY} onClick={(e) => { e.cancelBubble = true; handleDeleteTooth(tooth.id); }} onTap={(e) => { e.cancelBubble = true; handleDeleteTooth(tooth.id); }}>
                <Rect width={24} height={20} fill="#EF4444" cornerRadius={3} listening />
                <Text text="Del" width={24} height={20} align="center" verticalAlign="middle" fontSize={10} fill="white" listening={false} />
              </Group>
            );
          })()}
        </>
      )}
    </>
  );
}
