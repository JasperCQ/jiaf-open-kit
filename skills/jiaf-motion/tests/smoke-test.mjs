#!/usr/bin/env node
/**
 * End-to-end offline smoke test for jiaf-motion (zero npm dependencies).
 * Verifies:
 *   1) motion-audit.mjs flags slop-ppt.html as FAIL with expected anti-PPT rules
 *   2) motion-audit.mjs passes spatial-canvas.html as PASS + emits contact-sheet.png
 *   3) motion-render.mjs renders --still styleframes for spatial-canvas.html
 *   4) motion-render.mjs renders both fixtures to 30fps MP4 with --poster-time Frame 0 baking
 *   5) motion-audit.mjs --video passes spatial-canvas.mp4 (zero dead frames, non-black Frame 0, exact duration)
 *      and fails slop-ppt.mp4 (dead frames / tail hold)
 */
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(__dirname, '..');
const AUDIT_SCRIPT = path.join(SKILL_DIR, 'scripts', 'motion-audit.mjs');
const RENDER_SCRIPT = path.join(SKILL_DIR, 'scripts', 'motion-render.mjs');
const SLOP_HTML = path.join(__dirname, 'fixtures', 'slop-ppt.html');
const SPATIAL_HTML = path.join(__dirname, 'fixtures', 'spatial-canvas.html');

function parseOutDir(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out' && argv[i + 1]) return path.resolve(argv[i + 1]);
  }
  return path.join(os.tmpdir(), `jiaf-motion-smoke-${Date.now()}`);
}

function runNode(scriptPath, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (c) => { stdout += c.toString(); });
    child.stderr.on('data', (c) => { stderr += c.toString(); });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

