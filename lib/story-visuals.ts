export type CameraShot = "wide" | "medium" | "close" | "low" | "overhead";

export type StoryShot = {
  id: string;
  start: number;
  end: number;
  duration: number;
  narration: string;
  environment: string;
  camera: CameraShot;
};

const cameras: CameraShot[] = ["wide", "medium", "low", "close", "overhead"];

function classifyEnvironment(topic: string, script: string) {
  const text = `${topic} ${script}`.toLowerCase();
  if (/ship|sail|ocean|sea|sailor|storm|wave/.test(text)) return "ocean";
  if (/crash|driv|car|road|traffic|brake/.test(text)) return "road";
  if (/prison|cell|guard|inmate/.test(text)) return "prison";
  if (/rail|train|track|locomotive/.test(text)) return "rail";
  if (/lab|experiment|scient|test|psycholog|brain/.test(text)) return "laboratory";
  if (/factory|machine|engine|invention|workshop/.test(text)) return "workshop";
  return "town";
}

export function buildShotPlan(topic: string, script: string, duration: number): StoryShot[] {
  const words = script.trim().split(/\s+/).filter(Boolean);
  const count = Math.max(1, Math.min(35, Math.ceil(duration / 2.2)));
  const environment = classifyEnvironment(topic, script);

  return Array.from({ length: count }, (_, index) => {
    const wordStart = Math.floor(index * words.length / count);
    const wordEnd = Math.floor((index + 1) * words.length / count);
    const start = index * duration / count;
    const end = (index + 1) * duration / count;
    return {
      id: `shot-${String(index + 1).padStart(2, "0")}`,
      start,
      end,
      duration: end - start,
      narration: words.slice(wordStart, wordEnd).join(" "),
      environment,
      camera: cameras[index % cameras.length],
    };
  });
}

function tree(x: number, y: number, scale: number, leaf: string) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M-16 0 L-8-170 12-170 22 0Z" fill="#584936"/>
    <path d="M0-120L-85-205M8-145L84-230" fill="none" stroke="#584936" stroke-width="14" stroke-linecap="round"/>
    <circle cx="-62" cy="-220" r="67" fill="${leaf}"/><circle cx="18" cy="-260" r="82" fill="${leaf}"/>
    <circle cx="82" cy="-205" r="59" fill="${leaf}"/><circle cx="-5" cy="-195" r="70" fill="#${leaf.slice(1)}" opacity=".58"/>
    <circle cx="-42" cy="-240" r="9" fill="#f3e8b3" opacity=".28"/>
  </g>`;
}

function cloud(x: number, y: number, scale: number) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="#fff" opacity=".72">
    <ellipse cx="0" cy="12" rx="90" ry="28"/><circle cx="-38" cy="0" r="31"/><circle cx="8" cy="-17" r="45"/><circle cx="53" cy="0" r="34"/>
  </g>`;
}

