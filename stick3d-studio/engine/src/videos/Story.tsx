// Generic 9:16 stick-figure story renderer for Stickman Studio.
// Input: a storyboard JSON (scenes with set / shot / cast / action) + word timings.
// The route generates the storyboard and passes it via --props; this file stays fixed.
import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, Easing } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { Box, Cyl, Ball, CanvasPlane, INK } from "../style/toon";
import { Look, Pose } from "../style/puppet";
import { Person, Lights, Grade, Desk, seg, lerp, clamp, V3 } from "../style/kit";
import {
  Floor, WallDoor, SideWall, Glow, Shaft, Dust, Plant,
  Shelf, Frame, WindowCity, Lamp, Monitor, Chair, Rug,
} from "../style/props";
import { Cam, Key, FaceGroup, hand, Building, StreetLamp, Bench, Taxi, Stars, Bin, Hydrant } from "../style/extra";

export const FPS = 30, LEAD = 6, TAIL = 8, WALK = 3.4;

export type Word = { word: string; start: number; end: number };
export type SetName = "mine" | "forest" | "city" | "room" | "ship" | "void";
export type ShotName = "wide" | "medium" | "close" | "low" | "high";
export type ActionName = "idle" | "walk" | "run" | "dig" | "point" | "shock" | "celebrate" | "talk" | "hold" | "shrug" | "sad";
export type PresetName = "miner" | "finder" | "worker" | "sailor" | "kid" | "narrator" | "woman";

export type CastMember = {
  preset?: PresetName;
  x?: number;
  z?: number;
  from?: [number, number];
  to?: [number, number];
  action?: ActionName;
  flip?: boolean;
  h?: number;
  mood?: Pose["mood"];
  prop?: "pickaxe" | "lantern" | "crystal" | "none";
};

export type Scene = {
  start: number;
  end: number;
  set: SetName;
  time?: "day" | "dusk" | "night";
  shot?: ShotName;
  cast?: CastMember[];
  extras?: string[];
  focus?: V3;
  transition?: "cut" | "ghost" | "flash" | "zoom";
};

export type StoryProps = {
  duration: number;
  scenes: Scene[];
  words: Word[];
  tokens?: string[];
  title?: string;
};

export const DEFAULT_STORY: StoryProps = {
  duration: 8,
  words: [{ word: "A", start: 0, end: 0.2 }, { word: "story", start: 0.2, end: 0.8 }],
  scenes: [{ start: 0, end: 8, set: "mine", shot: "wide", cast: [{ preset: "miner", action: "idle" }] }],
};

/* ------------------------------------------------------------------ looks */
export const LOOKS: Record<PresetName, Look> = {
  miner: { skin: "#f0c49a", body: "#d9772a", outfit: "shirt", hair: "short", hairColor: "#3a2416", hat: "#f2c21a", shoe: "#241a12" },
  finder: { skin: "#e8b58a", body: "#2f9e6a", outfit: "shirt", hair: "swept", hairColor: "#1b1b2a", hat: "#e5483f", shoe: "#1b1b2a" },
  worker: { skin: "#f6d3b0", body: "#3f7bff", outfit: "shirt", hair: "short", hairColor: "#241a12", shoe: "#1b1b2a" },
  sailor: { skin: "#f2c9a4", body: "#1f3f7a", outfit: "shirt", hair: "short", hairColor: "#241a12", hat: "#f4f0e2", shoe: "#1b1b2a" },
  kid: { skin: "#f8d7b8", body: "#f2c21a", outfit: "shirt", hair: "short", hairColor: "#3a2416", shoe: "#1b1b2a" },
  narrator: { skin: "#e8c2a0", body: "#2b3350", outfit: "suit", tie: "#c0392b", hair: "swept", hairColor: "#1b1b2a", shoe: "#1b1b2a" },
  woman: { skin: "#f2c9a4", body: "#2f9e8a", outfit: "blazer", hair: "bob", hairColor: "#241a12", shoe: "#1b1b2a" },
};

/* ------------------------------------------------------------------ props */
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

