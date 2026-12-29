import type { FramePreset, ProcessedFrame, SlotBounds } from '../types/photobooth';

export const WINTER_FRAMES: FramePreset[] = [
  {
    id: 'winter-snowman',
    label: '눈사람',
    emoji: '⛄',
    src: 'procedural://winter-snowman',
    accentHex: '#4b92c2',
    accentSoftHex: '#ebf5fc',
    accentBorderHex: '#b2d6ee',
    category: 'winter',
    defaultMemo: '신나는 겨울방학 눈사람과 찰칵!',
  },
  {
    id: 'winter-snowflake',
    label: '눈꽃방학',
    emoji: '❄️',
    src: 'procedural://winter-snowflake',
    accentHex: '#6c7cc7',
    accentSoftHex: '#eff1fc',
    accentBorderHex: '#c2caf0',
    category: 'winter',
    defaultMemo: '반짝반짝 겨울방학 추억 기록',
  },
  {
    id: 'winter-penguin',
    label: '펭귄',
    emoji: '🐧',
    src: 'procedural://winter-penguin',
    accentHex: '#3fa39d',
    accentSoftHex: '#e9f7f6',
    accentBorderHex: '#a9dbd7',
    category: 'winter',
    defaultMemo: '귀여운 펭귄 친구랑 겨울 여행',
  },
  {
    id: 'winter-polarbear',
    label: '북극곰',
    emoji: '🐻‍❄️',
    src: 'procedural://winter-polarbear',
    accentHex: '#8d715c',
    accentSoftHex: '#f6f1ec',
    accentBorderHex: '#d8c5b6',
    category: 'winter',
    defaultMemo: '따뜻한 코코아 한 잔과 겨울방학',
  },
  {
    id: 'winter-santa',
    label: '산타&루돌프',
    emoji: '🎅',
    src: 'procedural://winter-santa',
    accentHex: '#d45a65',
    accentSoftHex: '#fdeef0',
    accentBorderHex: '#f0bcc1',
    category: 'winter',
    defaultMemo: '메리 윈터! 행복한 겨울방학',
  },
  {
    id: 'winter-snack',
    label: '붕어빵',
    emoji: '🐟',
    src: 'procedural://winter-snack',
    accentHex: '#d98a36',
    accentSoftHex: '#fef4e7',
    accentBorderHex: '#f0cea0',
    category: 'winter',
    defaultMemo: '따끈따끈 붕어빵 먹고 인생네컷',
  },
];

const winterCache = new Map<string, ProcessedFrame>();

// Base coordinate system matching the original 4-cut strip aspect ratio nicely
const FRAME_W = 600;
const FRAME_H = 1800;
const SIDE_MARGIN = 52;
const TOP_HEADER = 128;
const SLOT_W = FRAME_W - SIDE_MARGIN * 2; // 496
const SLOT_H = 384; // ~1.29:1 matching built-in frames!
const SLOT_GAP = 26;

function loadImageFromDataUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('겨울 프레임을 불러오지 못했어요.'));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawSnowflake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  lineW = 2.6
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(-r * 0.28, -r * 0.8);
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(r * 0.28, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.34;
    const angle = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
    else ctx.lineTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBlush(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx = 12,
  ry = 7,
  color = 'rgba(244, 143, 160, 0.72)'
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSnowmanChar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  scale: number,
  pose: number
) {
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);

  const ink = '#332f2e';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Snow mound base
  ctx.fillStyle = '#e8f5fd';
  ctx.beginPath();
  ctx.ellipse(0, 6, 98, 28, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, -34, 62, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Little twig arms
  ctx.strokeStyle = '#73513a';
  ctx.lineWidth = 5;
  if (pose % 2 === 0) {
    ctx.beginPath();
    ctx.moveTo(-55, -42);
    ctx.lineTo(-88, -74);
    ctx.moveTo(-76, -63);
    ctx.lineTo(-92, -55);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(55, -42);
    ctx.lineTo(84, -68);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-56, -38);
    ctx.lineTo(-84, -56);
    ctx.moveTo(56, -42);
    ctx.lineTo(86, -82);
    ctx.moveTo(74, -66);
    ctx.lineTo(90, -68);
    ctx.stroke();
  }

  // Head
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, -108, 48, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Scarf (rotates color subtly by pose)
  const scarfColor = pose === 1 ? '#5aa3d4' : pose === 2 ? '#e59448' : '#e05f67';
  ctx.fillStyle = scarfColor;
  drawRoundedRect(ctx, -40, -78, 80, 20, 10);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 14, -66, 20, 38, 8);
  ctx.fill();
  ctx.stroke();

  // Bucket hat or knit beanie
  if (pose % 2 === 0) {
    ctx.fillStyle = pose === 2 ? '#4d8f67' : '#d85b62';
    ctx.beginPath();
    ctx.arc(0, -134, 34, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Brim
    ctx.fillStyle = '#fffaf0';
    drawRoundedRect(ctx, -39, -138, 78, 16, 8);
    ctx.fill();
    ctx.stroke();
    // Pom-pom
    ctx.beginPath();
    ctx.arc(0, -172, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#404452';
    drawRoundedRect(ctx, -26, -182, 52, 42, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e05f67';
    ctx.fillRect(-24, -152, 48, 9);
    ctx.strokeStyle = ink;
    drawRoundedRect(ctx, -38, -144, 76, 12, 6);
    ctx.fillStyle = '#404452';
    ctx.fill();
    ctx.stroke();
  }

  // Face
  drawBlush(ctx, -22, -102, 10, 6);
  drawBlush(ctx, 22, -102, 10, 6);

  ctx.fillStyle = ink;
  if (pose === 1) {
    // Happy curved eyes
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-16, -112, 7, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(16, -112, 7, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-16, -114, 5.5, 0, Math.PI * 2);
    ctx.arc(16, -114, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-18, -116, 2, 0, Math.PI * 2);
    ctx.arc(14, -116, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carrot nose
  ctx.fillStyle = '#f28c38';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, -109);
  ctx.lineTo(18, -102);
  ctx.lineTo(0, -96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Smile
  ctx.beginPath();
  ctx.arc(0, -94, 10, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  // Coal buttons
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(0, -34, 4.5, 0, Math.PI * 2);
  ctx.arc(0, -16, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPenguinChar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  scale: number,
  pose: number
) {
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);

  const ink = '#283138';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ice drift
  ctx.fillStyle = '#ddf5f3';
  ctx.beginPath();
  ctx.ellipse(0, 6, 94, 24, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Flippers
  ctx.fillStyle = '#475b6b';
  ctx.save();
  ctx.translate(-56, -54);
  ctx.rotate(pose % 2 === 0 ? 0.55 : 0.95);
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(56, -54);
  ctx.rotate(pose % 2 === 1 ? -0.55 : -0.95);
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Round body
  ctx.fillStyle = '#475b6b';
  ctx.beginPath();
  ctx.ellipse(0, -68, 60, 74, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // White belly & face patch
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, -48, 43, 50, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-18, -98, 22, 0, Math.PI * 2);
  ctx.arc(18, -98, 22, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy earmuffs
  const muffColor = pose === 1 ? '#f5b041' : pose === 2 ? '#e97d8e' : '#58bfb8';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, -96, 56, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.fillStyle = muffColor;
  ctx.beginPath();
  ctx.ellipse(-56, -98, 17, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(56, -98, 17, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute scarf
  ctx.fillStyle = pose === 2 ? '#f4c552' : '#e46b77';
  drawRoundedRect(ctx, -46, -64, 92, 18, 9);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, -28, -50, 18, 30, 7);
  ctx.fill();
  ctx.stroke();

  // Eyes & blush
  drawBlush(ctx, -28, -90, 9, 5.5);
  drawBlush(ctx, 28, -90, 9, 5.5);
  ctx.fillStyle = ink;
  if (pose === 3) {
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(-18, -98, 6.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(18, -98, 6.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-18, -100, 6, 0, Math.PI * 2);
    ctx.arc(18, -100, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-20, -102, 2.2, 0, Math.PI * 2);
    ctx.arc(16, -102, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beak
  ctx.fillStyle = '#f5a638';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, -89, 13, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawPolarBearChar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  scale: number,
  pose: number
) {
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);

  const ink = '#42352c';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ears
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.arc(-40, -138, 17, 0, Math.PI * 2);
  ctx.arc(40, -138, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f0d7cc';
  ctx.beginPath();
  ctx.arc(-40, -138, 9, 0, Math.PI * 2);
  ctx.arc(40, -138, 9, 0, Math.PI * 2);
  ctx.fill();

  // Body in cozy knit sweater
  ctx.fillStyle = pose % 2 === 0 ? '#8c6952' : '#7b8c6e';
  ctx.beginPath();
  ctx.ellipse(0, -24, 62, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sweater collar stripe
  ctx.fillStyle = '#f7e6cf';
  drawRoundedRect(ctx, -40, -68, 80, 16, 8);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.ellipse(0, -104, 56, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout patch
  ctx.fillStyle = '#f8f0e4';
  ctx.beginPath();
  ctx.ellipse(0, -90, 20, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose & cute mouth
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(0, -94, 7.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -89);
  ctx.quadraticCurveTo(-6, -82, -11, -86);
  ctx.moveTo(0, -89);
  ctx.quadraticCurveTo(6, -82, 11, -86);
  ctx.stroke();

  // Eyes & blush
  drawBlush(ctx, -30, -94, 11, 6.5);
  drawBlush(ctx, 30, -94, 11, 6.5);
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(-21, -108, 5, 0, Math.PI * 2);
  ctx.arc(21, -108, 5, 0, Math.PI * 2);
  ctx.fill();

  // Hot cocoa mug held on the side
  ctx.save();
  ctx.translate(pose % 2 === 0 ? -46 : 46, -34);
  ctx.fillStyle = '#d96c62';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.8;
  drawRoundedRect(ctx, -18, -22, 36, 34, 6);
  ctx.fill();
  ctx.stroke();
  // Marshmallows
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-6, -22, 5.5, 0, Math.PI * 2);
  ctx.arc(6, -22, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Steam curl
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, -34);
  ctx.quadraticCurveTo(-9, -46, -2, -56);
  ctx.moveTo(7, -32);
  ctx.quadraticCurveTo(12, -44, 5, -54);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawSantaReindeerChar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  scale: number,
  pose: number
) {
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);

  const ink = '#3c2e2b';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const isSanta = pose % 2 === 0;

  if (isSanta) {
    // Santa red coat body
    ctx.fillStyle = '#d9545f';
    ctx.beginPath();
    ctx.ellipse(0, -24, 60, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = '#ffe5d0';
    ctx.beginPath();
    ctx.ellipse(0, -102, 48, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluffy white beard
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-22, -74, 22, 0, Math.PI * 2);
    ctx.arc(0, -68, 25, 0, Math.PI * 2);
    ctx.arc(22, -74, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Santa hat
    ctx.fillStyle = '#d9545f';
    ctx.beginPath();
    ctx.moveTo(-48, -124);
    ctx.quadraticCurveTo(-8, -196, 48, -146);
    ctx.lineTo(44, -124);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, -50, -134, 100, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(50, -142, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes, blush & button nose
    drawBlush(ctx, -26, -98, 9, 5.5);
    drawBlush(ctx, 26, -98, 9, 5.5);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(-16, -106, 5, 0, Math.PI * 2);
    ctx.arc(16, -106, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#df686e';
    ctx.beginPath();
    ctx.arc(0, -96, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Reindeer antlers
    ctx.strokeStyle = '#754c2e';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(-26, -136);
    ctx.lineTo(-42, -178);
    ctx.moveTo(-34, -158);
    ctx.lineTo(-52, -162);
    ctx.moveTo(26, -136);
    ctx.lineTo(42, -178);
    ctx.moveTo(34, -158);
    ctx.lineTo(52, -162);
    ctx.stroke();

    // Ears
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.fillStyle = '#bc8a63';
    ctx.beginPath();
    ctx.ellipse(-48, -124, 18, 11, -0.3, 0, Math.PI * 2);
    ctx.ellipse(48, -124, 18, 11, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Body + green scarf
    ctx.fillStyle = '#bc8a63';
    ctx.beginPath();
    ctx.ellipse(0, -24, 56, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5ca36e';
    drawRoundedRect(ctx, -40, -68, 80, 18, 9);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#c99770';
    ctx.beginPath();
    ctx.ellipse(0, -104, 50, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream snout
    ctx.fillStyle = '#f8e6d1';
    ctx.beginPath();
    ctx.ellipse(0, -88, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shiny red nose
    ctx.fillStyle = '#e04854';
    ctx.beginPath();
    ctx.arc(0, -92, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(-3, -95, 3, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    drawBlush(ctx, -28, -94, 9, 5.5);
    drawBlush(ctx, 28, -94, 9, 5.5);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(-18, -110, 5.2, 0, Math.PI * 2);
    ctx.arc(18, -110, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBungeoppangChar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  scale: number,
  pose: number
) {
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);

  const ink = '#4e3521';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (pose % 2 === 0) {
    // Smiling golden bungeoppang peeking happily!
    ctx.rotate(pose === 2 ? -0.18 : 0.14);
    // Tail fin
    ctx.fillStyle = '#e69f48';
    ctx.beginPath();
    ctx.moveTo(42, -52);
    ctx.lineTo(86, -86);
    ctx.lineTo(76, -50);
    ctx.lineTo(88, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top fin
    ctx.fillStyle = '#eaac58';
    ctx.beginPath();
    ctx.ellipse(-6, -112, 26, 16, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Main fish body
    ctx.fillStyle = '#f4c06c';
    ctx.beginPath();
    ctx.ellipse(-6, -60, 68, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crispy scale arcs
    ctx.strokeStyle = '#c88032';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(18, -68, 12, -0.8, 0.8);
    ctx.arc(22, -46, 12, -0.8, 0.8);
    ctx.arc(36, -57, 10, -0.8, 0.8);
    ctx.stroke();

    // Cute face
    drawBlush(ctx, -40, -52, 9, 5.5);
    drawBlush(ctx, -8, -50, 9, 5.5);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(-36, -64, 5, 0, Math.PI * 2);
    ctx.arc(-10, -64, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(-23, -55, 7, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  } else {
    // Warm roasted sweet potato wrapped in cozy yellow paper!
    ctx.fillStyle = '#9a4f66';
    ctx.beginPath();
    ctx.ellipse(0, -82, 48, 70, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Yellow kraft sleeve
    ctx.fillStyle = '#fae19c';
    ctx.beginPath();
    ctx.moveTo(-48, -62);
    ctx.lineTo(48, -62);
    ctx.lineTo(38, 10);
    ctx.lineTo(-38, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute peeking face
    drawBlush(ctx, -22, -92, 9, 5.5);
    drawBlush(ctx, 22, -92, 9, 5.5);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(-14, -102, 5, 0, Math.PI * 2);
    ctx.arc(14, -102, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, -92, 8, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();

    // Steam swirls
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-14, -162);
    ctx.quadraticCurveTo(-22, -176, -12, -186);
    ctx.moveTo(12, -160);
    ctx.quadraticCurveTo(20, -174, 10, -184);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSnowflakeMascotChar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  scale: number,
  pose: number
) {
  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(scale, scale);

  const ink = '#3c4972';
  // Soft puffy cloud/snowball spirit wearing a pastel scarf & knit hat
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(-28, -72, 26, 0, Math.PI * 2);
  ctx.arc(28, -72, 26, 0, Math.PI * 2);
  ctx.arc(0, -98, 34, 0, Math.PI * 2);
  ctx.arc(0, -52, 42, 0, Math.PI * 2);
  ctx.fill();

  // Outer silhouette crisp stroke approximation
  ctx.beginPath();
  ctx.ellipse(0, -76, 52, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sparkling crystal crown / snowflake above head
  drawSnowflake(ctx, 0, -152, 20, '#8ba0eb', 3.4);
  if (pose % 2 === 0) {
    drawStar(ctx, -44, -138, 10, '#f7d86b');
  } else {
    drawStar(ctx, 44, -138, 10, '#f7d86b');
  }

  // Pastel lavender scarf
  ctx.fillStyle = pose % 2 === 0 ? '#9daae8' : '#f29eb8';
  drawRoundedRect(ctx, -40, -52, 80, 17, 8.5);
  ctx.fill();
  ctx.stroke();

  // Cute face
  drawBlush(ctx, -24, -74, 10, 6);
  drawBlush(ctx, 24, -74, 10, 6);
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(-15, -84, 5.2, 0, Math.PI * 2);
  ctx.arc(15, -84, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, -76, 7.5, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();

  ctx.restore();
}

interface ThemeStyle {
  bgTop: string;
  bgBottom: string;
  footerBgHex: string;
  borderHex: string;
  title: string;
  titleSub: string;
  titleColor: string;
  accentSnow: string;
  charSides: Array<'left' | 'right'>;
  drawChar: (
    ctx: CanvasRenderingContext2D,
    cx: number,
    bottomY: number,
    scale: number,
    pose: number
  ) => void;
}

const WINTER_THEMES: Record<string, ThemeStyle> = {
  'winter-snowman': {
    bgTop: '#eaf5fd',
    bgBottom: '#cfe9fa',
    footerBgHex: '#d7eefb',
    borderHex: '#435869',
    title: 'WINTER SNOWMAN',
    titleSub: '겨울방학 인생네컷',
    titleColor: '#2f5e84',
    accentSnow: 'rgba(255,255,255,0.88)',
    charSides: ['right', 'left', 'right', 'left'],
    drawChar: drawSnowmanChar,
  },
  'winter-snowflake': {
    bgTop: '#eef1fc',
    bgBottom: '#d7defa',
    footerBgHex: '#dfe5fc',
    borderHex: '#434b6b',
    title: 'SNOWFLAKE DAYS',
    titleSub: '반짝이는 겨울방학',
    titleColor: '#485597',
    accentSnow: 'rgba(255,255,255,0.9)',
    charSides: ['left', 'right', 'left', 'right'],
    drawChar: drawSnowflakeMascotChar,
  },
  'winter-penguin': {
    bgTop: '#e7f7f5',
    bgBottom: '#c9ece8',
    footerBgHex: '#d1f0ed',
    borderHex: '#355453',
    title: 'HELLO PENGUIN',
    titleSub: '겨울방학 친구들',
    titleColor: '#2d726e',
    accentSnow: 'rgba(255,255,255,0.88)',
    charSides: ['right', 'right', 'left', 'right'],
    drawChar: drawPenguinChar,
  },
  'winter-polarbear': {
    bgTop: '#f8f2ea',
    bgBottom: '#eadbcf',
    footerBgHex: '#efe2d6',
    borderHex: '#59473b',
    title: 'COZY WINTER',
    titleSub: '따뜻한 코코아 타임',
    titleColor: '#6f513d',
    accentSnow: 'rgba(255,255,255,0.82)',
    charSides: ['left', 'right', 'right', 'left'],
    drawChar: drawPolarBearChar,
  },
  'winter-santa': {
    bgTop: '#fdeef0',
    bgBottom: '#f7d5d9',
    footerBgHex: '#f9dde0',
    borderHex: '#633c41',
    title: 'MERRY WINTER',
    titleSub: '산타와 루돌프 네컷',
    titleColor: '#a63e4a',
    accentSnow: 'rgba(255,255,255,0.88)',
    charSides: ['right', 'left', 'right', 'left'],
    drawChar: drawSantaReindeerChar,
  },
  'winter-snack': {
    bgTop: '#fef4e3',
    bgBottom: '#fae2bc',
    footerBgHex: '#fce8c8',
    borderHex: '#62482c',
    title: 'WINTER SNACKS',
    titleSub: '붕어빵 겨울방학',
    titleColor: '#9e5d1d',
    accentSnow: 'rgba(255,255,255,0.8)',
    charSides: ['left', 'right', 'left', 'right'],
    drawChar: drawBungeoppangChar,
  },
};

export async function generateWinterFrame(id: string): Promise<ProcessedFrame> {
  const cached = winterCache.get(id);
  if (cached) return cached;

  const theme = WINTER_THEMES[id] ?? WINTER_THEMES['winter-snowman'];
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_W;
  canvas.height = FRAME_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('겨울 프레임 캔버스를 만들지 못했어요.');

  // Soft pastel gradient frame background
  const grad = ctx.createLinearGradient(0, 0, 0, FRAME_H);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FRAME_W, FRAME_H);

  // Decorative snowflakes & winter stars scattered cleanly across the frame border margins
  const decoPositions = [
    [26, 200, 12],
    [574, 340, 14],
    [24, 580, 11],
    [576, 760, 13],
    [26, 1020, 14],
    [574, 1180, 11],
    [26, 1440, 13],
    [574, 1620, 14],
    [82, 46, 10],
    [518, 48, 10],
  ];
  decoPositions.forEach(([x, y, r], idx) => {
    if (idx % 2 === 0) {
      drawSnowflake(ctx, x, y, r, theme.accentSnow, 2.2);
    } else {
      drawStar(ctx, x, y, r * 0.72, theme.accentSnow);
    }
  });

  // Header title cleanly printed at top of the strip
  ctx.fillStyle = theme.titleColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 34px "Jua", sans-serif';
  ctx.fillText(theme.title, FRAME_W / 2, 54);
  ctx.font = '400 22px "Gowun Dodum", sans-serif';
  ctx.globalAlpha = 0.86;
  ctx.fillText(theme.titleSub, FRAME_W / 2, 92);
  ctx.globalAlpha = 1;

  // Outer crisp border (top, left, right; bottom border continues cleanly around the editable footer bar!)
  ctx.strokeStyle = theme.borderHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(2, FRAME_H);
  ctx.lineTo(2, 2);
  ctx.lineTo(FRAME_W - 2, 2);
  ctx.lineTo(FRAME_W - 2, FRAME_H);
  ctx.stroke();

  const slotRects: Array<{ x: number; y: number; w: number; h: number; charSide: 'left' | 'right' }> = [];

  for (let i = 0; i < 4; i++) {
    const sx = SIDE_MARGIN;
    const sy = TOP_HEADER + i * (SLOT_H + SLOT_GAP);
    const charSide = theme.charSides[i] ?? 'right';
    slotRects.push({ x: sx, y: sy, w: SLOT_W, h: SLOT_H, charSide });

    // Punch transparent window cleanly for each photo slot!
    ctx.clearRect(sx, sy, SLOT_W, SLOT_H);

    // Clip inside slot to draw character peeking from bottom corner + hanging winter accents
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, SLOT_W, SLOT_H);
    ctx.clip();

    // Subtle hanging snow crystals at top edge opposite the character
    const hangBaseX = charSide === 'right' ? sx + 64 : sx + SLOT_W - 140;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 2; k++) {
      const hx = hangBaseX + k * 66;
      const hh = 42 + (k + i) % 2 * 26;
      ctx.beginPath();
      ctx.moveTo(hx, sy);
      ctx.lineTo(hx, sy + hh);
      ctx.stroke();
      drawSnowflake(ctx, hx, sy + hh + 12, 13, 'rgba(255,255,255,0.92)', 2.4);
    }

    // Gentle snow corner sparkles inside window
    drawStar(
      ctx,
      charSide === 'right' ? sx + SLOT_W - 58 : sx + 58,
      sy + 58,
      11,
      'rgba(255,255,255,0.9)'
    );

    // Cute character peeking up from the bottom corner of this slot!
    const charX = charSide === 'right' ? sx + SLOT_W - 102 : sx + 102;
    theme.drawChar(ctx, charX, sy + SLOT_H + 8, 1.04, i);

    ctx.restore();

    // Crisp hand-drawn border around the photo slot
    ctx.strokeStyle = theme.borderHex;
    ctx.lineWidth = 5;
    ctx.strokeRect(sx, sy, SLOT_W, SLOT_H);
  }

  // Extract individual slot guide overlays for live webcam framing
  const slots: SlotBounds[] = slotRects.map((rect) => {
    const guideCanvas = document.createElement('canvas');
    guideCanvas.width = rect.w;
    guideCanvas.height = rect.h;
    const gctx = guideCanvas.getContext('2d');
    if (gctx) {
      gctx.drawImage(canvas, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
    }
    return {
      x: rect.x,
      y: rect.y,
      width: rect.w,
      height: rect.h,
      charSide: rect.charSide,
      guideDataUrl: guideCanvas.toDataURL('image/png'),
    };
  });

  const overlayDataUrl = canvas.toDataURL('image/png');
  const overlayImage = await loadImageFromDataUrl(overlayDataUrl);

  const processed: ProcessedFrame = {
    id,
    width: FRAME_W,
    height: FRAME_H,
    overlayDataUrl,
    overlayImage,
    slots,
    slotAspectRatio: SLOT_W / SLOT_H,
    footerBgHex: theme.footerBgHex,
    borderHex: theme.borderHex,
  };

  winterCache.set(id, processed);
  return processed;
}
