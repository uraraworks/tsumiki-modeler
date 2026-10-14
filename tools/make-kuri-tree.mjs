// はたけノート向けローポリモデル「栗の大木」を生成する（unitCm=1、全パーツ単色）。
// 使い方: node tools/make-kuri-tree.mjs   出力: samples/kuri-tree.json / samples/kuri-tree.glb
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { applyCommand } from '../src/commands.js';
import { createNewDoc, serializeDoc, modelExtent } from '../src/model.js';
import { validateModelReport } from '../src/model-validation.js';
import { buildGlb } from '../src/gltf-export.js';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'samples');
const r = Math.round;
const deg = v => ((Math.round(v) % 360) + 360) % 360;
const C = { bark: '#6b4a30', root: '#7a5638', branch: '#75523a', g1: '#3f8a3f', g2: '#4a9844', g3: '#53a24b', g4: '#3a7f3b' };
let doc = createNewDoc();
doc = applyCommand(doc, { type: 'removePart', partId: doc.parts[0].id });
doc = { ...doc, name: '栗の大木', unitCm: 1, texelsPerUnit: 1, palette: [C.bark, C.root, C.branch, C.g1, C.g2, C.g3, C.g4] };
const add = (name, type, props) => { doc = applyCommand(doc, { type: 'addPart', part: { name, type, colorMode: 'solid', ...props } }); };

// 根張り（地面から50cmの円錐台）と幹（直径60cm前後、y=40〜330）
add('根張り', 'cylinder', { radius: 56, radiusTop: 32, radiusBottom: 56, height: 50, segments: 12, position: [0, 25, 0], color: C.root });
add('幹', 'cylinder', { radius: 32, radiusTop: 25, radiusBottom: 32, height: 290, segments: 12, position: [0, 185, 0], color: C.bark });
// 根の盛り上がり：外へ傾けた円錐
for (let i = 0; i < 5; i++) {
  const az = (i * 72 + 20) * Math.PI / 180, tilt = 40;
  const d = [Math.cos(az), 0, Math.sin(az)];
  const cx = d[0] * 48, cz = d[2] * 48;
  // 円筒のローカルy軸を外向きへ寝かせる：rotY で方位、rotZ でなく X/Z 合成を避け、中心を外へ置いて傾ける
  add(`根${i + 1}`, 'cylinder', { radius: 14, radiusTop: 4, radiusBottom: 14, height: 50, segments: 8, position: [r(cx), 32, r(cz)], rotation: [deg(d[2] * tilt), 0, deg(-d[0] * tilt)], color: C.root });
}
// 上に伸びる太い枝3本（幹の頂部 y=310 から外へ30度傾けて長さ300）
const branches = [['枝(+x)', 'z', -1], ['枝(-x)', 'z', 1], ['枝(+z)', 'x', 1]];
const len = 300, tilt = 30, rad = tilt * Math.PI / 180;
for (const [name, axis, sign] of branches) {
  const horiz = Math.sin(rad) * len / 2, up = Math.cos(rad) * len / 2;
  const pos = axis === 'z' ? [r(-sign * horiz), r(310 + up), 0] : [0, r(310 + up), r(sign * horiz)];
  const rotation = axis === 'z' ? [0, 0, deg(sign * tilt)] : [deg(sign * tilt), 0, 0];
  add(name, 'cylinder', { radius: 17, radiusTop: 11, radiusBottom: 17, height: len, segments: 8, position: pos, rotation, color: C.branch });
}
// 樹冠：大小の球を重ねる（樹冠の下端は約 y=260、頂点は y=800）
const crown = [
  [0, 640, 0, 160, C.g1], [-240, 520, 20, 150, C.g2], [250, 530, -20, 150, C.g3], [30, 460, 200, 150, C.g4],
  [-30, 470, -210, 145, C.g2], [-130, 610, 130, 120, C.g3], [140, 620, -120, 120, C.g4], [150, 420, 130, 110, C.g1], [-150, 380, -100, 120, C.g3],
];
crown.forEach(([x, y, z, rr, color], i) => add(`樹冠${i + 1}`, 'sphere', { radius: rr, segments: 12, position: [x, y, z], color }));

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'kuri-tree.json'), serializeDoc(doc) + '\n');
const report = validateModelReport(doc);
if (!report.valid) throw new Error(report.errors.join(' / '));
const { glb, stats } = buildGlb(doc);
writeFileSync(join(outDir, 'kuri-tree.glb'), glb);
const e = modelExtent(doc);
console.log(`パーツ ${doc.parts.length} / min ${e.min.map(r)} / max ${e.max.map(r)} / size ${e.size.map(r)} / ${stats.byteLength} bytes`);
