import { useRef } from 'react';
export default function Ink({ lines, change }) {
  const drawing = useRef(null);
  function point(e) {
    const b = e.currentTarget.getBoundingClientRect();
    return [
      Math.round(Math.max(0, Math.min(360, (360 * (e.clientX - b.left)) / b.width))),
      Math.round(Math.max(0, Math.min(120, (120 * (e.clientY - b.top)) / b.height))),
    ];
  }
  return (
    <svg
      viewBox="0 0 360 120"
      className={change ? 'pad' : 'ink'}
      preserveAspectRatio="none"
      onPointerDown={(e) => {
        if (change) {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = point(e);
        }
      }}
      onLostPointerCapture={() => (drawing.current = null)}
      onPointerMove={(e) => {
        if (!drawing.current || !change) return;
        const start = drawing.current,
          end = point(e);
        drawing.current = true;
        change((old) =>
          start === true ? [...old.slice(0, -1), [...old.at(-1), end]] : [...old, [start, end]],
        );
      }}
    >
      {lines.map((line, i) => (
        <polyline
          key={i}
          fill="none"
          stroke="#173890"
          strokeWidth="3"
          points={line.map((p) => p.join(',')).join(' ')}
        />
      ))}
    </svg>
  );
}