export const Crystal: React.FC<{ p: V3; s?: number; glow?: number }> = ({ p, s = 1, glow = 1 }) => (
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

export const Pickaxe: React.FC<{ p: V3; rot?: V3; s?: number }> = ({ p, rot, s = 1 }) => (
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
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(W / 2, H / 2); c.lineTo(W / 2 + Math.cos(a) * W * 0.48, H / 2 + Math.sin(a) * W * 0.48); c.stroke(); }
    for (let r = 0.12; r < 0.5; r += 0.09) { c.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 4; const x = W / 2 + Math.cos(a) * W * r, y = H / 2 + Math.sin(a) * H * r; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  }} />
);

const SignMine: React.FC = () => (
  <CanvasPlane p={[-6.8, 5.0, -8.7]} s={[2.6, 1.2]} px={[520, 240]} frame="#2a1a12" draw={(c, W, H) => {
    c.fillStyle = "#e8d8b8"; c.fillRect(0, 0, W, H); c.strokeStyle = INK; c.lineWidth = 12; c.strokeRect(6, 6, W - 12, H - 12);
    c.fillStyle = "#3a2a1a"; c.font = "900 88px Inter, Arial"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("MINE 7", W / 2, H / 2 - 10);
    c.fillStyle = "#b02a2a"; c.font = "800 40px Inter, Arial"; c.fillText("DIAMOND VEIN", W / 2, H - 48);
  }} />
);

/* ------------------------------------------------------------------ sets */
const MineSet: React.FC<{ t: number; crystal?: number; dim?: number; cobweb?: boolean; warm?: string }> = ({ t, crystal = 0, dim = 1, cobweb = false, warm = "#ffcf8a" }) => (
  <>
    <Lights warm={warm} />
    <pointLight position={[-3.4, 6.0, -2.8]} intensity={2.2 * dim} distance={16} color="#ffcf8a" />
    <pointLight position={[4.0, 3.2, 2.0]} intensity={0.7} distance={14} color="#6fb6ff" />
    <Floor kind="plank" a="#5a3320" b="#472817" unit={1.8} w={28} d={34} />
    <WallDoor z={-9} W={28} kind="brick" a="#3a2a24" b="#2e211c" base="#1e1512" unit={1.5} />
    <SideWall x={-11} kind="brick" a="#33251f" b="#281c17" d={30} unit={1.5} />
    <SideWall x={11} kind="brick" a="#33251f" b="#281c17" d={30} unit={1.5} />
    <Box p={[0, 9.4, -3]} s={[28, 0.6, 30]} color="#241813" />
    {[-8.5, -4.2, 0.1, 4.4, 8.7].map((x) => <Beam key={x} x={x} />)}
    <Box p={[0, 8.5, -8.4]} s={[22, 0.45, 0.6]} color="#6b3f22" line={3} />
    <Rail z={1.3} /><Rail z={-3.2} />
    <Cart p={[3.4, 0, -2.6]} rotY={-0.12} />
    <Barrel p={[-8.1, 0, -5.4]} /><Barrel p={[-7.2, 0, -6.1]} /><Barrel p={[7.9, 0, -5.6]} />
    <Crate p={[7.4, 0, -2.2]} s={1.2} /><Crate p={[-8.4, 0, -1.5]} s={0.9} /><Crate p={[-7.7, 0, -1.4]} s={0.7} />
    {[[-6.2, -7.4, 0.7], [2.4, -7.8, 0.9], [6.2, -7.2, 0.6], [-2.8, -6.8, 0.5], [8.8, -7.9, 0.8]].map(([x, z, s], i) => <Rock key={i} p={[x, 0, z]} s={s} />)}
    <Lantern p={[-3.4, 6.7, -3.6]} dim={dim} t={t} />
    <Lantern p={[6.2, 6.9, -6.2]} dim={dim * 0.55} t={t + 2} />
    <Tally p={[5.7, 4.6, -8.72]} />
    <SignMine />
    <Crystal p={[-2.3, 2.1, -8.55]} s={Math.max(0.001, crystal)} glow={clamp(crystal)} />
    {cobweb ? <Cobweb p={[-7.4, 7.2, -8.5]} s={1.2} /> : null}
    <Dust t={t} n={18} area={[7, 6, 5]} color="rgba(255,235,190,.8)" />
  </>
);

