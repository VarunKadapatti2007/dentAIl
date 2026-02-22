import { Rect } from 'react-konva';
import { useViewerStore } from '../../store/viewerStore';

const statusColors: Record<string, string> = {
  normal: '#00D4AA',
  concern: '#F59E0B',
  missing: '#64748B',
  impacted: '#EF4444',
};

export function BBoxLayer() {
  const { annotation, selectedToothId, hoveredToothId, setSelectedTooth, setHoveredTooth } =
    useViewerStore();

  if (!annotation?.teeth) return null;

  return (
    <>
      {annotation.teeth.map((tooth) => {
        const isSelected = selectedToothId === tooth.id;
        const isHovered = hoveredToothId === tooth.id;
        const color = statusColors[tooth.status] || '#00D4AA';

        return (
          <Rect
            key={tooth.id}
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
          />
        );
      })}
    </>
  );
}
