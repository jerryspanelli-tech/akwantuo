import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('spatial manifest composes nested TRS and matrix transforms', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'akwantuo-spatial-'));
  try {
    const input = path.join(directory, 'fixture.glb');
    const output = path.join(directory, 'manifest.json');
    const document = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0, 3, 4, 5] }],
      nodes: [
        { name: 'RIG_TEST_ROOT', translation: [10, 0, 0], scale: [2, 1, 3], children: [1] },
        { name: 'root', translation: [1, 0, 0], children: [2] },
        { name: 'UG_TEST_BUILDING', mesh: 0 },
        { name: 'MATRIX_TEST_BUILDING', matrix: [1,0,0,0, 0,1,0,0, 0,0,1,0, -5,0,0,1], mesh: 0 },
        { name: 'MATRIX_TEST_BUILDING_TWO', translation: [-7, 0, 0], mesh: 0 },
        { name: 'ROAD_SURFACE_TEST', matrix: [1,0,0,0, 0,1,0,0, 0,0,1,0, -5,0,0,1], mesh: 0 }
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ componentType: 5126, count: 8, type: 'VEC3', min: [-1, 0, -1], max: [1, 2, 1] }],
      animations: [{ channels: [{ target: { node: 1, path: 'translation' } }] }],
      skins: [{ name: 'RIG_TEST', joints: [1] }]
    };
    const json = Buffer.from(JSON.stringify(document));
    const paddedLength = Math.ceil(json.length / 4) * 4;
    const chunk = Buffer.alloc(paddedLength, 0x20);
    json.copy(chunk);
    const glb = Buffer.alloc(12 + 8 + chunk.length);
    glb.write('glTF', 0, 'ascii');
    glb.writeUInt32LE(2, 4);
    glb.writeUInt32LE(glb.length, 8);
    glb.writeUInt32LE(chunk.length, 12);
    glb.writeUInt32LE(0x4e4f534a, 16);
    chunk.copy(glb, 20);
    fs.writeFileSync(input, glb);

    const script = path.resolve('scripts/build-master-world-spatial-manifest.mjs');
    const run = spawnSync(process.execPath, [script, '--input', input, '--output', output, '--cell-size', '5', '--chunk-size', '150', '--max-static-nodes-per-chunk', '1'], {
      encoding: 'utf8'
    });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    const manifest = JSON.parse(fs.readFileSync(output, 'utf8'));
    assert.equal(manifest.summary.nodeCount, 6);
    assert.equal(manifest.coordinateSystem.axes.geographicOrientation, 'unverified against named landmarks and coast/water geometry');
    assert.equal(manifest.summary.meshNodeCount, 4);
    assert.equal(manifest.summary.cellCount, 6);
    assert.equal(manifest.summary.animationTargetCount, 1);
    assert.equal(manifest.summary.animationChannelCount, 1);
    assert.equal(manifest.summary.runtimeClassCounts.animated, 1);
    assert.equal(manifest.summary.skinDefinitionCount, 1);
    assert.equal(manifest.summary.skinReferencedNodeCount, 0);
    assert.equal(manifest.summary.skinJointNodeCount, 1);
    assert.equal(manifest.summary.meshNodesParentedToJointNodes, 1);
    assert.equal(manifest.summary.rigRootMeshNodeCounts.RIG_TEST_ROOT, 1);
    assert.equal(manifest.summary.staticChunkCandidateCount, 2);
    assert.equal(manifest.summary.animatedInstanceCount, 1);
    assert.equal(manifest.summary.protectedInfrastructureCount, 1);
    assert.equal(manifest.infrastructureInstances.length, 1);
    assert.equal(manifest.infrastructureInstances[0].nodeIndex, 5);
    assert.equal(manifest.infrastructureInstances[0].infrastructureCategory, 'road-surface');
    assert.equal(manifest.staticChunkCandidates.every((chunk) => !chunk.nodeIndices.includes(5)), true);
    assert.equal(manifest.staticChunkCandidates.length, 2);
    assert.deepEqual(manifest.staticChunkCandidates.map((chunk) => chunk.nodeIndices), [[3], [4]]);
    assert.deepEqual(manifest.staticChunkCandidates[0].materialIndices, [-1]);
    assert.equal(manifest.staticChunkCandidates[0].primitiveCount, 1);
    assert.equal(manifest.staticChunkCandidates[0].batchGroups.length, 1);
    assert.equal(manifest.staticChunkCandidates[0].batchGroups[0].materialIndex, -1);
    assert.equal(manifest.staticChunkCandidates[0].batchGroups[0].mode, 4);
    assert.deepEqual(manifest.staticChunkCandidates[0].batchGroups[0].attributes, [
      { semantic: "POSITION", componentType: 5126, type: "VEC3", normalized: false }
    ]);
    assert.deepEqual(manifest.staticChunkCandidates[0].batchGroups[0].nodePrimitiveRefs, [
      { nodeIndex: 3, meshIndex: 0, primitiveIndex: 0 }
    ]);
    assert.equal(manifest.staticChunkCandidates.every((chunk) => chunk.nodeIndices.length <= 1), true);
    assert.deepEqual(manifest.staticChunkCandidates[0].bounds.min, [-6, 0, -1]);
    assert.deepEqual(manifest.staticChunkCandidates[1].bounds.min, [-8, 0, -1]);
    assert.deepEqual(manifest.staticChunkCandidates[1].bounds.max, [-6, 2, 1]);
    assert.equal(manifest.animatedInstances.length, 1);
    assert.equal(manifest.animatedInstances[0].rigRootName, 'RIG_TEST_ROOT');

    const trs = manifest.nodes.find((node) => node.name === 'UG_TEST_BUILDING');
    assert.deepEqual(trs.bounds.min, [10, 0, -3]);
    assert.deepEqual(trs.bounds.max, [14, 2, 3]);
    assert.equal(trs.semanticGroup, 'university-of-ghana-campus');
    assert.equal(trs.runtimeClass, 'animated');
    assert.equal(trs.hasAnimatedAncestor, true);

    const matrix = manifest.nodes.find((node) => node.name === 'MATRIX_TEST_BUILDING');
    assert.deepEqual(matrix.bounds.min, [-6, 0, -1]);
    assert.deepEqual(matrix.bounds.max, [-4, 2, 1]);
    assert.equal(matrix.runtimeClass, 'static');
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
