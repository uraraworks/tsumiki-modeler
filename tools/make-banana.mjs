// はたけノート向けローポリモデル「バナナ」を生成する（unitCm=1、全パーツ単色）。
// 使い方: node tools/make-banana.mjs   出力: samples/banana.json / samples/banana.glb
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
const C = { stemTop: '#a6cc6e', stemBase: '#8fb85c', l1: '#58ad4a', l2: '#63b852', l3: '#4ea044' };
let doc = createNewDoc();
doc = applyCommand(doc, { type: 'removePart', partId: doc.parts[0].id });
doc = { ...doc, name: 'バナナの株', unitCm: 1, texelsPerUnit: 1, palette: Object.values(C) };
const add = (name, type, props) => { doc = applyCommand(doc, { type: 'addPart', part: { name, type, colorMode: 'solid', ...props } }); };

// 主茎（偽茎）：直径16→12cm、高さ120cm。根元30cmは濃い色
add('主茎_根元', 'cylinder', { radius: 8, radiusTop: 7, radiusBottom: 8, height: 30, segments: 10, position: [0, 15, 0], color: C.stemBase });
add('主茎_上', 'cylinder', { radius: 7, radiusTop: 6, radiusBottom: 7, height: 92, segments: 10, position: [0, 76, 0], color: C.stemTop });
// 子株2本（高さ45cm・35cm）と、それぞれの小さな葉
const pups = [[24, 8, 45, 4], [-14, -22, 35, 3]];
pups.forEach(([x, z, h, rr], i) => {
  add(`子株${i + 1}_根元`, 'cylinder', { radius: rr + 1, radiusTop: rr, radiusBottom: rr + 1, height: 15, segments: 8, position: [x, 7, z], color: C.stemBase });
  add(`子株${i + 1}_上`, 'cylinder', { radius: rr, radiusTop: rr - 1, radiusBottom: rr, height: h - 15, segments: 8, position: [x, 15 + (h - 15) / 2 | 0, z], color: C.stemTop });
  [0, 1].forEach(k => {
    const az = (i * 90 + k * 180 + 30) * Math.PI / 180, pitch = 40, L = 36;
    const c = [x + Math.cos(az) * Math.cos(pitch * Math.PI / 180) * L / 2, h + Math.sin(pitch * Math.PI / 180) * L / 2, z + Math.sin(az) * Math.cos(pitch * Math.PI / 180) * L / 2];
    add(`子株${i + 1}_葉${k + 1}`, 'box', { size: [L, 1, 14], position: c.map(r), rotation: [0, deg(-az * 180 / Math.PI), pitch], color: C.l3 });
  });
});
// 大きな葉8枚：45度間隔で放射。立つ葉と寝る葉を交互に。各葉＝斜め上に伸びる板＋先が垂れる板。
// ボックスのローカルx軸が葉の長手。rotation=[0, 方位(-az), 仰角] のとき方向は (cos p cos az, sin p, cos p sin az)。
const top = 122;
const leafColors = [C.l1, C.l2, C.l3];
const widths = [34, 38, 32, 36];
for (let i = 0; i < 8; i++) {
  const az = (i * 45 + 10) * Math.PI / 180, azDeg = deg(-az * 180 / Math.PI);
  const steep = i % 2 === 0;
  const p1 = steep ? 68 : 25, p2 = steep ? -20 : -12;
  const L1 = 80, L2 = 78, w = widths[i % 4], color = leafColors[i % 3];
  const d1 = [Math.cos(az) * Math.cos(p1 * Math.PI / 180), Math.sin(p1 * Math.PI / 180), Math.sin(az) * Math.cos(p1 * Math.PI / 180)];
  const start = [Math.cos(az) * 4, top, Math.sin(az) * 4];
  const c1 = start.map((v, k) => v + d1[k] * L1 / 2);
  const end1 = start.map((v, k) => v + d1[k] * L1);
  const d2 = [Math.cos(az) * Math.cos(p2 * Math.PI / 180), Math.sin(p2 * Math.PI / 180), Math.sin(az) * Math.cos(p2 * Math.PI / 180)];
  const c2 = end1.map((v, k) => v + d2[k] * L2 / 2);
  add(`葉${i + 1}_立ち上がり`, 'box', { size: [L1, 2, w], position: c1.map(r), rotation: [0, azDeg, deg(p1)], color });
  add(`葉${i + 1}_垂れ`, 'box', { size: [L2, 2, w - 4], position: c2.map(r), rotation: [0, azDeg, deg(p2)], color });
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'banana.json'), serializeDoc(doc) + '\n');
const report = validateModelReport(doc);
if (!report.valid) throw new Error(report.errors.join(' / '));
const { glb, stats } = buildGlb(doc);
writeFileSync(join(outDir, 'banana.glb'), glb);
const e = modelExtent(doc);
console.log(`パーツ ${doc.parts.length} / min ${e.min.map(r)} / max ${e.max.map(r)} / size ${e.size.map(r)} / ${stats.byteLength} bytes`);