function oceanWorld(variant: number) {
  if (variant % 4 === 1) {
    return `<rect y="690" width="1080" height="1230" fill="url(#water)"/>
      <path d="M0 950 Q160 880 320 950T640 950T960 950T1280 950" fill="none" stroke="#c4e8e8" stroke-width="18" opacity=".55"/>
      <path d="M0 1090 Q180 1025 360 1090T720 1090T1080 1090" fill="none" stroke="#e5f4e8" stroke-width="9" opacity=".5"/>
      <path d="M0 1340 L1080 1260 1080 1920 0 1920Z" fill="url(#deck)"/>
      ${Array.from({ length: 10 }, (_, i) => `<path d="M${-100 + i * 145} 1320 L${-260 + i * 210} 1920" stroke="#875b32" stroke-width="11" opacity=".75"/>`).join("")}
      <path d="M0 1280 Q270 1240 540 1280T1080 1280" fill="none" stroke="#e4c28e" stroke-width="32"/>
      <path d="M825 1245V190 M825 320L420 1120 1040 1110Z" fill="#68452b" stroke="#3b3429" stroke-width="16"/>
      <path d="M470 1090L810 390 810 1090Z" fill="#f0e2bd" stroke="#66523a" stroke-width="12"/>
      <path d="M0 1405H1080M0 1515H1080M0 1640H1080M0 1780H1080" stroke="#b37c48" stroke-width="9" opacity=".7"/>`;
  }
  if (variant % 4 === 2) {
    return `<rect y="0" width="1080" height="1450" fill="url(#cabin)"/>
      <path d="M80 120H1000V1110H80Z" fill="#754d30" stroke="#3f3026" stroke-width="26"/>
      <path d="M125 165H955V1065H125Z" fill="#b7814d"/>
      <circle cx="785" cy="560" r="195" fill="#362f2b" stroke="#d3a76a" stroke-width="34"/>
      <circle cx="785" cy="560" r="148" fill="url(#water)"/>
      <path d="M100 1210H980V1810H100Z" fill="#5c3c29"/>
      ${Array.from({ length: 8 }, (_, i) => `<path d="M110 ${1250 + i * 78}H970" stroke="#a36f40" stroke-width="10" opacity=".8"/>`).join("")}
      <path d="M0 1790L1080 1680V1920H0Z" fill="#302b28"/>
      <rect x="145" y="1060" width="280" height="150" rx="22" fill="#93623a" stroke="#3f3026" stroke-width="16"/>
      <rect x="180" y="1010" width="205" height="52" rx="18" fill="#bd925c"/>`;
  }
  return `<rect y="700" width="1080" height="1220" fill="url(#water)"/>
    <path d="M0 800Q180 730 360 800T720 800T1080 800" fill="none" stroke="#d9f1e7" stroke-width="14" opacity=".65"/>
    <path d="M0 1020Q180 950 360 1020T720 1020T1080 1020" fill="none" stroke="#a8dadd" stroke-width="12" opacity=".75"/>
    <path d="M0 1320L1080 1200V1920H0Z" fill="url(#deck)"/>
    <path d="M190 1320L280 450M820 1230L780 160" stroke="#513e2c" stroke-width="30"/>
    <path d="M290 480L720 1120 286 1160Z" fill="#f3e5c4" stroke="#72583c" stroke-width="16"/>
    <path d="M780 190L490 1040 790 1010Z" fill="#bf5742" stroke="#674338" stroke-width="15"/>
    <path d="M0 1270Q280 1210 540 1270T1080 1270" fill="none" stroke="#d9b17a" stroke-width="34"/>
    <path d="M0 1420H1080M0 1570H1080M0 1735H1080" stroke="#a87446" stroke-width="11" opacity=".8"/>
    <path d="M210 1300L120 1920M420 1280L390 1920M670 1260L720 1920M900 1235L1010 1920" stroke="#8c5a35" stroke-width="8" opacity=".8"/>`;
}

function roadWorld(variant: number) {
  return `<rect y="840" width="1080" height="1080" fill="url(#grass)"/>
    <path d="M370 825H720L1130 1920H-50Z" fill="url(#asphalt)"/>
    <path d="M530 875L555 875 600 1920H480Z" fill="#f4e7ba" opacity=".9"/>
    <path d="M410 950L432 950 280 1920H218Z M685 940L706 940 870 1920H810Z" fill="#e9e3cb" opacity=".65"/>
    ${tree(100, 1040, 1.25, "#477349")}${tree(945, 1020, 1.42, "#557e48")}
    ${tree(280, 1000, .8, "#6e9850")}${tree(790, 1030, .88, "#668d4c")}
    <path d="M0 780Q250 660 480 795T1080 755V1070H0Z" fill="#7b9b62" opacity=".68"/>
    <path d="M120 790L133 475H390L404 790Z" fill="#efe9d6" stroke="#594d3d" stroke-width="20"/>
    <path d="M145 520H370V680H145Z" fill="#8cb7ad"/><path d="M120 475L255 370 400 475Z" fill="#a45c44"/>
    <rect x="785" y="650" width="22" height="360" fill="#4e4b40"/>
    <path d="M700 630Q800 530 900 630V820H700Z" fill="#c7443c" stroke="#f2d8ab" stroke-width="17"/>
    <text x="800" y="690" text-anchor="middle" font-family="Arial" font-size="32" fill="#fff6dc" font-weight="bold">SLOW</text>
    ${variant % 3 === 1 ? `<g transform="translate(630 1090)"><path d="M-180 170L-150 85Q-115 30 -40 25H90Q140 30 180 120L195 170Z" fill="#d2c6a9" stroke="#333a34" stroke-width="17"/><path d="M-70 45H70L115 115H-115Z" fill="#85b5bc" stroke="#333a34" stroke-width="12"/><circle cx="-100" cy="170" r="34" fill="#272b27"/><circle cx="130" cy="170" r="34" fill="#272b27"/></g>` : ""}`;
}