const Tree: React.FC<{ p: V3; s?: number; leaf?: string; trunk?: string }> = ({ p, s = 1, leaf = "#3f8a3a", trunk = "#5a4030" }) => (
  <group position={p} scale={s}>
    <Cyl p={[0, 2.4, 0]} rt={0.24} rb={0.42} h={4.8} color={trunk} line={3} />
    <Cyl p={[-0.55, 4.1, 0]} rt={0.12} rb={0.2} h={2.0} color={trunk} line={2} rot={[0, 0, 0.5]} />
    <Cyl p={[0.55, 4.3, 0]} rt={0.1} rb={0.18} h={2.1} color={trunk} line={2} rot={[0, 0, -0.5]} />
    {[
      [0, 5.6, 0, 2.2], [-1.5, 5.2, 0.2, 1.5], [1.5, 5.4, -0.1, 1.6], [-0.8, 6.6, -0.2, 1.4], [0.9, 6.7, 0.2, 1.5],
    ].map(([x, y, z, r], i) => (
      <Ball key={i} p={[x, y, z]} r={r} color={i % 2 ? "#4c9a42" : leaf} s={[1.15, 0.92, 1.05]} />
    ))}
  </group>
);

const Sky: React.FC<{ top: string; bottom: string; sun?: string; sunX?: number; sunY?: number; clouds?: boolean }> = ({ top, bottom, sun, sunX = 0.72, sunY = 0.28, clouds = true }) => (
  <CanvasPlane p={[0, 13, -32]} s={[90, 46]} px={[640, 340]} draw={(c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (sun) {
      const sx = W * sunX, sy = H * sunY;
      const rg = c.createRadialGradient(sx, sy, 0, sx, sy, W * 0.24); rg.addColorStop(0, "rgba(255,250,220,1)"); rg.addColorStop(0.16, sun); rg.addColorStop(1, "rgba(255,220,150,0)");
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
      c.fillStyle = "rgba(255,252,235,.95)"; c.beginPath(); c.arc(sx, sy, W * 0.045, 0, 7); c.fill();
    }
    if (clouds) {
      c.fillStyle = "rgba(255,255,255,.5)";
      for (let i = 0; i < 7; i++) {
        const x = ((i * 137) % 600) + 20, y = 30 + ((i * 53) % 110);
        c.beginPath(); c.ellipse(x, y, 46, 13, 0, 0, 7); c.ellipse(x + 30, y - 8, 26, 12, 0, 0, 7); c.ellipse(x - 30, y - 4, 22, 10, 0, 0, 7); c.fill();
      }
    }
  }} />
);

const ForestSet: React.FC<{ t: number; time?: string }> = ({ t, time = "day" }) => {
  const night = time === "night";
  const dusk = time === "dusk";
  return (
    <>
      <Lights warm={night ? "#9ab8ff" : dusk ? "#ffd0a0" : "#fff2d8"} />
      <Sky top={night ? "#0a1430" : dusk ? "#3a2a6a" : "#6fb9e8"} bottom={night ? "#1a2a4a" : dusk ? "#ff9a5a" : "#cfeaff"} sun={night ? undefined : dusk ? "rgba(255,170,90,.85)" : "rgba(255,236,160,.75)"} sunX={0.72} sunY={dusk ? 0.42 : 0.24} clouds={!night} />
      {night ? <Stars p={[0, 0, -31]} s={[70, 34]} t={t} top="#081226" bottom="#14264a" /> : null}
      <Floor kind="carpet" a={night ? "#24452c" : "#5a9a3e"} b={night ? "#1c3824" : "#4c8a34"} unit={2.2} w={44} d={44} />
      {/* road */}
      <Box p={[1.4, 0.04, -2]} s={[8.6, 0.08, 44]} color="#3b404b" line={2} />
      <Box p={[1.4, 0.09, -2]} s={[0.14, 0.02, 44]} color="#f2c21a" line={1} />
      {Array.from({ length: 12 }, (_, i) => <Box key={i} p={[-2.9, 0.09, 8 - i * 3.2]} s={[0.12, 0.02, 1.6]} color="#e8e8ee" line={1} />)}
      {/* hills + trees */}
      <Ball p={[-9, 1.4, -26]} r={9} color={night ? "#1c3a26" : "#4f8a48"} s={[1.7, 0.42, 1]} />
      <Ball p={[10, 1.0, -28]} r={8} color={night ? "#193322" : "#467f40"} s={[1.5, 0.4, 1]} />
      <Tree p={[-6.2, 0, -4.5]} s={1.15} leaf={night ? "#1f4a2c" : "#3f8a3a"} />
      <Tree p={[7.6, 0, -8]} s={0.85} leaf={night ? "#1b4026" : "#4c9a42"} />
      <Tree p={[-8.8, 0, -12]} s={0.7} leaf={night ? "#173a22" : "#357a32"} />
      {/* fence */}
      {Array.from({ length: 16 }, (_, i) => <Box key={i} p={[-4.6, 0.55, 8 - i * 2.4]} s={[0.12, 1.1, 0.12]} color="#8a6a4a" line={2} />)}
      <Box p={[-4.6, 0.9, -6]} s={[0.08, 0.1, 34]} color="#8a6a4a" line={2} />
      <Box p={[-4.6, 0.55, -6]} s={[0.08, 0.1, 34]} color="#8a6a4a" line={2} />
      <Plant p={[-3.2, 0, -2.4]} s={0.9} pot="#8a5a32" />
      <Dust t={t} n={12} area={[9, 4, 5]} color={night ? "rgba(180,210,255,.55)" : "rgba(255,240,200,.65)"} />
    </>
  );
};

