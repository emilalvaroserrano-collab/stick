// "One Inch Away From Success" — 9:16 720x1280 30fps.
// A miner gives up one inch before the diamond vein; a second miner keeps digging.
import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Box, Cyl, Ball, CanvasPlane, Surface, INK } from "../style/toon";
import { Look, Pose } from "../style/puppet";
import { Person, Lights, Grade, seg, lerp, clamp, V3 } from "../style/kit";
import { Floor, WallDoor, SideWall, Glow, Shaft, Dust } from "../style/props";
import { Cam, Key, FaceGroup, hand } from "../style/extra";
import { Captions } from "../Main";

const FPS = 30, LEAD = 6, TAIL = 8, WALK = 3.4;
type Ctx = { t: number; f: number };
type Trans = "ghost" | "zoom" | "flash";

/* ---------- scene wrapper ---------- */
const Scene: React.FC<{ start: number; end: number; first?: boolean; trans?: Trans; bg: string; children: (c: Ctx) => React.ReactNode }> = ({ start, end, first, trans = "ghost", bg, children }) => {
  const from = Math.round(start * FPS) - (first ? 0 : LEAD), dur = Math.round(end * FPS) - from + TAIL;
  return <Sequence from={from} durationInFrames={dur} layout="none"><Inner from={from} first={first} trans={trans} bg={bg} children={children} /></Sequence>;
};
const Inner: React.FC<{ from: number; first?: boolean; trans: Trans; bg: string; children: (c: Ctx) => React.ReactNode }> = ({ from, first, trans, bg, children }) => {
  const f = useCurrentFrame(), t = (f + from) / FPS;
  const k = first ? 1 : clamp(f / (LEAD + 2)), ke = Easing.out(Easing.cubic)(k);
  const sc = !first && trans === "zoom" ? lerp(1.35, 1, ke) : 1;
  return (
    <AbsoluteFill style={{ opacity: first || trans === "flash" ? 1 : k, transform: `scale(${sc})`, background: bg, filter: "saturate(1.32) contrast(1.07) brightness(1.02)" }}>
      <ThreeCanvas width={720} height={1280} camera={{ fov: 60, position: [0, 2, 8], near: 0.1, far: 200 }} gl={{ antialias: true }}>
        <color attach="background" args={[bg]} />{children({ t, f })}
      </ThreeCanvas>
      {!first && trans === "flash" ? <AbsoluteFill style={{ background: "#fff", opacity: 1 - clamp(f / 7) }} /> : null}
    </AbsoluteFill>
  );
};

/* ---------- cast ---------- */
const miner: Look = { skin: "#f0c49a", body: "#d9772a", outfit: "shirt", hair: "short", hairColor: "#3a2416", hat: "#f2c21a", shoe: "#241a12" };
const finder: Look = { skin: "#e8b58a", body: "#2f9e6a", outfit: "shirt", hair: "swept", hairColor: "#1b1b2a", hat: "#e5483f", shoe: "#1b1b2a" };

/* ---------- mine props ---------- */
const Beam: React.FC<{ x: number; z?: number; h?: number; w?: number; color?: string }> = ({ x, z = -8.55, h = 8.8, w = 0.46, color = "#6b3f22" }) => (
  <group position={[x, 0, z]}>
    <Box p={[0, h / 2, 0]} s={[w, h, w]} color={color} line={3} />
    <Box p={[0, h - 0.25, 0.42]} s={[w + 0.18, 0.5, 0.9]} color="#7a4a2a" line={3} />
  </group>
);

const Rail: React.FC<{ z: number; len?: number }> = ({ z, len = 18 }) => (
  <group position={[0, 0.05, z]}>
    {[-0.72, 0.72].map((x) => <Box key={x} p={[x, 0.1, -len / 2 + 2]} s={[0.12, 0.14, len]} color="#9aa3b2" line={2} />)}
    {Array.from({ length: 15 }, (_, i) => <Box key={i} p={[0, 0.04, -len / 2 + 2 + i * (len / 15)]} s={[1.9, 0.1, 0.32]} color="#4a2e1a" line={2} />)}
  </group>
);

