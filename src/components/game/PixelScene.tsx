// 自作ドット絵の夜の隠れ里（SVGの矩形のみ）
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
const W = 96;
const H = 54;

function build() {
  const r = seeded(7);
  const stars: [number, number][] = [];
  for (let i = 0; i < 40; i++) stars.push([Math.floor(r() * W), Math.floor(r() * 26)]);
  const far: number[] = [];
  const near: number[] = [];
  for (let x = 0; x < W * 2; x++) {
    far.push(Math.floor(26 + 6 * Math.sin(x / 9) + 3 * Math.sin(x / 4.3)));
    near.push(Math.floor(36 + 4 * Math.sin(x / 6 + 2) + 2 * Math.sin(x / 2.7)));
  }
  return { stars, far, near };
}
const SCENE = build();

export function PixelScene({ kakuhen, age, className = "" }: { kakuhen: boolean; age?: number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={`pixelated absolute inset-0 h-full w-full ${className}`} aria-hidden="true">
      <rect width={W} height={H} fill="var(--sumi)" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} y={i * 6} width={W} height={6} fill={kakuhen ? "var(--aka)" : "var(--background)"} opacity={0.5 - i * 0.12} />
      ))}
      {SCENE.stars.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width={1} height={1} fill="var(--washi)" opacity={(i % 3) * 0.3 + 0.3} />
      ))}
      {/* 月 */}
      <g fill={kakuhen ? "var(--kin)" : "var(--washi)"}>
        <rect x={70} y={6} width={8} height={10} />
        <rect x={68} y={8} width={12} height={6} />
        <rect x={69} y={7} width={10} height={8} />
      </g>
      <rect x={74} y={9} width={2} height={2} fill="var(--sumi)" opacity={0.25} />
      <g className="anim-drift">
        {SCENE.far.map((h, x) => (
          <rect key={`f${x}`} x={x} y={h} width={1} height={H - h} fill="var(--secondary)" />
        ))}
      </g>
      {SCENE.near.slice(0, W).map((h, x) => (
        <rect key={`n${x}`} x={x} y={h} width={1} height={H - h} fill="var(--background)" />
      ))}
      {/* 里の屋根と提灯 */}
      {[8, 26, 52, 80].map((x, i) => (
        <g key={x}>
          <rect x={x - 1} y={40 - i % 2} width={12} height={2} fill="var(--aka)" />
          <rect x={x} y={38 - i % 2} width={10} height={2} fill="var(--aka)" opacity={0.8} />
          <rect x={x + 1} y={42 - i % 2} width={8} height={8} fill="var(--muted)" />
          <rect x={x + 4} y={45 - i % 2} width={2} height={2} fill="var(--kin)" />
        </g>
      ))}
      <rect y={50} width={W} height={4} fill="var(--sumi)" />
      {age !== undefined && <g transform={`translate(17 36) scale(${.55+Math.min(age,25)/25*.65})`} shapeRendering="crispEdges"><rect x={-6} y={12} width={12} height={2} fill="#10151e" opacity=".7"/><rect x={-4} y={-12} width={8} height={8} fill="#171c2a"/><rect x={-5} y={-10} width={10} height={3} fill="#29364a"/><rect x={-3} y={-8} width={6} height={4} fill="#e3b18a"/><rect x={-2} y={-7} width={1} height={1} fill="#141a22"/><rect x={2} y={-7} width={1} height={1} fill="#141a22"/>{age>=7&&<rect x={-4} y={-10} width={8} height={2} fill="#b8c8d2"/>}<rect x={-4} y={-4} width={8} height={8} fill={age>=17?"#52735c":age>=13?"#405b85":"#bd7140"}/><rect x={-6} y={-3} width={2} height={7} fill="#29364a"/><rect x={4} y={-3} width={2} height={7} fill="#29364a"/><rect x={-4} y={4} width={8} height={2} fill="#202838"/><rect x={-4} y={6} width={3} height={6} fill="#29364a"/><rect x={1} y={6} width={3} height={6} fill="#29364a"/>{age>=17&&<rect x={5} y={-5} width={2} height={14} fill="#aeb9c7"/>}</g>}
    </svg>
  );
}