const CitySet: React.FC<{ t: number; time?: string }> = ({ t, time = "night" }) => {
  const night = time === "night";
  return (
    <>
      <Lights warm={night ? "#9ab8ff" : "#fff2d8"} />
      <Sky top={night ? "#060c20" : "#5a9ac8"} bottom={night ? "#1a2350" : "#cfeaff"} sun={night ? undefined : "rgba(255,230,170,.7)"} sunX={0.3} sunY={0.2} clouds={!night} />
      {night ? <Stars p={[0, 0, -31]} s={[70, 34]} t={t} top="#050a1c" bottom="#16204a" /> : null}
      <Floor kind="tile" a="#5a5f6a" b="#4a4f5a" unit={2.2} w={34} d={34} />
      {[-11, -6.2, -1.2, 4.2, 9.2].map((x, i) => <Building key={x} p={[x, 0, -13 - (i % 2) * 2]} s={[4.4, 9 + (i % 3) * 2.4, 3]} color={["#3a4a6a", "#4a3a5a", "#2f4a5a", "#4a4450", "#33405a"][i]} face="+z" seed={i + 3} />)}
      <Box p={[0, 0.05, 2]} s={[26, 0.1, 8]} color="#2f333d" line={2} />
      {Array.from({ length: 8 }, (_, i) => <Box key={i} p={[-9 + i * 2.6, 0.12, 2]} s={[1.2, 0.03, 0.14]} color="#e8d8a0" line={1} />)}
      <StreetLamp p={[-5.2, 0, 1.2]} h={5.4} on={night ? 1 : 0} />
      <StreetLamp p={[5.2, 0, 1.2]} h={5.4} on={night ? 1 : 0} flip />
      <Bench p={[-3.2, 0, -1.6]} rotY={0.1} />
      <Bin p={[3.4, 0, -0.6]} color="#2f6c5a" />
      <Hydrant p={[2.2, 0, 0.6]} />
      <Taxi p={[5.8, 0, -3.4]} rotY={Math.PI / 2} color="#f2c21a" />
      <Dust t={t} n={10} area={[10, 4, 5]} color={night ? "rgba(180,210,255,.45)" : "rgba(255,240,200,.55)"} />
    </>
  );
};

const RoomSet: React.FC<{ t: number; time?: string }> = ({ t }) => (
  <>
    <Lights warm="#ffe2b0" />
    <Floor kind="plank" a="#8a5a32" b="#7a4a28" unit={1.8} w={18} d={22} />
    <WallDoor z={-7} W={18} kind="plain" a="#d8c4a8" b="#c8b498" base="#6a4a32" unit={2.2} />
    <SideWall x={-9} kind="plain" a="#c8b498" b="#b8a488" d={22} unit={2.2} />
    <SideWall x={9} kind="plain" a="#c8b498" b="#b8a488" d={22} unit={2.2} />
    <WindowCity p={[0, 3.4, -6.92]} s={[4.4, 2.6]} dusk />
    <Frame p={[-5.4, 3.4, -6.9]} s={[1.8, 2.2]} art={2} />
    <Frame p={[5.4, 3.4, -6.9]} s={[1.6, 2.0]} art={5} />
    <Desk p={[2.6, 0, -3.2]} w={4.2} />
    <Monitor p={[2.6, 1.1, -3.2]} screen="#1c2a5a" />
    <Chair p={[2.6, 0, -1.8]} rotY={Math.PI} color="#3b4a6a" />
    <Shelf p={[-5.6, 0, -6.4]} w={4.4} rows={4} seed={4} />
    <Plant p={[-7.0, 0, -2.4]} s={1.15} />
    <Rug p={[0, 0.02, -2.6]} s={[7, 4.4]} a="#8a3a3a" b="#6a2a2a" />
    <Lamp p={[5.2, 0, -2.2]} h={3.2} color="#ffe9a8" />
    <Dust t={t} n={8} area={[5, 3, 4]} color="rgba(255,240,200,.55)" />
  </>
);