const Cart: React.FC<{ p: V3; rotY?: number }> = ({ p, rotY = 0 }) => (
  <group position={p} rotation={[0, rotY, 0]}>
    <Box p={[0, 0.85, 0]} s={[2.2, 1.0, 1.5]} color="#6b6f7c" line={3} />
    <Box p={[0, 1.38, 0]} s={[2.3, 0.12, 1.6]} color="#8a8f9c" line={3} />
    <Box p={[0, 0.45, 0]} s={[2.0, 0.35, 1.3]} color="#3f434d" line={2} />
    {[-0.72, 0.72].map((x) => [-0.45, 0.45].map((z) => <Cyl key={`${x}${z}`} p={[x, 0.32, z]} rt={0.32} h={0.16} color="#2b2b33" line={2} rot={[0, 0, Math.PI / 2]} />))}
    {Array.from({ length: 7 }, (_, i) => <Ball key={i} p={[-0.8 + (i % 4) * 0.5, 1.5 + (i % 3) * 0.12, -0.3 + (i % 2) * 0.5]} r={0.18 + (i % 3) * 0.04} color={i % 2 ? "#3b4a5a" : "#7a6a58"} />)}
  </group>
);

const Barrel: React.FC<{ p: V3 }> = ({ p }) => (
  <group position={p}>
    <Cyl p={[0, 0.65, 0]} rt={0.5} rb={0.42} h={1.3} color="#7a4a2a" line={3} />
    {[0.3, 0.65, 1.0].map((y) => <Cyl key={y} p={[0, y, 0]} rt={0.53} h={0.07} color="#3a2a1a" line={2} />)}
  </group>
);

const Crate: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    <Box p={[0, 0.55, 0]} s={[1.1, 1.1, 1.1]} color="#8a5a32" line={3} />
    <Box p={[0, 0.55, 0.57]} s={[0.9, 0.12, 0.04]} color="#4a2e1a" line={1} />
    <Box p={[0, 0.55, 0.57]} s={[0.12, 0.9, 0.04]} color="#4a2e1a" line={1} />
  </group>
);

const Rock: React.FC<{ p: V3; s?: number; color?: string }> = ({ p, s = 1, color = "#4a3a30" }) => (
  <group position={p} scale={s}>
    <Ball p={[0, 0.35, 0]} r={0.7} color={color} s={[1.3, 0.65, 1]} />
    <Ball p={[0.55, 0.22, 0.18]} r={0.4} color="#3a2c24" s={[1.1, 0.7, 1]} />
    <Ball p={[-0.5, 0.2, -0.12]} r={0.34} color="#55443a" s={[1, 0.7, 1]} />
  </group>
);

const Crystal: React.FC<{ p: V3; s?: number; glow?: number }> = ({ p, s = 1, glow = 1 }) => (
  <group position={p} scale={s}>
    <Ball p={[0, 0.1, 0]} r={0.9} color="#2a3a4a" s={[1.6, 0.5, 0.7]} />
    {[
      { x: 0, y: 1.1, z: 0, h: 2.4, r: 0.24, c: "#5fe3ff", rot: [0.1, 0, 0.1] },
      { x: -0.55, y: 0.8, z: 0.1, h: 1.7, r: 0.18, c: "#35c8f0", rot: [0.2, 0, 0.5] },
      { x: 0.55, y: 0.7, z: 0.15, h: 1.5, r: 0.16, c: "#7af0ff", rot: [-0.1, 0, -0.45] },
      { x: 0.18, y: 0.55, z: 0.35, h: 1.1, r: 0.13, c: "#b8f7ff", rot: [0.4, 0, 0.2] },
    ].map((c, i) => (
      <Cyl key={i} p={[c.x, c.y, c.z]} rt={0.01} rb={c.r} h={c.h} color={c.c} line={2} rot={c.rot as V3} />
    ))}
    <Glow p={[0, 1.0, 0.3]} r={2.8 * glow} color="rgba(80,220,255,1)" o={0.65 * glow} />
    <Glow p={[0, 1.4, 0.2]} r={1.4 * glow} color="rgba(255,250,220,1)" o={0.35 * glow} />
  </group>
);