function railWorld(variant: number) {
  return `<rect y="820" width="1080" height="1100" fill="url(#grass)"/>
    <path d="M0 900Q230 680 430 850T860 820T1200 780V1120H0Z" fill="#6e9461"/>
    ${tree(120, 1100, 1.15, "#4e7648")}${tree(945, 1070, 1.25, "#527c4a")}
    <path d="M310 900L430 1920M770 900L650 1920" stroke="#514f48" stroke-width="32"/>
    <path d="M280 900L398 1920M800 900L682 1920" stroke="#d2d0c4" stroke-width="23"/>
    ${Array.from({ length: 13 }, (_, i) => `<path d="M${320 - i * 8} ${940 + i * 78}L${760 + i * 8} ${940 + i * 78}" stroke="#75543b" stroke-width="${12 + i * 1.2}"/>`).join("")}
    <path d="M390 760H715V990H390Z" fill="#a84f3e" stroke="#363b35" stroke-width="18"/>
    <path d="M428 797H520V872H428ZM548 797H642V872H548Z" fill="#b7d4d1" stroke="#393e38" stroke-width="13"/>
    <circle cx="470" cy="1000" r="45" fill="#2c302b"/><circle cx="650" cy="1000" r="45" fill="#2c302b"/>
    <path d="M0 1400Q250 1350 540 1410T1080 1370V1920H0Z" fill="#6d553c" opacity=".32"/>
    ${variant % 3 === 1 ? `<g transform="translate(770 1260)"><rect x="-85" y="-180" width="170" height="220" rx="12" fill="#b98547" stroke="#41372d" stroke-width="17"/><circle cy="-70" r="50" fill="#f6e5bb" stroke="#41372d" stroke-width="13"/><path d="M0-70L0-108M0-70L32-50" stroke="#41372d" stroke-width="9"/></g>` : ""}`;
}

function prisonWorld(variant: number) {
  return `<rect width="1080" height="1350" fill="url(#wall)"/>
    <path d="M0 1270L540 900 1080 1270V1920H0Z" fill="url(#tile)"/>
    <path d="M110 240H970V1210H110Z" fill="#5b6670" stroke="#26303a" stroke-width="24"/>
    <path d="M145 280H935V1170H145Z" fill="#8aa0a0"/>
    ${Array.from({ length: 10 }, (_, i) => `<rect x="${165 + i * 78}" y="260" width="16" height="980" fill="#313b42"/>`).join("")}
    <path d="M120 420H960M120 820H960M120 1180H960" stroke="#313b42" stroke-width="19"/>
    <rect x="730" y="90" width="250" height="90" rx="20" fill="#d9e8e5" opacity=".8"/>
    <path d="M0 1280L540 930 1080 1280" fill="none" stroke="#e6ddd0" stroke-width="22"/>
    <path d="M180 1920L475 1250M900 1920L610 1250M0 1560H1080M0 1750H1080" stroke="#bbb5a8" stroke-width="9" opacity=".5"/>
    <rect x="195" y="1100" width="360" height="76" rx="20" fill="#bca787" stroke="#55483a" stroke-width="20"/>
    <path d="M230 1170V1340M520 1170V1340" stroke="#574a3c" stroke-width="24"/>
    ${variant % 3 === 1 ? `<rect x="754" y="970" width="155" height="180" rx="14" fill="#d26d83" stroke="#4b3540" stroke-width="18"/><circle cx="832" cy="1060" r="40" fill="#f4dec8"/>` : ""}`;
}

