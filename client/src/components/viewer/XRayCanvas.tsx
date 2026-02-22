import { useRef, useEffect, useState, useCallback } from 'react';
import { Stage, Layer, Image as KonvaImage } from 'react-konva';
import type Konva from 'konva';
import { useViewerStore } from '../../store/viewerStore';
import { BBoxLayer } from '../layers/BBoxLayer';
import { LandmarkLayer } from '../layers/LandmarkLayer';
import { CrowdingLayer } from '../layers/CrowdingLayer';
import { HeatmapLayer } from '../layers/HeatmapLayer';
import { NewToothDraftLayer } from '../layers/NewToothDraftLayer';

interface XRayCanvasProps {
  containerWidth: number;
  containerHeight: number;
}

export function XRayCanvas({ containerWidth, containerHeight }: XRayCanvasProps) {
  const { xray, displaySettings, transform, setTransform, annotation, layers, addToothMode, selectedToothId } = useViewerStore();
  const isEditing = Boolean(selectedToothId || addToothMode);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const stageRef = useRef<ReturnType<typeof Stage> | null>(null);

  // Load image
  useEffect(() => {
    if (!xray?.imageUrl) return;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setImage(img);
    img.src = xray.imageUrl;
  }, [xray?.imageUrl]);

  // Fit to screen on image load
  useEffect(() => {
    if (!image || !containerWidth || !containerHeight) return;
    const scaleX = containerWidth / image.width;
    const scaleY = containerHeight / image.height;
    const scale = Math.min(scaleX, scaleY, 1) * 0.95;
    const x = (containerWidth - image.width * scale) / 2;
    const y = (containerHeight - image.height * scale) / 2;
    setTransform({ x, y, scale });
  }, [image, containerWidth, containerHeight, setTransform]);

  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      if (isEditing) return;
      const stage = e.target.getStage();
      if (!stage) return;
      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const scaleBy = 1.08;
      const oldScale = transform.scale;
      const newScale = e.evt.deltaY < 0
        ? Math.min(oldScale * scaleBy, 8)
        : Math.max(oldScale / scaleBy, 0.5);

      const mousePointTo = {
        x: (pointer.x - transform.x) / oldScale,
        y: (pointer.y - transform.y) / oldScale,
      };

      setTransform({
        scale: newScale,
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      });
    },
    [transform, setTransform, isEditing]
  );

  const handleDragEnd = useCallback(
    (e: { target: { x: () => number; y: () => number } }) => {
      if (isEditing) return;
      setTransform({
        ...transform,
        x: e.target.x(),
        y: e.target.y(),
      });
    },
    [transform, setTransform, isEditing]
  );

  const filterStr = `brightness(${displaySettings.brightness}%) contrast(${displaySettings.contrast}%)`;

  return (
    <div
      className="relative w-full h-full"
      style={{ filter: filterStr }}
    >
      <Stage
        ref={stageRef as React.RefObject<never>}
        width={containerWidth}
        height={containerHeight}
        x={transform.x}
        y={transform.y}
        scaleX={transform.scale}
        scaleY={transform.scale}
        draggable={!isEditing}
        onWheel={handleWheel}
        onDragEnd={handleDragEnd}
        style={{
          cursor: isEditing
            ? addToothMode
              ? 'crosshair'
              : 'default'
            : 'grab',
        }}
      >
        {/* Base image layer */}
        <Layer>
          {image && (
            <KonvaImage
              image={image}
              width={image.width}
              height={image.height}
            />
          )}
        </Layer>

        {/* Overlay layers — only render if annotation exists */}
        {annotation && (
          <>
            {layers.heatmap && (
              <Layer opacity={displaySettings.opacity / 100 * 0.4}>
                <HeatmapLayer />
              </Layer>
            )}
            {layers.crowding && (
              <Layer opacity={displaySettings.opacity / 100}>
                <CrowdingLayer />
              </Layer>
            )}
            {(layers.teeth || layers.rootCanal || layers.restorations) && (
              <Layer opacity={displaySettings.opacity / 100}>
                <BBoxLayer />
              </Layer>
            )}
            {displaySettings.showLabels && layers.teeth && (
              <Layer>
                <LandmarkLayer />
              </Layer>
            )}
          </>
        )}
        {addToothMode && (
          <Layer>
            <NewToothDraftLayer />
          </Layer>
        )}
      </Stage>
    </div>
  );
}