const Pickaxe: React.FC<{ p: V3; rot?: V3; s?: number }> = ({ p, rot, s = 1 }) => (
  <group position={p} rotation={rot} scale={s}>
    <Cyl p={[0, 0.65, 0]} rt={0.055} h={1.3} color="#8a5a32" line={2} />
    <Box p={[0, 1.35, 0]} s={[1.05, 0.13, 0.16]} color="#b8c0cc" line={2} />
    <Box p={[0.5, 1.35, 0]} s={[0.2, 0.34, 0.16]} color="#d8e0ea" line={2} />
    <Box p={[-0.5, 1.35, 0]} s={[0.2, 0.34, 0.16]} color="#d8e0ea" line={2} />
  </group>
);

const Lantern: React.FC<{ p: V3; dim?: number; t?: number }> = ({ p, dim = 1, t = 0 }) => {
  const flick = 0.86 + 0.14 * Math.sin(t * 9.1) + 0.06 * Math.sin(t * 23.7);
  return (
    <group position={p}>
      <Cyl p={[0, 1.3, 0]} rt={0.035} h={2.6} color="#8c92a8" line={2} />
      <Box p={[0, 0, 0]} s={[0.62, 0.72, 0.62]} color="#2b3350" line={3} />
      <Box p={[0, 0, 0.32]} s={[0.44, 0.52, 0.04]} color="#ffe9a8" line={2} />
      <Cyl p={[0, 0.44, 0]} rt={0.34} rb={0.2} h={0.22} color="#3a3a4a" line={2} />
      <Glow p={[0, 0, 0.5]} r={2.6 * dim} color="rgba(255,220,140,1)" o={0.55 * dim * flick} />
      <Shaft p={[0, -2.4, 0.5]} s={[3.6 * dim, 5.2]} rot={[0, 0, 0.1]} color="255,220,140" o={0.14 * dim * flick} />
    </group>
  );
};

const Tally: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <CanvasPlane p={p} s={[2.8 * s, 1.9 * s]} px={[560, 380]} frame="#2a1a12" draw={(c, W, H) => {
    c.fillStyle = "#2a1a12"; c.fillRect(0, 0, W, H); c.strokeStyle = "#e8d8b8"; c.lineWidth = 8; c.lineCap = "round";
    for (let g = 0; g < 5; g++) {
      const x0 = 36 + g * 104;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x0 + i * 18, 70); c.lineTo(x0 + i * 18 + 8, 300); c.stroke(); }
      c.beginPath(); c.moveTo(x0 - 10, 230); c.lineTo(x0 + 72, 120); c.stroke();
    }
    c.fillStyle = "#f2c21a"; c.font = "900 38px Inter, Arial"; c.textAlign = "center"; c.fillText("5 YEARS", W / 2, 350);
  }} />
);

const Cobweb: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => (
  <CanvasPlane p={p} s={[2.4 * s, 2.4 * s]} px={[320, 320]} additive draw={(c, W, H) => {
    c.clearRect(0, 0, W, H); c.strokeStyle = "rgba(230,240,255,.55)"; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(W / 2, H / 2); c.lineTo(W / 2 + Math.cos(a) * W * 0.48, H / 2 + Math.sin(a) * H * 0.48); c.stroke(); }
    for (let r = 0.12; r < 0.5; r += 0.09) { c.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 4; const x = W / 2 + Math.cos(a) * W * r, y = H / 2 + Math.sin(a) * H * r; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  }} />
);