function laboratoryWorld(variant: number) {
  return `<rect width="1080" height="1280" fill="url(#wall)"/>
    <path d="M0 1310L540 1020 1080 1310V1920H0Z" fill="url(#tile)"/>
    <rect x="80" y="180" width="920" height="620" rx="24" fill="#9dbdb8" stroke="#485a55" stroke-width="23"/>
    ${Array.from({ length: 5 }, (_, i) => `<path d="M${170 + i * 185} 200V780" stroke="#586b65" stroke-width="15"/>`).join("")}
    <path d="M80 460H1000M80 665H1000" stroke="#586b65" stroke-width="19"/>
    <rect x="135" y="1090" width="810" height="90" rx="20" fill="#74563d" stroke="#3b342c" stroke-width="20"/>
    <path d="M190 1170V1520M880 1170V1520" stroke="#4d4235" stroke-width="28"/>
    <path d="M340 1085V900Q340 860 375 860H430Q460 860 460 900V1085Z" fill="#b1d6d1" stroke="#485a55" stroke-width="15"/>
    <path d="M345 1010H455" stroke="#69aeb2" stroke-width="54"/>
    <path d="M595 1090L630 905Q636 875 665 875H730Q760 875 766 905L800 1090Z" fill="#d9e7d6" stroke="#485a55" stroke-width="15"/>
    <path d="M620 1000H775" stroke="#cf9d5a" stroke-width="55"/>
    <circle cx="930" cy="280" r="45" fill="#f3df9e"/><path d="M0 1480H1080M0 1660H1080M0 1810H1080" stroke="#aaa79a" stroke-width="10" opacity=".55"/>
    ${variant % 3 === 1 ? `<path d="M0 900H1080" stroke="#6b8176" stroke-width="35"/><circle cx="540" cy="900" r="95" fill="#d5895e" stroke="#4a493f" stroke-width="19"/><path d="M540 805V995M445 900H635" stroke="#4a493f" stroke-width="14"/>` : ""}`;
}

function townWorld() {
  return `<rect width="1080" height="1120" fill="url(#sky)"/>
    <path d="M0 820Q240 680 480 810T960 760T1200 800V1270H0Z" fill="#789269"/>
    <path d="M90 750L280 560 480 750V1250H90Z" fill="#d6b98b" stroke="#59483a" stroke-width="20"/>
    <path d="M55 760L275 500 510 760Z" fill="#9c5744" stroke="#59483a" stroke-width="20"/>
    <rect x="150" y="840" width="95" height="155" fill="#8eb2b4" stroke="#564c3e" stroke-width="15"/>
    <rect x="315" y="840" width="95" height="155" fill="#8eb2b4" stroke="#564c3e" stroke-width="15"/>
    <path d="M520 830L675 640 850 830V1220H520Z" fill="#be9b70" stroke="#59483a" stroke-width="18"/>
    <path d="M495 840L675 600 885 840Z" fill="#54645a" stroke="#59483a" stroke-width="18"/>
    <path d="M0 1240L1080 1170V1920H0Z" fill="url(#tile)"/>
    ${Array.from({ length: 7 }, (_, i) => `<path d="M${i * 180} 1260L${i * 100 - 200} 1920" stroke="#b8aa8e" stroke-width="8"/>`).join("")}`;
}

