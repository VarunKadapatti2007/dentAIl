import { Circle } from 'react-konva';
import { useViewerStore } from '../../store/viewerStore';

function valueToColor(value: number): string {
  if (value > 0.7) return '#EF4444';
  if (value > 0.4) return '#F59E0B';
  return '#3B82F6';
}

export function HeatmapLayer() {
  const { annotation } = useViewerStore();

  if (!annotation?.heatmapData?.length) return null;

  return (
    <>
      {annotation.heatmapData.map((point, i) => (
        <Circle
          key={`heatmap-${i}`}
          x={point.x}
          y={point.y}
          radius={30 + point.value * 20}
          fillRadialGradientStartPoint={{ x: 0, y: 0 }}
          fillRadialGradientEndPoint={{ x: 0, y: 0 }}
          fillRadialGradientStartRadius={0}
          fillRadialGradientEndRadius={30 + point.value * 20}
          fillRadialGradientColorStops={[
            0, valueToColor(point.value),
            1, 'transparent',
          ]}
          opacity={point.value * 0.7}
        />
      ))}
    </>
  );
}