/* ---------- the mine set ---------- */
const MineSet: React.FC<{ t: number; crystal?: number; dim?: number; cobweb?: boolean; warm?: string }> = ({ t, crystal = 0, dim = 1, cobweb = false, warm = "#ffcf8a" }) => (
  <>
    <Lights warm={warm} />
    <Floor kind="plank" a="#5a3320" b="#472817" unit={1.8} w={28} d={34} />
    <WallDoor z={-9} W={28} kind="brick" a="#3a2a24" b="#2e211c" base="#1e1512" unit={1.5} />
    <SideWall x={-11} kind="brick" a="#33251f" b="#281c17" d={30} unit={1.5} />
    <SideWall x={11} kind="brick" a="#33251f" b="#281c17" d={30} unit={1.5} />
    <Box p={[0, 9.4, -3]} s={[28, 0.6, 30]} color="#241813" />
    {[-8.5, -4.2, 0.1, 4.4, 8.7].map((x) => <Beam key={x} x={x} />)}
    <Box p={[0, 8.5, -8.4]} s={[22, 0.45, 0.6]} color="#6b3f22" line={3} />
    <Rail z={1.3} /><Rail z={-3.2} />
    <Cart p={[4.6, 0, -1.6]} rotY={-0.1} />
    <Barrel p={[-8.1, 0, -5.4]} /><Barrel p={[-7.2, 0, -6.1]} /><Barrel p={[7.9, 0, -5.6]} />
    <Crate p={[7.4, 0, -2.2]} s={1.2} /><Crate p={[-8.4, 0, -1.5]} s={0.9} />
    {[[-6.2, -7.4, 0.7], [2.4, -7.8, 0.9], [6.2, -7.2, 0.6], [-2.8, -6.8, 0.5], [8.8, -7.9, 0.8]].map(([x, z, s], i) => <Rock key={i} p={[x, 0, z]} s={s} />)}
    <Lantern p={[-3.4, 6.7, -3.6]} dim={dim} t={t} />
    <Lantern p={[6.2, 6.9, -6.2]} dim={dim * 0.55} t={t + 2} />
    <Tally p={[5.7, 4.6, -8.72]} />
    <SignMine />
    <Crystal p={[-1.6, 2.1, -8.55]} s={Math.max(0.001, crystal)} glow={clamp(crystal)} />
    {cobweb ? <Cobweb p={[-7.4, 7.2, -8.5]} s={1.2} /> : null}
    <Dust t={t} n={18} area={[7, 6, 5]} color="rgba(255,235,190,.8)" />
  </>
);

const SignMine: React.FC = () => (
  <CanvasPlane p={[-6.8, 5.0, -8.7]} s={[2.6, 1.2]} px={[520, 240]} frame="#2a1a12" draw={(c, W, H) => {
    c.fillStyle = "#e8d8b8"; c.fillRect(0, 0, W, H); c.strokeStyle = INK; c.lineWidth = 12; c.strokeRect(6, 6, W - 12, H - 12);
    c.fillStyle = "#3a2a1a"; c.font = "900 88px Inter, Arial"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("MINE 7", W / 2, H / 2 - 10);
    c.fillStyle = "#b02a2a"; c.font = "800 40px Inter, Arial"; c.fillText("DIAMOND VEIN", W / 2, H - 48);
  }} />
);

/* ---------- camera helpers ---------- */
const K1: Key[] = [
  { t: 0, pos: [5.4, 3.4, 10.8], look: [0.2, 2.1, -1.4], fov: 58 },
  { t: 3.0, pos: [3.6, 2.9, 8.8], look: [0.1, 2.0, -1.8], fov: 54 },
  { t: 7.2, pos: [1.2, 2.5, 6.4], look: [0.0, 2.2, -2.4], fov: 50 },
];
const K2: Key[] = [
  { t: 7.2, pos: [4.8, 3.1, 9.8], look: [0.4, 2.0, -2.0], fov: 58 },
  { t: 10.0, pos: [2.6, 2.7, 7.2], look: [-0.4, 2.0, -4.2], fov: 54 },
  { t: 13.4, pos: [1.0, 2.5, 5.6], look: [-1.6, 2.2, -7.6], fov: 48 },
];
const K3: Key[] = [
  { t: 13.4, pos: [2.2, 3.0, 4.4], look: [0.0, 2.9, -1.0], fov: 44 },
  { t: 17.0, pos: [1.3, 2.9, 3.6], look: [0.0, 2.8, -1.0], fov: 40 },
  { t: 21.6, pos: [0.9, 2.8, 3.1], look: [0.0, 2.7, -1.0], fov: 37 },
];
const K4: Key[] = [
  { t: 21.6, pos: [3.6, 3.0, 8.2], look: [0.0, 2.2, -2.0], fov: 56 },
  { t: 24.2, pos: [4.6, 3.2, 9.6], look: [0.0, 2.0, -2.0], fov: 58 },
  { t: 27.6, pos: [5.8, 3.4, 11.2], look: [0.0, 1.9, -2.2], fov: 60 },
];
const K5: Key[] = [
  { t: 27.6, pos: [0.0, 3.0, 2.8], look: [-1.6, 3.0, -8.4], fov: 40 },
  { t: 30.6, pos: [0.0, 3.1, 1.4], look: [-1.6, 3.1, -8.4], fov: 32 },
  { t: 34.1, pos: [0.0, 3.2, 0.6], look: [-1.6, 3.2, -8.4], fov: 28 },
];
const K6: Key[] = [
  { t: 34.1, pos: [4.9, 3.1, 9.8], look: [0.4, 2.0, -2.0], fov: 58 },
  { t: 38.0, pos: [3.2, 2.9, 7.2], look: [-0.2, 2.0, -4.0], fov: 54 },
  { t: 41.3, pos: [1.6, 2.7, 5.2], look: [-1.4, 2.1, -7.0], fov: 48 },
  { t: 44.2, pos: [0.6, 2.5, 3.4], look: [-1.5, 2.2, -8.0], fov: 42 },
  { t: 46.6, pos: [0.2, 2.4, 2.8], look: [-1.5, 2.2, -8.0], fov: 38 },
];
const K7: Key[] = [
  { t: 46.6, pos: [1.0, 2.9, 5.2], look: [0.0, 2.5, -1.0], fov: 50 },
  { t: 49.5, pos: [0.4, 2.8, 3.8], look: [0.0, 2.7, -1.0], fov: 44 },
  { t: 52.5, pos: [0.2, 3.0, 3.1], look: [0.0, 3.1, -1.0], fov: 38 },
  { t: 57.1, pos: [0.0, 3.1, 2.7], look: [0.0, 3.2, -1.0], fov: 34 },
];

