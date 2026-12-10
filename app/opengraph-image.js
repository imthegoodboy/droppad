import { ImageResponse } from 'next/og';

export const alt = 'DropPad — Share text and files between devices';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      width: '100%', height: '100%', background: 'linear-gradient(135deg, #ffe6f1, #ffd3e6, #fbe0ff)', color: '#5b2342' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '22px 66px', borderRadius: 100,
        background: '#fff', color: '#d9367d', fontSize: 92, fontWeight: 700 }}>
        droppad
        <svg width="80" height="80" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#ff5c9f" d="M12 21S2 14.4 2 7.9C2 2.5 8.6 1.4 12 6c3.4-4.6 10-3.5 10 1.9C22 14.4 12 21 12 21Z" />
        </svg>
      </div>
      <div style={{ display: 'flex', marginTop: 38, fontSize: 38 }}>Share text and files between devices</div>
    </div>, size,
  );
}