function workshopWorld() {
  return `<rect width="1080" height="1240" fill="url(#wall)"/>
    <path d="M0 1240L540 970 1080 1240V1920H0Z" fill="url(#tile)"/>
    <path d="M110 160H970V1030H110Z" fill="#75624a" stroke="#37352e" stroke-width="22"/>
    ${Array.from({ length: 5 }, (_, i) => `<path d="M${165 + i * 175} 190V1000" stroke="#ae9165" stroke-width="14"/>`).join("")}
    <path d="M100 440H980M100 720H980" stroke="#ae9165" stroke-width="18"/>
    <rect x="150" y="1110" width="780" height="100" rx="18" fill="#875e39" stroke="#40362b" stroke-width="20"/>
    <path d="M220 1200V1530M850 1200V1530" stroke="#463a2e" stroke-width="28"/>
    <circle cx="350" cy="1020" r="115" fill="#c7a568" stroke="#3e3a32" stroke-width="20"/>
    <circle cx="350" cy="1020" r="64" fill="#534d40"/>
    <path d="M350 1020L430 925M350 1020L265 950M350 1020L350 1130" stroke="#e2c88e" stroke-width="17"/>
    <path d="M560 1100V890Q560 835 615 835H700Q755 835 755 890V1100Z" fill="#647b79" stroke="#3e4945" stroke-width="17"/>
    <path d="M0 1490H1080M0 1680H1080M0 1830H1080" stroke="#a39a85" stroke-width="10" opacity=".55"/>`;
}

function character(x: number, scale: number, pose: number, variant: number) {
  const shirt = ["#397b86", "#b45c45", "#52734f", "#80629a"][variant % 4];
  const arms = [
    `<path d="M-45-390L-168-300M45-390L162-320"/>`,
    `<path d="M-45-390L-170-465M45-390L205-485"/>`,
    `<path d="M-45-390L-185-410M45-390L160-285"/>`,
    `<path d="M-45-390L-160-240M45-390L175-245"/>`,
  ][pose % 4];
  const brows = pose % 3 === 0
    ? `<path d="M-52-555L-18-565M20-565L54-555"/>`
    : pose % 3 === 1
      ? `<path d="M-52-565L-18-550M20-550L54-565"/>`
      : `<path d="M-52-558H-20M20-558H52"/>`;
  const mouth = pose % 3 === 1
    ? `<ellipse cx="0" cy="-485" rx="18" ry="25" fill="#4b3430"/>`
    : `<path d="M-28-485Q0-462 28-485" fill="none" stroke="#493832" stroke-width="11" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} 1585) scale(${scale})">
    <ellipse cx="0" cy="8" rx="180" ry="34" fill="#181c1b" opacity=".23"/>
    <g fill="none" stroke="#292d29" stroke-width="25" stroke-linecap="round" stroke-linejoin="round">
      ${arms}
      <path d="M-18-145L-95 0M18-145L100 0"/>
    </g>
    <path d="M-52-420Q0-450 52-420L66-155Q0-125-66-155Z" fill="${shirt}" stroke="#292d29" stroke-width="19"/>
    <path d="M-43-370L0-325 43-370" fill="none" stroke="#e9dcc1" stroke-width="12" opacity=".8"/>
    <path d="M-65-412L-105-390M65-412L108-390" fill="none" stroke="#292d29" stroke-width="20" stroke-linecap="round"/>
    <circle cx="0" cy="-520" r="94" fill="#f4ead1" stroke="#292d29" stroke-width="19"/>
    <path d="M-74-558Q-20-642 63-588L82-553Q30-570-4-560Q-40-548-74-530Z" fill="#423c34"/>
    ${brows}
    <ellipse cx="-32" cy="-525" rx="10" ry="14" fill="#292d29"/>
    <ellipse cx="34" cy="-525" rx="10" ry="14" fill="#292d29"/>
    ${mouth}
    <path d="M-78-135L-102-20M78-135L108-20" stroke="#d9d3c4" stroke-width="11" opacity=".55"/>
  </g>`;
}