const ShipSet: React.FC<{ t: number; time?: string }> = ({ t, time = "night" }) => {
  const night = time === "night";
  return (
    <>
      <Lights warm={night ? "#9ab8ff" : "#fff2d8"} />
      <Sky top={night ? "#071226" : "#5a9ac8"} bottom={night ? "#1a2a4a" : "#cfeaff"} sun={night ? undefined : "rgba(255,230,170,.7)"} sunX={0.25} sunY={0.3} clouds={!night} />
      {night ? <Stars p={[0, 0, -31]} s={[70, 34]} t={t} top="#050a1c" bottom="#16204a" /> : null}
      {/* ocean */}
      <Box p={[0, -0.6, -14]} s={[80, 1.2, 44]} color={night ? "#0a2a4a" : "#2f8ab8"} line={2} />
      {Array.from({ length: 10 }, (_, i) => <Box key={i} p={[-12 + i * 2.7, -0.1, -8 - (i % 3) * 2]} s={[1.6, 0.06, 0.3]} color={night ? "#1a4a6a" : "#7fd0e8"} line={1} />)}
      {/* deck */}
      <Floor kind="plank" a="#8a5a32" b="#754a28" unit={1.6} w={16} d={18} />
      <Box p={[0, 0.5, -6]} s={[16, 0.8, 0.3]} color="#6a3f22" line={3} />
      {Array.from({ length: 9 }, (_, i) => <Box key={i} p={[-7 + i * 1.75, 0.9, -6]} s={[0.14, 1.2, 0.14]} color="#8a5a32" line={2} />)}
      <Box p={[0, 1.5, -6]} s={[15.5, 0.12, 0.18]} color="#8a5a32" line={2} />
      {/* mast + sail */}
      <Cyl p={[0, 5.2, -4.8]} rt={0.18} rb={0.28} h={10.4} color="#6a4526" line={3} />
      <Cyl p={[0, 8.6, -4.8]} rt={0.1} h={6.4} color="#6a4526" line={2} rot={[0, 0, Math.PI / 2]} />
      <CanvasPlane p={[0, 6.3, -4.7]} s={[5.2, 4.2]} px={[420, 360]} draw={(c, W, H) => {
        c.fillStyle = "#efe2c0"; c.beginPath(); c.moveTo(10, 10); c.quadraticCurveTo(W * 0.55, H * 0.18, W - 10, 10); c.lineTo(W - 10, H - 10); c.quadraticCurveTo(W * 0.55, H * 0.82, 10, H - 10); c.closePath(); c.fill();
        c.strokeStyle = "#c8b48a"; c.lineWidth = 6; c.stroke(); c.strokeStyle = "rgba(120,90,50,.35)"; c.lineWidth = 3;
        for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(10, 10 + i * H / 5); c.quadraticCurveTo(W * 0.55, H * 0.18 + i * H / 5, W - 10, 10 + i * H / 5); c.stroke(); }
      }} />
      {/* ropes */}
      {[-1, 1].map((sx) => <Cyl key={sx} p={[sx * 3.2, 5.0, -4.7]} rt={0.025} h={8.4} color="#c8b48a" line={1} rot={[0.1, 0, sx * 0.55]} />)}
      <Barrel p={[-6.2, 0, -2.4]} /><Barrel p={[-5.4, 0, -2.9]} /><Crate p={[6.2, 0, -2.6]} s={1.1} />
      <Lantern p={[-4.6, 4.0, -3.2]} dim={night ? 1 : 0.35} t={t} />
      <Dust t={t} n={12} area={[9, 4, 5]} color={night ? "rgba(180,210,255,.5)" : "rgba(255,240,200,.6)"} />
    </>
  );
};