async function main() {
  const outRoot = parseOutDir(process.argv.slice(2));
  await fs.mkdir(outRoot, { recursive: true });
  console.log(`Output directory: ${outRoot}`);

  // 1) Audit slop-ppt.html -> must FAIL and hit expected anti-PPT rules
  console.log('\n[1/6] Auditing slop-ppt.html (expect FAIL)...');
  const slopAuditDir = path.join(outRoot, 'audit-slop');
  const slopAudit = await runNode(AUDIT_SCRIPT, [
    SLOP_HTML,
    '--out', slopAuditDir,
    '--json',
  ]);
  assert.equal(slopAudit.code, 1, `Expected slop-ppt.html to FAIL (exit 1), got ${slopAudit.code}\n${slopAudit.stderr}`);
  const slopReport = JSON.parse(slopAudit.stdout);
  assert.equal(slopReport.status, 'FAIL');
  const hitRules = new Set(slopReport.dom.rulesHit);
  for (const expectedRule of ['C1', 'C2', 'C3', 'C4', 'C6', 'C7', 'D1', 'P1', 'T1', 'V1', 'V2', 'V3', 'V4', 'V5']) {
    assert.ok(hitRules.has(expectedRule), `Expected slop-ppt.html to trigger ${expectedRule}, got [${[...hitRules].join(', ')}]`);
  }
  // Verify [data-ui="captured"] exemption: none of the findings should come from .captured-embed
  for (const f of slopReport.findings) {
    assert.ok(!f.detail.includes('CAPTURED UI EXEMPT'), `Exempt [data-ui="captured"] element leaked finding: ${JSON.stringify(f)}`);
  }
  console.log(`  PASS: slop-ppt.html cleanly failed with ${slopReport.dom.findingCount} findings covering [${slopReport.dom.rulesHit.join(', ')}]`);

  // 2) Audit spatial-canvas.html -> must PASS + generate contact-sheet.png
  console.log('\n[2/6] Auditing spatial-canvas.html (expect PASS)...');
  const spatialAuditDir = path.join(outRoot, 'audit-spatial');
  const spatialAudit = await runNode(AUDIT_SCRIPT, [
    SPATIAL_HTML,
    '--out', spatialAuditDir,
    '--json',
  ]);
  assert.equal(spatialAudit.code, 0, `Expected spatial-canvas.html to PASS (exit 0), got ${spatialAudit.code}\n${spatialAudit.stdout}\n${spatialAudit.stderr}`);
  const spatialReport = JSON.parse(spatialAudit.stdout);
  assert.equal(spatialReport.status, 'PASS');
  assert.equal(spatialReport.dom.findingCount, 0);
  const contactSheetStat = await fs.stat(spatialReport.contactSheet);
  assert.ok(contactSheetStat.size > 20000, 'contact-sheet.png should be a real non-empty PNG');
  console.log(`  PASS: spatial-canvas.html passed DOM gate (0 findings), contact-sheet=${spatialReport.contactSheet} (${(contactSheetStat.size / 1024).toFixed(1)} KB)`);

  // 3) Render styleframe stills (--still) for spatial-canvas.html
  console.log('\n[3/6] Rendering --still styleframes for spatial-canvas.html...');
  const stillsDir = path.join(outRoot, 'stills');
  const stillRes = await runNode(RENDER_SCRIPT, [
    SPATIAL_HTML,
    '--still', '0.3,2.8,5.0',
    '--out', stillsDir,
    '--json',
  ]);
  assert.equal(stillRes.code, 0, `motion-render.mjs --still failed:\n${stillRes.stderr}`);
  const stillReceipt = JSON.parse(stillRes.stdout);
  assert.equal(stillReceipt.files.length, 3);
  for (const f of stillReceipt.files) {
    const st = await fs.stat(f.path);
    assert.ok(st.size > 10000, `Still PNG too small: ${f.path}`);
  }
  console.log(`  PASS: rendered ${stillReceipt.files.length} styleframe PNGs in ${stillReceipt.elapsedMs}ms`);

  // 4) Render slop-ppt.mp4 (4s @ 30fps, Frame 0 poster baked @ 1.5s)
  console.log('\n[4/6] Rendering slop-ppt.mp4 (4s @ 30fps, --poster-time 1.5)...');
  const slopMp4 = path.join(outRoot, 'slop-ppt.mp4');
  const slopRender = await runNode(RENDER_SCRIPT, [
    SLOP_HTML,
    '--fps', '30',
    '--duration', '4',
    '--poster-time', '1.5',
    '--out', slopMp4,
    '--json',
  ]);
  assert.equal(slopRender.code, 0, `slop-ppt.mp4 render failed:\n${slopRender.stderr}`);
  const slopRenderReceipt = JSON.parse(slopRender.stdout);
  assert.equal(slopRenderReceipt.frames, 120);
  assert.ok(slopRenderReceipt.bytes > 10000);
  console.log(`  PASS: slop-ppt.mp4 (${slopRenderReceipt.frames} frames, ${(slopRenderReceipt.bytes / 1024).toFixed(1)} KB, ${(slopRenderReceipt.elapsedMs / 1000).toFixed(2)}s)`);

  // 5) Render spatial-canvas.mp4 (6s @ 30fps, Frame 0 poster baked @ 0.8s)
  console.log('\n[5/6] Rendering spatial-canvas.mp4 (6s @ 30fps, --poster-time 0.8)...');
  const spatialMp4 = path.join(outRoot, 'spatial-canvas.mp4');
  const spatialRender = await runNode(RENDER_SCRIPT, [
    SPATIAL_HTML,
    '--fps', '30',
    '--duration', '6',
    '--poster-time', '0.8',
    '--out', spatialMp4,
    '--json',
  ]);
  assert.equal(spatialRender.code, 0, `spatial-canvas.mp4 render failed:\n${spatialRender.stderr}`);
  const spatialRenderReceipt = JSON.parse(spatialRender.stdout);
  assert.equal(spatialRenderReceipt.frames, 180);
  assert.ok(spatialRenderReceipt.bytes > 50000);
  console.log(`  PASS: spatial-canvas.mp4 (${spatialRenderReceipt.frames} frames, ${(spatialRenderReceipt.bytes / 1024).toFixed(1)} KB, ${(spatialRenderReceipt.elapsedMs / 1000).toFixed(2)}s)`);

  // 6) Run video frame-level audit on both MP4s
  console.log('\n[6/6] Running motion-audit.mjs --video on spatial-canvas.mp4 (expect PASS) & slop-ppt.mp4 (expect FAIL)...');
  const spatialVideoAudit = await runNode(AUDIT_SCRIPT, [
    '--video', spatialMp4,
    '--fps', '30',
    '--duration', '6',
    '--out', path.join(outRoot, 'video-audit-spatial'),
    '--json',
  ]);
  assert.equal(spatialVideoAudit.code, 0, `Expected spatial-canvas.mp4 video audit to PASS:\n${spatialVideoAudit.stdout}\n${spatialVideoAudit.stderr}`);
  const spatialVidReport = JSON.parse(spatialVideoAudit.stdout);
  assert.equal(spatialVidReport.status, 'PASS');
  assert.equal(spatialVidReport.videoAudit.deadRunCount, 0);
  assert.ok(spatialVidReport.videoAudit.frame0MeanLuma > 20, 'Frame 0 should be bright & non-black');
  console.log(`  PASS: spatial-canvas.mp4 video audit -> duration=${spatialVidReport.videoAudit.duration}s, fps=${spatialVidReport.videoAudit.fps}, frames=${spatialVidReport.videoAudit.frames}, maxBodyStatic=${spatialVidReport.videoAudit.maxBodyStaticFrames}f, tailHold=${spatialVidReport.videoAudit.tailHoldSec}s, Frame0 luma=${spatialVidReport.videoAudit.frame0MeanLuma}/std=${spatialVidReport.videoAudit.frame0StdDev}`);

  const slopVideoAudit = await runNode(AUDIT_SCRIPT, [
    '--video', slopMp4,
    '--fps', '30',
    '--duration', '4',
    '--out', path.join(outRoot, 'video-audit-slop'),
    '--json',
  ]);
  assert.equal(slopVideoAudit.code, 1, `Expected slop-ppt.mp4 video audit to FAIL due to static hold/dead frames, got ${slopVideoAudit.code}`);
  const slopVidReport = JSON.parse(slopVideoAudit.stdout);
  const slopVidRules = slopVidReport.findings.map((f) => f.rule);
  assert.ok(slopVidRules.includes('TAIL_HOLD') || slopVidRules.includes('DEAD_FRAMES'), `Expected TAIL_HOLD or DEAD_FRAMES on slop-ppt.mp4, got [${slopVidRules.join(', ')}]`);
  console.log(`  PASS: slop-ppt.mp4 video audit cleanly failed with [${slopVidRules.join(', ')}] (tailHold=${slopVidReport.videoAudit.tailHoldSec}s)`);

  // Also copy top-level contact-sheet.png alias for convenient review
  const topContactSheet = path.join(outRoot, 'contact-sheet.png');
  await fs.copyFile(spatialReport.contactSheet, topContactSheet);

  console.log('\n=== SMOKE TEST SUMMARY: ALL 6 CHECKS PASSED ===');
  console.log(`slop-ppt.mp4:      ${slopMp4}`);
  console.log(`spatial-canvas.mp4:${spatialMp4}`);
  console.log(`contact-sheet.png: ${topContactSheet}`);
}

main().catch((err) => {
  console.error('\nSMOKE TEST FAILED:', err);
  process.exitCode = 1;
});