export function makeShotSvg(
  topic: string,
  index: number,
  camera: CameraShot,
  environment?: string,
) {
  const theme = environment ?? classifyEnvironment(topic, "");
  const palette: Record<string, [string, string, string]> = {
    ocean: ["#6da9bf", "#193f61", "#c5a273"],
    road: ["#b8d5d3", "#517344", "#4b514a"],
    prison: ["#738b98", "#344654", "#9d8b72"],
    rail: ["#a9c9cc", "#476949", "#675744"],
    laboratory: ["#a9d0d0", "#657f7b", "#9caa9b"],
    workshop: ["#d0b188", "#756148", "#554a3a"],
    town: ["#a9c7d1", "#789269", "#aa8f68"],
  };
  const [sky, ground, floor] = palette[theme];
  const backdrop = theme === "ocean"
    ? oceanWorld(index)
    : theme === "road"
      ? roadWorld(index)
      : theme === "rail"
        ? railWorld(index)
        : theme === "prison"
          ? prisonWorld(index)
          : theme === "laboratory"
            ? laboratoryWorld(index)
            : theme === "workshop"
              ? workshopWorld()
              : townWorld();
  const x = [360, 690, 540, 430, 650][index % 5];
  const scale = camera === "close" ? 1.42 : camera === "wide" ? 0.88 : camera === "overhead" ? 0.95 : 1;
  const pose = index % 7;
  const environmentAccent = index % 2 === 0 ? "#f3d9a1" : "#c3ded5";
  const atmosphere = `
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="#f0d7b4"/></linearGradient>
      <linearGradient id="water" x2=".15" y2="1"><stop stop-color="#6eb8ca"/><stop offset=".48" stop-color="#287d9b"/><stop offset="1" stop-color="#194e70"/></linearGradient>
      <linearGradient id="deck" x2="0" y2="1"><stop stop-color="#b58a54"/><stop offset="1" stop-color="${floor}"/></linearGradient>
      <linearGradient id="grass" x2="0" y2="1"><stop stop-color="#87a96a"/><stop offset="1" stop-color="${ground}"/></linearGradient>
      <linearGradient id="asphalt" x2=".2" y2="1"><stop stop-color="#777b72"/><stop offset="1" stop-color="#303a3c"/></linearGradient>
      <linearGradient id="wall" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="#9d9a87"/></linearGradient>
      <linearGradient id="tile" x2="0" y2="1"><stop stop-color="#a9a28d"/><stop offset="1" stop-color="${floor}"/></linearGradient>
      <linearGradient id="cabin" x2="0" y2="1"><stop stop-color="#b07c4a"/><stop offset="1" stop-color="#533e2d"/></linearGradient>
      <radialGradient id="light"><stop stop-color="${environmentAccent}" stop-opacity=".85"/><stop offset="1" stop-color="${environmentAccent}" stop-opacity="0"/></radialGradient>
    </defs>`;
  const ambience = theme === "ocean"
    ? `${cloud(160, 260, 1.1)}${cloud(810, 360, .7)}<circle cx="910" cy="250" r="170" fill="url(#light)"/>`
    : theme === "road" || theme === "rail"
      ? `${cloud(210, 230, .85)}${cloud(840, 330, .75)}<circle cx="910" cy="230" r="150" fill="url(#light)"/>`
      : theme === "laboratory"
        ? `<circle cx="840" cy="270" r="270" fill="url(#light)"/><path d="M70 90H1010" stroke="#e8f4dc" stroke-width="14" opacity=".4"/>`
        : `<circle cx="540" cy="340" r="360" fill="url(#light)"/>`;
  const vignette = `<rect width="1080" height="1920" fill="none" stroke="#121b22" stroke-width="80" opacity=".13"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
    ${atmosphere}
    <rect width="1080" height="1920" fill="url(#sky)"/>
    ${backdrop}
    ${ambience}
    <path d="M0 1840Q280 1780 540 1840T1080 1810V1920H0Z" fill="#1e2926" opacity=".16"/>
    ${character(x, scale, pose, index)}
    ${vignette}
  </svg>`;
}
