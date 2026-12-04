// assets.js — the painted art of FARLIGHT SURVEY (Cio's painted
// technique): every hero subject was painted by the image generator on pure
// magenta #FF00FF, chroma-keyed and despilled into a transparent PNG under
// game/assets/ (see tools/chroma-key.py and PALETTE.md). One locked light in
// every painting: warm light from upper right, cast shadow to lower left.
//
// This module only loads and hands out the images. Every renderer falls
// back to its procedural painting while an image is still loading or if
// it fails, so the game never shows a hole.

const FILES = {
  mothIdle: 'moth-idle.png',
  mothThrust: 'moth-thrust.png',
  titleHero: 'title-hero.png',
  gate: 'gate.png',
  planetGas: 'planet-gas.png',
  planetRinged: 'planet-ringed.png',
  planetDesert: 'planet-desert.png',
  planetIce: 'planet-ice.png',
  planetLava: 'planet-lava.png',
  planetToxic: 'planet-toxic.png',
  planetAsh: 'planet-ash.png',
  sigIce: 'sig-ice.png',
  sigDataCore: 'sig-datacore.png',
  sigDerelict: 'sig-derelict.png',
  sigIonLace: 'sig-ionlace.png',
  sigLongEye: 'sig-longeye.png',
  sigStormChart: 'sig-stormchart.png',
  sigPod: 'sig-pod.png',
  sigArtifact: 'sig-artifact.png',
  sigMine: 'sig-mine.png',
  shrouded: 'shrouded.png',
  backdrop: 'backdrop-nebula.jpg',
  stormTexture: 'storm-texture.jpg',
  nebulaWisp: 'nebula-wisp.png',
  panelTexture: 'panel-texture.jpg',
};

// Planet type key (map.js) -> painted sprite name.
export const PLANET_SPRITES = {
  gas: 'planetGas', ringed: 'planetRinged', desert: 'planetDesert',
  ice: 'planetIce', lava: 'planetLava', toxic: 'planetToxic', ash: 'planetAsh',
};
// How wide to draw each planet painting, as a multiple of the planet's
// radius: the sphere fills its frame except for the ringed world, whose
// ring spans the frame while the sphere is ~52% of it.
export const PLANET_DRAW_SCALE = {
  gas: 2.08, ringed: 3.9, desert: 2.08, ice: 2.08,
  lava: 2.08, toxic: 2.08, ash: 2.08,
};

// Discovery type key (discoveries.js) -> painted signal sprite name.
export const SIGNAL_SPRITES = {
  ice: 'sigIce', dataCore: 'sigDataCore', derelict: 'sigDerelict',
  ionLace: 'sigIonLace', longEye: 'sigLongEye', stormChart: 'sigStormChart',
  pod: 'sigPod', artifact: 'sigArtifact', mine: 'sigMine',
};

const images = {};
let loadStarted = false;

export function loadSprites() {
  if (loadStarted) return ready;
  loadStarted = true;
  const jobs = Object.entries(FILES).map(([name, file]) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images[name] = img; resolve(); };
    img.onerror = () => resolve(); // fallback painters cover a missing file
    img.src = './assets/' + file;
  }));
  ready = Promise.all(jobs);
  return ready;
}

// Resolves when every sprite has loaded (or failed). Never rejects.
export let ready = Promise.resolve();
loadSprites();

// The painted image for a name, or null while it is not usable yet.
export function sprite(name) {
  const img = images[name];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

// Draw a sprite centred on (x, y) inside a box of the given width and
// height, preserving its aspect (contain). Returns false when not loaded.
export function drawSprite(ctx, name, x, y, w, h) {
  const img = sprite(name);
  if (!img) return false;
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x - dw / 2, y - dh / 2, dw, dh);
  return true;
}

// Draw a sprite with an explicit anchor: the point (ax, ay) of the image
// (0..1 fractions) lands on (x, y). Used for the Moth, whose thrust
// painting carries its plume to the left of the hull.
export function drawAnchored(ctx, name, x, y, w, ax, ay) {
  const img = sprite(name);
  if (!img) return false;
  const h = w * img.naturalHeight / img.naturalWidth;
  ctx.drawImage(img, x - ax * w, y - ay * h, w, h);
  return true;
}
