import React from 'react';
import { Line, Text } from 'react-konva';
import { useViewerStore } from '../../store/viewerStore';

export function CrowdingLayer() {
  const { annotation } = useViewerStore();

  if (!annotation?.crowdingRegions?.length) return null;

  return (
    <>
      {annotation.crowdingRegions.map((region) => {
        const flatPoints = region.points.flatMap((p) => [p.x, p.y]);
        const minY = Math.min(...region.points.map((p) => p.y));
        const avgX =
          region.points.reduce((sum, p) => sum + p.x, 0) / region.points.length;

        return (
          <React.Fragment key={region.id}>
            <Line
              points={flatPoints}
              closed
              stroke="#F59E0B"
              strokeWidth={2}
              dash={[6, 4]}
              fill="rgba(245, 158, 11, 0.12)"
            />
            <Text
              x={avgX - 60}
              y={minY - 18}
              text={region.label}
              fontSize={10}
              fontFamily="DM Sans, sans-serif"
              fill="#F59E0B"
              width={120}
              align="center"
            />
          </React.Fragment>
        );
      })}
    </>
  );
}