const VoidSet: React.FC<{ t: number }> = ({ t }) => (
  <>
    <Lights warm="#c8b8ff" />
    <Ball p={[0, -1.4, -2]} r={4.6} color="#1a1a2e" s={[1.4, 0.18, 1]} />
    <Cyl p={[0, -0.2, -2]} rt={2.6} rb={2.9} h={0.4} color="#2a2a4a" line={3} />
    <Glow p={[0, 0.4, -2]} r={5.2} color="rgba(140,120,255,1)" o={0.35} />
    <Shaft p={[0, 5.2, -2]} s={[4.0, 7]} color="160,150,255" o={0.12} />
    {Array.from({ length: 24 }, (_, i) => <Glow key={i} p={[Math.sin(i * 7.3) * 6, 0.4 + ((t * 0.4 + i * 0.17) % 1) * 6, -2 + Math.cos(i * 4.1) * 3]} r={0.06} color="rgba(190,180,255,1)" o={0.8} />)}
    <Dust t={t} n={16} area={[7, 6, 4]} color="rgba(190,180,255,.7)" />
  </>
);

/* ------------------------------------------------------------------ camera */
function camKeys(shot: ShotName, x: number, z: number, dur: number, focusY?: number, h = 3.25): Key[] {
  const spec = {
    wide:   { d: 10.6, y: h * 0.95, fov: 60, look: h * 0.48 },
    medium: { d: 6.6, y: h * 0.82, fov: 52, look: h * 0.55 },
    close:  { d: 3.7, y: h * 0.86, fov: 40, look: h * 0.64 },
    low:    { d: 6.2, y: h * 0.27, fov: 56, look: h * 0.6 },
    high:   { d: 8.0, y: h * 2.0, fov: 54, look: h * 0.42 },
  }[shot];
  const ly = focusY ?? spec.look;
  const a = { t: 0, pos: [x + spec.d * 0.28, spec.y, z + spec.d] as V3, look: [x, ly, z] as V3, fov: spec.fov };
  const b = { t: dur * 0.55, pos: [x + spec.d * 0.18, spec.y + 0.08, z + spec.d * 0.86] as V3, look: [x, ly + 0.05, z] as V3, fov: spec.fov - 2 };
  const c = { t: dur, pos: [x + spec.d * 0.1, spec.y + 0.14, z + spec.d * 0.74] as V3, look: [x, ly + 0.1, z] as V3, fov: spec.fov - 4 };
  return [a, b, c];
}

/* ------------------------------------------------------------------ acting */
function actionPose(c: CastMember, t: number, u: number, moving: number): Omit<Pose, "t"> {
  const mood = c.mood ?? "deadpan";
  switch (c.action) {
    case "walk":
      return { mood, walk: moving * WALK, speed: 0.85, arms: "down", hunch: 0.05 };
    case "run":
      return { mood: "worry", walk: moving * WALK * 1.35, speed: 1, arms: "down", hunch: 0.2, sweat: 0.4 };
    case "dig": {
      const dig = (Math.sin(t * 4.2) + 1) / 2;
      return { mood: "deadpan", arms: "down", armR: [lerp(0.24, 0.42, dig), lerp(0.52, 0.74, dig)], armRK: 1, armL: [-0.16, 0.4], armLK: 1, hunch: 0.28, sweat: 0.35 };
    }
    case "point":
      return { mood, arms: "point", armR: [0.42, 0.72], armRK: 1, lookX: 0.6, hunch: 0.05 };
    case "shock":
      return { mood: "shock", arms: "up", air: Math.sin(u * Math.PI) * 0.18, sweat: 0.5, hunch: 0 };
    case "celebrate":
      return { mood: "grin", arms: "up", squash: Math.sin(u * Math.PI * 4) * 0.03, hunch: 0 };
    case "talk":
      return { mood: "smile", arms: "chest", armR: [0.28, 0.56], armRK: 1, armL: [-0.24, 0.5], armLK: 1, lookX: 0.2 };
    case "hold":
      return { mood: "smile", arms: "hold", armL: [-0.22, 0.48], armLK: 1, armR: [0.22, 0.48], armRK: 1 };
    case "shrug":
      return { mood: "deadpan", arms: "shrug", hunch: 0.12 };
    case "sad":
      return { mood: "worry", arms: "down", hunch: 0.55, sweat: 0.5, tilt: 0.05 };
    default:
      return { mood, arms: "down", hunch: 0.05 };
  }
}

