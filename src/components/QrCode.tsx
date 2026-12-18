import React, { useMemo } from 'react';
import qrcode from 'qrcode-generator';

interface QrCodeProps {
  value: string;
  size?: number;
}

export const QrCode: React.FC<QrCodeProps> = ({ value, size = 180 }) => {
  const { modules, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const c = qr.getModuleCount();
    const cells: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < c; r++) {
      for (let col = 0; col < c; col++) {
        if (qr.isDark(r, col)) {
          cells.push({ x: col, y: r });
        }
      }
    }
    return { modules: cells, count: c };
  }, [value]);

  const quiet = 3;
  const total = count + quiet * 2;

  return (
    <svg
      data-testid="room-qr"
      aria-label={`QR code to join room at ${value}`}
      role="img"
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      className="qr-svg"
    >
      <rect width={total} height={total} rx={1.5} fill="#FAF4E6" />
      {modules.map((m, i) => (
        <rect
          key={i}
          x={m.x + quiet}
          y={m.y + quiet}
          width={1.02}
          height={1.02}
          fill="#1B2E26"
        />
      ))}
    </svg>
  );
};