/* ---------- S1: five years of digging ---------- */
const S1 = ({ t, f }: Ctx) => {
  const dig = (Math.sin(t * 3.1) + 1) / 2;
  const armR: [number, number] = [lerp(0.12, 0.46, dig), lerp(0.46, 0.8, dig)];
  return (<>
    <Cam t={t} keys={K1} impacts={[[2.4, 0.025], [4.7, 0.025]]} />
    <MineSet t={t} crystal={0} dim={1} />
    <Person p={[0, 0, -1.0]} h={3.4} look={miner} f={f} pose={{ mood: t > 5.6 ? "worry" : "deadpan", arms: "down", armR, armRK: 1, armL: [-0.18, 0.42], armLK: 1, hunch: t > 5.6 ? 0.3 : 0, sweat: t > 5.6 ? 0.5 : 0 }} />
    <FaceGroup p={[0, 0, -1.0]}><Pickaxe p={hand(3.4, armR, 0, false, 0.14)} rot={[0, 0, lerp(-0.7, 0.9, dig)]} s={0.95} /></FaceGroup>
    {t > 2.2 && t < 2.7 ? <Glow p={[0.9, 0.4, -1.4]} r={1.2} color="rgba(255,240,190,1)" o={0.5 * (1 - (t - 2.2) / 0.5)} /> : null}
  </>);
};

/* ---------- S2: chasing the blue spark ---------- */
const S2 = ({ t, f }: Ctx) => {
  const walkK = seg(t, 7.6, 10.4, Easing.inOut(Easing.sin));
  const x = lerp(1.8, -2.2, walkK), z = lerp(-1.6, -4.4, walkK);
  const moving = t > 7.6 && t < 10.4;
  const dist = Math.hypot(x - 1.8, z + 1.6);
  return (<>
    <Cam t={t} keys={K2} />
    <MineSet t={t} crystal={0} dim={1} />
    <Glow p={[-2.8, 2.2, -8.3]} r={2.4} color="rgba(70,210,255,1)" o={0.18 + 0.06 * Math.sin(t * 3)} />
    <Person p={[x, 0, z]} h={3.3} look={miner} f={f} pose={{ mood: t > 10.4 ? "shock" : "deadpan", walk: moving ? dist * WALK : undefined, speed: moving ? 0.8 : 0, flip: true, lookX: t > 10.4 ? -1 : 0, hunch: 0.1, arms: "down" }} />
  </>);
};

