// はたけノート向けローポリモデル「片流れの小屋」を生成する（unitCm=1、全パーツ単色）。
// 使い方: node tools/make-shed.mjs   出力: samples/shed.json / samples/shed.glb
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { applyCommand } from '../src/commands.js';
import { createNewDoc, serializeDoc, modelExtent } from '../src/model.js';
import { validateModelReport } from '../src/model-validation.js';
import { buildGlb } from '../src/gltf-export.js';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'samples');
const r = Math.round;
const C = { wall: '#c9a06a', board: '#a97f4c', roof: '#7a4b2e', door: '#6b4a30', knob: '#e8d49a', glass: '#a8d0e0' };
let doc = createNewDoc();
doc = applyCommand(doc, { type: 'removePart', partId: doc.parts[0].id });
doc = { ...doc, name: '片流れの小屋', unitCm: 1, texelsPerUnit: 1, palette: Object.values(C) };
const add = (name, type, props) => { doc = applyCommand(doc, { type: 'addPart', part: { name, type, colorMode: 'solid', ...props } }); };

// 壁の本体：幅300(x)×奥行200(z)、壁の高さは -x 側 200cm・+x 側 260cm。
// メッシュ（原点 y=130 を中心とする局所座標）：床面 y=-130、上面は -x 側 +70(=世界200)・+x 側 +130(=世界260)。
add('壁', 'box', { size: [300, 260, 200], position: [0, 130, 0], color: C.wall });
doc = {
  ...doc,
  parts: doc.parts.map(part => {
    if (part.name !== '壁') return part;
    const { size, radius, height, segments, texture, ...rest } = part;
    return {
      ...rest, type: 'mesh',
      vertices: [[-150, -130, -100], [150, -130, -100], [150, 130, -100], [-150, 70, -100], [-150, -130, 100], [150, -130, 100], [150, 130, 100], [-150, 70, 100]],
      faces: [[4, 5, 6, 7], [1, 0, 3, 2], [3, 7, 6, 2], [0, 1, 5, 4], [1, 2, 6, 5], [0, 4, 7, 3]],
    };
  }),
};

// 屋根：壁上面の傾き atan(60/300)≈11.3° に合わせた厚さ14cmの板。四方に約40cm張り出す。
const slope = Math.atan(60 / 300), slopeDeg = r(slope * 180 / Math.PI);
const roofLen = r((300 + 80) / Math.cos(slope));
const nx = -Math.sin(slope), ny = Math.cos(slope); // 板の上向き法線
add('屋根', 'box', { size: [roofLen, 14, 280], position: [r(0 + nx * 7), r(230 + ny * 7), 0], rotation: [0, 0, slopeDeg], color: C.roof });

// +x 面の縦の板目ライン（z=-50, 0, 50。50cm間隔）
[-50, 0, 50].forEach((z, i) => add(`板目${i + 1}`, 'box', { size: [2, 258, 2], position: [150, 129, z], color: C.board }));
// 扉（z=-40 中心、幅105・高さ190）と取っ手
add('扉', 'box', { size: [4, 190, 105], position: [152, 95, -40], color: C.door });
add('取っ手', 'sphere', { radius: 3, segments: 8, position: [155, 95, 5], color: C.knob });
// 窓（z=55 中心、幅70・高さ60、下端125）と木枠
add('窓枠', 'box', { size: [4, 68, 78], position: [152, 155, 55], color: C.door });
add('窓ガラス', 'box', { size: [2, 60, 70], position: [154, 155, 55], color: C.glass });

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'shed.json'), serializeDoc(doc) + '\n');
const report = validateModelReport(doc);
if (!report.valid) throw new Error(report.errors.join(' / '));
const { glb, stats } = buildGlb(doc);
writeFileSync(join(outDir, 'shed.glb'), glb);
const e = modelExtent(doc);
console.log(`パーツ ${doc.parts.length} / min ${e.min.map(r)} / max ${e.max.map(r)} / size ${e.size.map(r)} / ${stats.byteLength} bytes`);