const Actor: React.FC<{ c: CastMember; t: number; f: number; start: number; end: number }> = ({ c, t, f, start, end }) => {
  const dur = Math.max(0.001, end - start);
  const u = clamp((t - start) / dur);
  const e = Easing.inOut(Easing.sin)(u);
  const from = c.from ?? [c.x ?? 0, c.z ?? -1];
  const to = c.to ?? [c.x ?? 0, c.z ?? -1];
  const x = lerp(from[0], to[0], e), z = lerp(from[1], to[1], e);
  const moving = Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.01 && (c.action === "walk" || c.action === "run") ? Math.hypot(x - from[0], z - from[1]) : 0;
  const h = c.h ?? 3.25;
  const pose = { ...actionPose(c, t, u, moving), flip: c.flip, t };
  const prop = c.prop ?? (c.action === "dig" ? "pickaxe" : "none");
  const look = LOOKS[c.preset ?? "worker"];
  const handTgt: [number, number] = pose.armR ?? [0.2, 0.45];
  return (
    <>
      <Person p={[x, 0, z]} h={h} look={look} f={f} pose={pose} />
      {prop === "pickaxe" ? (
        <FaceGroup p={[x, 0, z]}>
          <Pickaxe
            p={hand(h, handTgt, 0, c.flip, 0.26)}
            rot={[0, 0, lerp(-0.5, 1.05, (Math.sin(t * 4.2) + 1) / 2)]}
            s={0.82}
          />
        </FaceGroup>
      ) : null}
      {prop === "crystal" ? <FaceGroup p={[x, 0, z]}><Crystal p={hand(h, [0, 0.98], 0, c.flip, 0.2)} s={0.28} glow={1.1} /></FaceGroup> : null}
      {prop === "lantern" ? <FaceGroup p={[x, 0, z]}><Lantern p={hand(h, [0.3, 0.52], 0, c.flip, 0.18)} dim={0.9} t={t} /></FaceGroup> : null}
    </>
  );
};

/* ------------------------------------------------------------------ scene */
const SetFor: React.FC<{ scene: Scene; t: number; extras: Set<string> }> = ({ scene, t, extras }) => {
  switch (scene.set) {
    case "forest": return <ForestSet t={t} time={scene.time} />;
    case "city": return <CitySet t={t} time={scene.time} />;
    case "room": return <RoomSet t={t} time={scene.time} />;
    case "ship": return <ShipSet t={t} time={scene.time} />;
    case "void": return <VoidSet t={t} />;
    default:
      return <MineSet t={t} crystal={extras.has("crystal") ? 1 : 0} dim={scene.time === "night" ? 0.8 : 1} cobweb={extras.has("cobweb")} />;
  }
};

const SceneLayer: React.FC<{ scene: Scene; first: boolean; bg: string; children: (c: { t: number; f: number }) => React.ReactNode }> = ({ scene, first, bg, children }) => {
  const from = Math.round(scene.start * FPS) - (first ? 0 : LEAD);
  const dur = Math.round(scene.end * FPS) - from + TAIL;
  return <Sequence from={from} durationInFrames={dur} layout="none"><SceneInner scene={scene} from={from} first={first} bg={bg}>{children}</SceneInner></Sequence>;
};

const SceneInner: React.FC<{ scene: Scene; from: number; first: boolean; bg: string; children: (c: { t: number; f: number }) => React.ReactNode }> = ({ scene, from, first, bg, children }) => {
  const f = useCurrentFrame(), t = (f + from) / FPS;
  const k = first ? 1 : clamp(f / (LEAD + 2)), ke = Easing.out(Easing.cubic)(k);
  const sc = !first && scene.transition === "zoom" ? lerp(1.3, 1, ke) : 1;
  return (
    <AbsoluteFill style={{ opacity: first || scene.transition === "flash" ? 1 : k, transform: `scale(${sc})`, background: bg, filter: "saturate(1.28) contrast(1.06) brightness(1.02)" }}>
      <ThreeCanvas width={720} height={1280} camera={{ fov: 60, position: [0, 2.8, 8], near: 0.1, far: 220 }} gl={{ antialias: true }}>
        <color attach="background" args={[bg]} />{children({ t, f })}
      </ThreeCanvas>
      {!first && scene.transition === "flash" ? <AbsoluteFill style={{ background: "#fff", opacity: 1 - clamp(f / 7) }} /> : null}
    </AbsoluteFill>
  );
};

