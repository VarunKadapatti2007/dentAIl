import { Text, Circle, Group } from 'react-konva';
import { useViewerStore } from '../../store/viewerStore';

export function LandmarkLayer() {
  const { annotation } = useViewerStore();

  if (!annotation?.teeth) return null;

  return (
    <>
      {annotation.teeth.map((tooth, index) => {
        const cx = tooth.bbox.x + tooth.bbox.w / 2;
        const cy = tooth.bbox.y - 10;
        const label = String(tooth.toothNumber);

        return (
          <Group key={`label-${tooth.id}-${index}`} x={cx} y={cy}>
            <Circle radius={10} fill="rgba(255,255,255,0.9)" />
            <Text
              text={label}
              fontSize={10}
              fontFamily="DM Sans, sans-serif"
              fontStyle="bold"
              fill="#0A0F1E"
              align="center"
              verticalAlign="middle"
              width={20}
              height={20}
              offsetX={10}
              offsetY={10}
            />
          </Group>
        );
      })}
    </>
  );
}
