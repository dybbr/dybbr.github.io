// GLB 다이어트 (피부 모델용): 위치는 그대로 float(번호 스티커 계산용), 나머지만 양자화 + 텍스처 webp. meshopt 압축은 안 씀(WASM 없이 어디서나 열림, +200KB)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { textureCompress, prune, dedup, resample, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [inp, out, sz] = process.argv.slice(2); const S = parseInt(sz || '1024', 10);
const doc = await io.read(inp);
await doc.transform(dedup(), prune(), resample(), reorder({ encoder: MeshoptEncoder }),
  quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD|JOINTS|WEIGHTS)(_\d+)?$/, quantizeNormal: 8, quantizeTexcoord: 12 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [S, S], quality: 82 }));
await io.write(out, doc);