const SET_BG: Record<SetName, string> = {
  mine: "#241813", forest: "#8fc9e8", city: "#0a1230", room: "#2a1c14", ship: "#0b1a33", void: "#07070d",
};

function sceneBg(scene: Scene) {
  if (scene.set === "forest") return scene.time === "night" ? "#0b1430" : scene.time === "dusk" ? "#3a2a6a" : "#8fc9e8";
  if (scene.set === "city") return scene.time === "day" ? "#8fc9e8" : "#0a1230";
  if (scene.set === "ship") return scene.time === "day" ? "#8fc9e8" : "#0b1a33";
  return SET_BG[scene.set];
}

/* ------------------------------------------------------------------ captions */
const captions = (() => {
  let cacheKey = "";
  let cache: Array<{ text: string; a: number; b: number }> = [];
  return (words: Word[], tokens?: string[]) => {
    const key = `${words.length}:${tokens?.length ?? 0}:${words[0]?.start ?? 0}`;
    if (key === cacheKey) return cache;
    cacheKey = key;
    const g: Array<{ text: string; a: number; b: number }> = [];
    let cur: number[] = [];
    const flush = () => {
      if (!cur.length) return;
      const text = cur.map((i) => String(tokens?.[i] ?? words[i].word).replace(/[.,!?;:]$/, "")).join(" ");
      g.push({ text, a: words[cur[0]].start, b: words[cur[cur.length - 1]].end });
      cur = [];
    };
    words.forEach((_, i) => {
      cur.push(i);
      if (cur.length >= 2 || /[.,!?;:]$/.test(String(tokens?.[i] ?? words[i].word))) flush();
    });
    flush();
    cache = g;
    return g;
  };
})();

const Captions: React.FC<{ words: Word[]; tokens?: string[] }> = ({ words, tokens }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const groups = captions(words, tokens);
  if (!groups.length) return null;
  let idx = 0;
  for (let i = 0; i < groups.length; i++) if (groups[i].a <= t + 0.02) idx = i;
  const g = groups[idx];
  const sc = Math.min(1, Math.max(0.75, 0.75 + (t - g.a) * 2.2));
  return (
    <div style={{ position: "absolute", left: 28, right: 28, top: 900, textAlign: "center", fontFamily: "Inter, Arial", fontWeight: 900, fontSize: 86, lineHeight: 1.05, color: "#fff", WebkitTextStroke: "12px #000", paintOrder: "stroke fill", transform: `scale(${sc})`, textShadow: "0 8px 0 rgba(0,0,0,.35)" }}>{g.text}</div>
  );
};

/* ------------------------------------------------------------------ story */
export const Story: React.FC<StoryProps> = ({ scenes, words, tokens }) => {
  const f = useCurrentFrame(), t = f / FPS;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {scenes.map((scene, i) => (
        <SceneLayer key={i} scene={scene} first={i === 0} bg={sceneBg(scene)}>
          {({ t: st, f: sf }) => {
            const extras = new Set(scene.extras ?? []);
            const cast = scene.cast ?? [];
            const subject = cast[0];
            const from = subject?.from ?? [subject?.x ?? 0, subject?.z ?? -1];
            const to = subject?.to ?? [subject?.x ?? 0, subject?.z ?? -1];
            const u = clamp((st - scene.start) / Math.max(0.001, scene.end - scene.start));
            const e = Easing.inOut(Easing.sin)(u);
            const cx = lerp(from[0], to[0], e), cz = lerp(from[1], to[1], e);
            const fx = scene.focus?.[0] ?? cx, fz = scene.focus?.[2] ?? cz;
            const keys = camKeys(scene.shot ?? "medium", fx, fz, Math.max(0.5, scene.end - scene.start + 0.3), scene.focus?.[1], subject?.h ?? 3.25);
            return (
              <>
                <Cam t={st} keys={keys} impacts={scene.transition === "flash" ? [[scene.start, 0.02]] : []} />
                <SetFor scene={scene} t={st} extras={extras} />
                {cast.map((c, j) => <Actor key={j} c={c} t={st} f={sf} start={scene.start} end={scene.end} />)}
              </>
            );
          }}
        </SceneLayer>
      ))}
      <Grade t={t} shaft tint="rgba(255,190,120,0.035)" />
      <Captions words={words} tokens={tokens} />
    </AbsoluteFill>
  );
};