/* ---------- S3: the lamp dims ---------- */
const S3 = ({ t, f }: Ctx) => {
  const dim = lerp(1, 0.22, seg(t, 13.8, 20.8, Easing.inOut(Easing.sin)));
  return (<>
    <Cam t={t} keys={K3} />
    <MineSet t={t} crystal={0} dim={dim} />
    <Person p={[0, 0, -0.6]} h={4.1} look={miner} f={f} pose={{ mood: "worry", sweat: 0.8, hunch: 0.7, arms: "down", armL: [-0.2, 0.36], armLK: 1, armR: [0.2, 0.36], armRK: 1, lookX: t > 19 ? 0.6 : -0.2, tilt: 0.04 }} />
    <Glow p={[-3.4, 5.0, -3.1]} r={3.2 * dim} color="rgba(255,220,140,1)" o={0.35 * dim} />
  </>);
};

/* ---------- S4: packing up and walking away ---------- */
const S4 = ({ t, f }: Ctx) => {
  const walkK = seg(t, 22.2, 25.4, Easing.inOut(Easing.sin));
  const x = lerp(0.4, -7.2, walkK), z = lerp(-1.4, -2.2, walkK);
  const moving = t > 22.2 && t < 25.4;
  const dist = Math.hypot(x - 0.4, z + 1.4);
  return (<>
    <Cam t={t} keys={K4} />
    <MineSet t={t} crystal={0} dim={0.8} />
    <Glow p={[-1.6, 2.4, -8.3]} r={2.2} color="rgba(70,210,255,1)" o={0.14 + 0.05 * Math.sin(t * 2.2)} />
    <Person p={[x, 0, z]} h={3.3} look={miner} f={f} pose={{ mood: "worry", walk: moving ? dist * WALK : undefined, speed: moving ? 0.9 : 0, flip: true, arms: moving ? "down" : "hold", armL: [-0.3, 0.38], armLK: 1, hunch: 0.45, lookX: 0.4 }} />
    {!moving && t < 22.2 ? <Pickaxe p={[-0.9, 0, -0.2]} rot={[0, 0.4, 1.35]} s={0.9} /> : null}
    <Dust t={t + 8} n={10} area={[5, 2, 4]} color="rgba(220,210,190,.55)" fall />
  </>);
};

/* ---------- S5: one inch deeper ---------- */
const S5 = ({ t, f }: Ctx) => {
  const k = seg(t, 28.2, 33.4, Easing.inOut(Easing.sin));
  const bloom = 0.2 + 1.2 * k;
  return (<>
    <Cam t={t} keys={K5} impacts={[[32.8, 0.02]]} />
    <MineSet t={t} crystal={bloom} dim={0.35} />
    <Glow p={[-1.6, 3.4, -8.1]} r={3.6 * bloom} color="rgba(120,235,255,1)" o={0.45 * clamp(bloom)} />
    <Glow p={[-1.6, 3.2, -8.0]} r={1.6 * bloom} color="rgba(255,245,210,1)" o={0.5 * clamp(bloom)} />
    <Shaft p={[-1.6, 4.2, -7.8]} s={[2.2 * bloom, 6]} rot={[0, 0, 0.1]} color="150,235,255" o={0.16 * clamp(bloom)} />
    {Array.from({ length: 12 }, (_, i) => { const u = (t * 0.4 + i * 0.13) % 1; return <Glow key={i} p={[-1.6 + Math.sin(i * 9.1) * 1.4, 1.6 + u * 4.2, -7.7 + Math.cos(i * 5.7) * 0.5]} r={0.1} color="rgba(200,250,255,1)" o={0.8 * (1 - u)} />; })}
  </>);
};

/* ---------- S6: the second miner ---------- */
const S6 = ({ t, f }: Ctx) => {
  const walkK = seg(t, 34.6, 38.2, Easing.inOut(Easing.sin));
  const x = lerp(3.0, -1.2, walkK), z = lerp(-1.6, -4.2, walkK);
  const moving = t > 34.6 && t < 38.2;
  const dist = Math.hypot(x - 3.0, z + 1.6);
  const dig = t > 41.2 ? (Math.sin((t - 41.2) * 4.2) + 1) / 2 : 0;
  const armR: [number, number] = [lerp(0.12, 0.46, dig), lerp(0.46, 0.8, dig)];
  const hit = t > 44.3;
  return (<>
    <Cam t={t} keys={K6} impacts={[[44.3, 0.05]]} />
    <MineSet t={t} crystal={hit ? 1.15 : 0.55} dim={0.7} cobweb />
    <Glow p={[-1.6, 2.6, -8.2]} r={hit ? 4.2 : 2.2} color="rgba(80,220,255,1)" o={hit ? 0.5 : 0.18} />
    {hit ? <Glow p={[-1.6, 2.8, -8.0]} r={2.0} color="rgba(255,250,220,1)" o={0.55} /> : null}
    <Person p={[x, 0, z]} h={3.3} look={finder} f={f} pose={{ mood: hit ? "grin" : t > 41.2 ? "deadpan" : "smile", walk: moving ? dist * WALK : undefined, speed: moving ? 0.85 : 0, flip: true, armR: t > 41.2 ? armR : undefined, armRK: t > 41.2 ? 1 : 0, armL: t > 41.2 ? [-0.18, 0.42] : undefined, armLK: 1, hunch: t > 41.2 ? 0.25 : 0.05, sweat: t > 41.2 ? 0.5 : 0 }} />
    {t > 41.2 ? <FaceGroup p={[x, 0, z]}><Pickaxe p={hand(3.3, armR, 0, true, 0.14)} rot={[0, 0, lerp(-0.7, 0.9, dig)]} s={0.9} /></FaceGroup> : null}
    {hit ? <Glow p={[-1.4, 2.3, -7.6]} r={2.8} color="rgba(180,245,255,1)" o={0.35 * Math.max(0, 1 - (t - 44.3) * 0.6)} /> : null}
  </>);
};

/* ---------- S7: payoff ---------- */
const S7 = ({ t, f }: Ctx) => {
  const raise = seg(t, 47.0, 48.2, Easing.out(Easing.back(2)));
  const close = seg(t, 51.0, 52.2, Easing.inOut(Easing.sin));
  return (<>
    <Cam t={t} keys={K7} />
    <MineSet t={t} crystal={1.2} dim={0.9} warm="#ffe2a8" />
    <Glow p={[0, 2.6, -2]} r={5.2} color="rgba(255,225,150,1)" o={0.18 + 0.05 * Math.sin(t * 2)} />
    <Person p={[0, 0, -0.8]} h={lerp(3.4, 5.4, close)} look={finder} f={f} pose={{ mood: t > 48.2 ? "grin" : "smile", arms: t > 47.0 ? "up" : "down", armR: [0.16, 0.92], armRK: raise, armL: [-0.16, 0.92], armLK: raise, hunch: 0, lookX: 0 }} />
    <FaceGroup p={[0, 0, -0.8]}><Crystal p={hand(lerp(3.4, 5.4, close), [0.02, 1.18], 0, false, 0.2)} s={0.32} glow={1.2} /></FaceGroup>
    {Array.from({ length: 10 }, (_, i) => { const u = (t * 0.5 + i * 0.17) % 1; return <Glow key={i} p={[Math.sin(i * 7.3) * 2.2, 1.0 + u * 5.0, -1.4 + Math.cos(i * 4.1) * 1.0]} r={0.09} color="rgba(255,240,180,1)" o={0.7 * (1 - u)} />; })}
  </>);
};

/* ---------- composition ---------- */
export const Diamond: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Scene first start={0} end={7.2} bg="#241813">{(c) => <S1 {...c} />}</Scene>
      <Scene start={7.2} end={13.4} bg="#241813" trans="ghost">{(c) => <S2 {...c} />}</Scene>
      <Scene start={13.4} end={21.6} bg="#241813" trans="ghost">{(c) => <S3 {...c} />}</Scene>
      <Scene start={21.6} end={27.6} bg="#241813" trans="ghost">{(c) => <S4 {...c} />}</Scene>
      <Scene start={27.6} end={34.1} bg="#101c24" trans="flash">{(c) => <S5 {...c} />}</Scene>
      <Scene start={34.1} end={46.6} bg="#241813" trans="ghost">{(c) => <S6 {...c} />}</Scene>
      <Scene start={46.6} end={57.1} bg="#2a1c14" trans="ghost">{(c) => <S7 {...c} />}</Scene>
      <Grade t={f / FPS} shaft tint="rgba(255,180,100,0.05)" />
      <Captions />
      {void f}
    </AbsoluteFill>
  );
};
