#!/usr/bin/env node
/**
 * Self-contained sample verifier, CVE scanner, and bounded Tier-2 repair helper
 * for public `googlemaps-samples/reference-solutions` GitHub Actions workflows.
 *
 * Subcommands:
 *   node .github/scripts/verify_sample.mjs scan   [--root .] [--max-apps 10] [--policy fixable-high] [--json-out scan.json]
 *   node .github/scripts/verify_sample.mjs verify --apps sol/fw[,...] [--root .] [--tier1-fix] [--skip-browser]
 *                                                 [--policy fixable-high] [--changed-files-file changed.txt]
 *                                                 [--summary-md summary.md] [--summary-json summary.json]
 *                                                 [--screenshots-dir .github-verify-artifacts]
 *   node .github/scripts/verify_sample.mjs tier2-repair --app sol/fw [--root .] [--max-retries 3]
 *                                                 [--prompt-template .github/scripts/tier2_repair_prompt.txt]
 *                                                 [--summary-md summary.md] [--summary-json summary.json]
 */

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const BUILD_PLACEHOLDER_KEY = 'DEMO_BUILD_KEY_NOT_FOR_PRODUCTION';
const MIN_NODE_MAJOR = 22;

const FRAMEWORKS = {
  'static-vanilla-js': {
    envVar: 'GOOGLE_MAPS_API_KEY',
    envFile: '.env',
    install: [['npm', ['install', '--no-audit', '--no-fund']]],
    typecheck: [['node', ['--check', 'app.js']], ['node', ['--check', 'server.mjs']]],
    build: [['npm', ['run', 'build']]],
    serve: (port) => ['node', ['server.mjs', '--host', '127.0.0.1', '--port', String(port)]],
  },
  'react-vite': {
    envVar: 'VITE_GOOGLE_MAPS_API_KEY',
    envFile: '.env.local',
    clientBundled: true,
    install: [['npm', ['install', '--no-audit', '--no-fund']]],
    typecheck: [['npx', ['tsc', '--noEmit']]],
    build: [['npm', ['run', 'build']]],
    serve: (port) => ['npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort']],
  },
  'react18-vite': {
    envVar: 'VITE_GOOGLE_MAPS_API_KEY',
    envFile: '.env.local',
    clientBundled: true,
    install: [['npm', ['install', '--no-audit', '--no-fund']]],
    typecheck: [['npx', ['tsc', '--noEmit']]],
    build: [['npm', ['run', 'build']]],
    serve: (port) => ['npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort']],
  },
  nextjs: {
    envVar: 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY',
    envFile: '.env.local',
    clientBundled: true,
    install: [['npm', ['install', '--no-audit', '--no-fund']]],
    typecheck: [['npx', ['tsc', '--noEmit']]],
    build: [['npm', ['run', 'build']]],
    serve: (port) => ['npx', ['next', 'start', '--hostname', '127.0.0.1', '--port', String(port)]],
  },
  sveltekit: {
    envVar: 'PUBLIC_GOOGLE_MAPS_API_KEY',
    envFile: '.env',
    clientBundled: true,
    install: [['npm', ['install', '--no-audit', '--no-fund']]],
    typecheck: [['npm', ['run', 'check']]],
    build: [['npm', ['run', 'build']]],
    serve: (port) => ['npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort']],
  },
  'vue-vite': {
    envVar: 'VITE_GOOGLE_MAPS_API_KEY',
    envFile: '.env.local',
    clientBundled: true,
    install: [['npm', ['install', '--no-audit', '--no-fund']]],
    typecheck: [['npx', ['vue-tsc', '--noEmit']]],
    build: [['npm', ['run', 'build']]],
    serve: (port) => ['npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort']],
  },
  angular: {
    envVar: 'GOOGLE_MAPS_API_KEY',
    envFile: '.env',
    install: [['npm', ['install', '--no-audit', '--no-fund']]],
    typecheck: [['npx', ['tsc', '--noEmit']], ['node', ['--check', 'serve-dist.mjs']]],
    build: [['npm', ['run', 'build']]],
    serve: (port) => ['node', ['serve-dist.mjs', '--host', '127.0.0.1', '--port', String(port)]],
  },
  'python-fastapi': {
    envVar: 'GOOGLE_MAPS_API_KEY',
    envFile: '.env',
    install: [
      ['python3', ['-m', 'venv', '.venv']],
      ['.venv/bin/pip', ['install', '-q', '-r', 'requirements.txt']],
    ],
    typecheck: [['.venv/bin/python', ['-m', 'compileall', '-q', '-x', '^\\./?\\.venv', '.']]],
    build: [['.venv/bin/python', ['-m', 'compileall', '-q', '-x', '^\\./?\\.venv', '.']]],
    serve: (port) => ['.venv/bin/uvicorn', ['main:app', '--host', '127.0.0.1', '--port', String(port)]],
  },
  'nodejs-web': {
    envVar: 'GOOGLE_MAPS_API_KEY',
    envFile: '.env',
    install: [['npm', ['install', '--no-audit', '--no-fund']]],
    typecheck: [['npx', ['tsc', '--noEmit']]],
    build: [['npm', ['run', 'build']]],
    serve: (port) => ['node', ['dist/server.js', '--host', '127.0.0.1', '--port', String(port)]],
  },
};

const PYTHON_MIN_FLOORS = {
  fastapi: [0, 128],
  uvicorn: [0, 34],
  httpx: [0, 28],
  pydantic: [2, 10],
  'python-dotenv': [1, 2],
  starlette: [1, 3, 1],
  anyio: [4, 14, 2],
  certifi: [2026, 10, 18],
  idna: [3, 15],
};

const TIER1_ALLOWED_NAMES = new Set([
  'package.json',
  'package-lock.json',
  'requirements.txt',
  'verification_report.md',
  'screenshot.png',
]);
const TIER1_SCREENSHOT_RE = /^(?:web-samples\/)?[^/]+\/screenshots\/[^/]+\.png$/;
const SECRET_RE = /AIza[0-9A-Za-z\-_]{35}/;
const LOCAL_PATH_RE = /(\/usr\/local\/google\/|\/Users\/[A-Za-z0-9_.-]+\/|\/google\/src\/cloud\/|file:\/\/\/)/;
const THIRD_PARTY_CDN_RE = /https?:\/\/(?:unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|esm\.sh)\/[^"'\s>)]+/gi;
const EXACT_SEMVER_RE = /(?:@|\/)\d+\.\d+\.\d+(?:[/?#]|$)/;
const FLOATING_TAG_RE = /@(?:latest|next|beta|alpha|canary)(?:[/?#]|$)/i;
const SWIFTSHADER_NOISE_RE = /Automatic fallback to software WebGL|Vector maps.*falling back to raster/i;

function parseArgs(argv) {
  const [cmd, ...rest] = argv;
  const opts = {};
  for (let i = 0; i < rest.length; i += 1) {
    const tok = rest[i];
    if (tok.startsWith('--')) {
      const key = tok.slice(2);
      const next = rest[i + 1];
      if (!next || next.startsWith('--')) {
        opts[key] = true;
      } else {
        opts[key] = next;
        i += 1;
      }
    }
  }
  return { cmd, opts };
}

function collectSecrets() {
  return [
    process.env.GOOGLE_MAPS_API_KEY,
    process.env.GEMINI_API_KEY,
    process.env.VERTEX_AI_API_KEY,
    process.env.GOOGLE_ACCESS_TOKEN,
  ].filter((s) => typeof s === 'string' && s.trim().length >= 12);
}

function redact(text, secrets = collectSecrets()) {
  let out = String(text || '');
  for (const s of secrets) {
    if (s) out = out.split(s).join('[REDACTED]');
  }
  return out;
}

function parseVersionTuple(raw) {
  const m = String(raw || '').trim().replace(/^[vV^~>=<\s]+/, '').match(/^(\d+(?:\.\d+)*)/);
  return m ? m[1].split('.').map((n) => Number.parseInt(n, 10)) : null;
}

function cmpTuple(a, b) {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

function computeFingerprint(sol, fw, cveIds) {
  const norm = [...new Set((cveIds || []).map((c) => String(c).trim().toUpperCase()).filter(Boolean))].sort();
  return `${sol}/${fw}:${norm.length ? norm.join(',') : 'none'}`;
}

function isTier1AllowedFile(relPath) {
  const norm = String(relPath || '').trim().replaceAll('\\', '/').replace(/^\.\//, '');
  if (!norm) return false;
  const base = norm.split('/').pop();
  return TIER1_ALLOWED_NAMES.has(base) || TIER1_SCREENSHOT_RE.test(norm);
}

function runCommand(bin, args, cwd, env, timeoutMs = 300000) {
  try {
    const out = execFileSync(bin, args, {
      cwd,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: timeoutMs,
      maxBuffer: 20 * 1024 * 1024,
    });
    return { ok: true, code: 0, output: out || '' };
  } catch (err) {
    const combined = `${err.stdout || ''}\n${err.stderr || ''}\n${err.message || ''}`;
    return { ok: false, code: typeof err.status === 'number' ? err.status : 1, output: combined };
  }
}

function walkSourceFiles(rootDir) {
  const excluded = new Set(['node_modules', '.venv', '.next', 'dist', '.svelte-kit', '.angular', '.git', 'skills']);
  const exts = new Set(['.html', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.svelte', '.py', '.json', '.md', '.txt']);
  const out = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (excluded.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        if (['package-lock.json', '.env', '.env.local'].includes(entry.name)) continue;
        if (exts.has(path.extname(entry.name).toLowerCase())) out.push(full);
      }
    }
  }
  walk(rootDir);
  return out;
}

function runStaticChecks(projDir, fwSlug) {
  const errors = [];
  const files = walkSourceFiles(projDir);
  for (const fp of files) {
    const rel = path.relative(projDir, fp).replaceAll('\\', '/');
    const txt = fs.readFileSync(fp, 'utf8');
    if (SECRET_RE.test(txt)) errors.push(`[HARDCODED_SECRET] ${rel}`);
    if (LOCAL_PATH_RE.test(txt)) errors.push(`[LOCAL_PATH_LEAK] ${rel}`);
    if (fp.endsWith('.html')) {
      const tagRe = /<(script|link)\b([^>]*?)>/gi;
      let m;
      while ((m = tagRe.exec(txt)) !== null) {
        const tag = m[1].toLowerCase();
        const attrs = m[2];
        if (tag === 'link' && /\brel\s*=\s*["']preconnect["']/i.test(attrs)) continue;
        const urls = attrs.match(THIRD_PARTY_CDN_RE);
        if (!urls) continue;
        for (const u of urls) {
          if (FLOATING_TAG_RE.test(u) || !EXACT_SEMVER_RE.test(u)) {
            errors.push(`[UNPINNED_CDN_ASSET] ${rel}: ${u}`);
          }
          if (!(/\bintegrity\s*=\s*["']sha(?:256|384|512)-/i.test(attrs) && /\bcrossorigin\s*=\s*["']anonymous["']/i.test(attrs))) {
            errors.push(`[MISSING_CDN_SRI] ${rel}: ${u}`);
          }
        }
      }
      const imapRe = /<script\b[^>]*type\s*=\s*["']importmap["'][^>]*>([\s\S]*?)<\/script>/gi;
      let im;
      while ((im = imapRe.exec(txt)) !== null) {
        const urls = im[1].match(THIRD_PARTY_CDN_RE) || [];
        for (const u of urls) {
          if (FLOATING_TAG_RE.test(u) || !EXACT_SEMVER_RE.test(u)) {
            errors.push(`[UNPINNED_CDN_ASSET] ${rel} (importmap): ${u}`);
          }
        }
      }
    }
  }

  const pkgPath = path.join(projDir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const nodeSpec = pkg?.engines?.node;
      if (typeof nodeSpec === 'string' && nodeSpec.trim()) {
        const m = nodeSpec.match(/(\d+)/);
        if (m && Number.parseInt(m[1], 10) < MIN_NODE_MAJOR) {
          errors.push(`[EOL_NODE_ENGINE] package.json: engines.node="${nodeSpec}" (< ${MIN_NODE_MAJOR})`);
        }
      }
      if (fwSlug === 'react18-vite') {
        for (const dep of ['react', 'react-dom']) {
          const v = pkg?.dependencies?.[dep];
          const vt = parseVersionTuple(v);
          if (vt && vt[0] >= 19) {
            errors.push(`[REACT18_PIN_VIOLATION] package.json: ${dep}=${v} (must remain React 18)`);
          }
        }
      }
    } catch {
      errors.push('[INVALID_PACKAGE_JSON] package.json');
    }
  }

  const lockPath = path.join(projDir, 'package-lock.json');
  if (fwSlug === 'react18-vite' && fs.existsSync(lockPath)) {
    try {
      const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
      for (const dep of ['react', 'react-dom']) {
        const v = lock?.packages?.[`node_modules/${dep}`]?.version;
        const vt = parseVersionTuple(v);
        if (vt && vt[0] >= 19) {
          errors.push(`[REACT18_PIN_VIOLATION] package-lock.json: ${dep}@${v} (must remain React 18)`);
        }
      }
    } catch {
      errors.push('[INVALID_LOCKFILE] package-lock.json');
    }
  }

  if (fwSlug === 'python-fastapi') {
    const reqPath = path.join(projDir, 'requirements.txt');
    if (fs.existsSync(reqPath)) {
      const lines = fs.readFileSync(reqPath, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const clean = line.split('#')[0].trim();
        const m = clean.match(/^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*(==|>=|~=|<=)\s*(\d+(?:\.\d+)*)/);
        if (!m) continue;
        const name = m[1].toLowerCase().replaceAll('_', '-');
        const floor = PYTHON_MIN_FLOORS[name];
        if (!floor) continue;
        const vt = parseVersionTuple(m[3]);
        if (vt && cmpTuple(vt, floor) < 0) {
          errors.push(`[STALE_PYTHON_DEPENDENCY_FLOOR] requirements.txt: ${name}${m[2]}${m[3]}`);
        }
      }
    }
  }
  return errors;
}

function auditNpmLockfile(projDir, policy = 'fixable-high') {
  if (policy === 'off' || !fs.existsSync(path.join(projDir, 'package-lock.json'))) {
    return { ok: true, blocking: 0, critical: 0, high: 0, cveIds: [], needsMajor: false, hasAutofix: false, errors: [] };
  }
  let raw = '';
  try {
    raw = execFileSync('npm', ['audit', '--json', '--package-lock-only'], {
      cwd: projDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 45000,
    });
  } catch (err) {
    raw = err.stdout || '';
  }
  let data;
  try {
    data = JSON.parse(raw || '{}');
  } catch {
    return { ok: true, blocking: 0, critical: 0, high: 0, cveIds: [], needsMajor: false, hasAutofix: false, errors: [], warning: 'npm audit non-JSON (fail-open)' };
  }
  if (!data || data.error || typeof data.vulnerabilities !== 'object') {
    return { ok: true, blocking: 0, critical: 0, high: 0, cveIds: [], needsMajor: false, hasAutofix: false, errors: [], warning: 'npm audit registry error (fail-open)' };
  }

  let blocking = 0;
  let critical = 0;
  let high = 0;
  let needsMajor = false;
  let hasAutofix = false;
  const cveIds = new Set();
  const errors = [];

  for (const [pkg, entry] of Object.entries(data.vulnerabilities)) {
    const sev = String(entry?.severity || '').toLowerCase();
    if (sev === 'critical') critical += 1;
    if (sev === 'high') high += 1;
    if (sev !== 'critical' && sev !== 'high') continue;
    if (policy === 'prod-high' && entry?.dev) continue;

    const fix = entry?.fixAvailable;
    const ids = [];
    for (const v of entry?.via || []) {
      if (v && typeof v === 'object') {
        const m = String(v.url || '').match(/GHSA-[a-z0-9-]+/i);
        if (m) ids.push(m[0].toUpperCase());
      }
    }
    if (!fix) {
      if (policy === 'strict') {
        blocking += 1;
        for (const id of ids.length ? ids : [`NPM:${pkg.toUpperCase()}`]) cveIds.add(id);
        errors.push(`[UNFIXABLE_HIGH_CVE] ${pkg} (${sev})`);
      }
      continue;
    }
    const isMajor = typeof fix === 'object' && Boolean(fix.isSemVerMajor);
    if (isMajor) needsMajor = true;
    else hasAutofix = true;
    blocking += 1;
    for (const id of ids.length ? ids : [`NPM:${pkg.toUpperCase()}`]) cveIds.add(id);
    const target = typeof fix === 'object' && fix.name ? `${fix.name}@${fix.version}` : 'patched';
    errors.push(`[FIXABLE_HIGH_CVE] ${pkg} (${sev}, ${ids.join(',') || 'advisory'}) -> ${target}${isMajor ? ' (major upgrade)' : ''}`);
  }
  return { ok: blocking === 0, blocking, critical, high, cveIds: [...cveIds].sort(), needsMajor, hasAutofix, errors };
}

async function auditPythonOsv(projDir, policy = 'fixable-high') {
  if (policy === 'off') {
    return { ok: true, blocking: 0, critical: 0, high: 0, cveIds: [], needsMajor: false, hasAutofix: false, errors: [] };
  }
  const venvPy = path.join(projDir, '.venv', 'bin', 'python');
  let pkgs = [];
  if (fs.existsSync(venvPy)) {
    const res = runCommand(venvPy, ['-m', 'pip', 'list', '--format=json'], projDir, process.env, 30000);
    if (res.ok) {
      try {
        pkgs = JSON.parse(res.output || '[]').map((p) => ({ name: p.name, version: p.version }));
      } catch {
        pkgs = [];
      }
    }
  } else {
    // Lockless scan fallback: inspect exact == pins in requirements.txt
    const reqPath = path.join(projDir, 'requirements.txt');
    if (fs.existsSync(reqPath)) {
      for (const line of fs.readFileSync(reqPath, 'utf8').split(/\r?\n/)) {
        const m = line.split('#')[0].trim().match(/^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*==\s*(\d+(?:\.\d+)*)/);
        if (m) pkgs.push({ name: m[1], version: m[2] });
      }
    }
  }
  if (!pkgs.length) {
    return { ok: true, blocking: 0, critical: 0, high: 0, cveIds: [], needsMajor: false, hasAutofix: false, errors: [] };
  }
  try {
    const resp = await fetch('https://api.osv.dev/v1/querybatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queries: pkgs.map((p) => ({ version: p.version, package: { name: p.name, ecosystem: 'PyPI' } })) }),
      signal: AbortSignal.timeout(15000),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const body = await resp.json();
    const details = new Map();
    let blocking = 0;
    let critical = 0;
    let high = 0;
    const cveIds = new Set();
    const errors = [];
    const results = body?.results || [];
    for (let i = 0; i < pkgs.length; i += 1) {
      const pkg = pkgs[i];
      for (const v of results[i]?.vulns || []) {
        const vid = String(v.id || '');
        if (!vid) continue;
        if (!details.has(vid)) {
          const dr = await fetch(`https://api.osv.dev/v1/vulns/${encodeURIComponent(vid)}`, { signal: AbortSignal.timeout(10000) });
          details.set(vid, dr.ok ? await dr.json() : {});
        }
        const d = details.get(vid);
        const sev = String(d?.database_specific?.severity || '').toUpperCase();
        if (sev !== 'CRITICAL' && sev !== 'HIGH') continue;
        if (sev === 'CRITICAL') critical += 1;
        else high += 1;
        let fixed = null;
        for (const aff of d?.affected || []) {
          for (const rng of aff?.ranges || []) {
            for (const ev of rng?.events || []) {
              if (ev?.fixed) fixed = ev.fixed;
            }
          }
        }
        if (fixed || policy === 'strict') {
          blocking += 1;
          cveIds.add(vid.toUpperCase());
          errors.push(`[FIXABLE_HIGH_CVE] ${pkg.name}==${pkg.version} (${sev} ${vid})${fixed ? ` -> >=${fixed}` : ''}`);
        }
      }
    }
    return { ok: blocking === 0, blocking, critical, high, cveIds: [...cveIds].sort(), needsMajor: false, hasAutofix: blocking > 0, errors };
  } catch (err) {
    return { ok: true, blocking: 0, critical: 0, high: 0, cveIds: [], needsMajor: false, hasAutofix: false, errors: [], warning: `OSV unavailable (${err.message}); fail-open` };
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

async function waitForHttp(url, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const resp = await fetch(url, { signal: AbortSignal.timeout(3000) });
      await resp.body?.cancel().catch(() => {});
      if (resp.status < 500) return resp.status;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 750));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function stopServerProcess(proc) {
  if (!proc) return;
  const pid = proc.pid;
  const killGroup = (signal) => {
    if (!pid) return;
    try {
      if (process.platform !== 'win32') {
        process.kill(-pid, signal);
      } else {
        proc.kill(signal);
      }
    } catch {
      try {
        proc.kill(signal);
      } catch {
        // already exited
      }
    }
  };

  if (proc.exitCode === null && proc.signalCode === null) {
    killGroup('SIGTERM');
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 2000);
      timer.unref();
      proc.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
  // Ensure any detached grandchildren (e.g. vite/esbuild spawned by npx) are terminated too.
  killGroup('SIGKILL');
  proc.stdout?.destroy();
  proc.stderr?.destroy();
  proc.unref?.();
}

async function runPlaywrightCheck(projDir, sol, fwSlug, apiKey, screenshotsDir) {
  const spec = FRAMEWORKS[fwSlug];
  const port = await getFreePort();
  const envFilePath = path.join(projDir, spec.envFile);
  const hadEnvFile = fs.existsSync(envFilePath);
  const prevEnvContent = hadEnvFile ? fs.readFileSync(envFilePath, 'utf8') : null;
  let serverProc = null;

  try {
    // Write ephemeral 0600 env file with runtime Maps key
    const envLines = [
      `${spec.envVar}=${apiKey}`,
      spec.envVar !== 'GOOGLE_MAPS_API_KEY' ? `GOOGLE_MAPS_API_KEY=${apiKey}` : null,
    ].filter(Boolean).join('\n') + '\n';
    fs.writeFileSync(envFilePath, envLines, { mode: 0o600 });

    const runtimeEnv = {
      ...process.env,
      [spec.envVar]: apiKey,
      GOOGLE_MAPS_API_KEY: apiKey,
      HOST: '127.0.0.1',
      PORT: String(port),
    };

    // Client-bundled frameworks bake public env vars at build time; rebuild with runtime key then scrub in finally
    if (spec.clientBundled) {
      for (const [bBin, bArgs] of spec.build) {
        const bRes = runCommand(bBin, bArgs, projDir, runtimeEnv, 300000);
        if (!bRes.ok) {
          return { passed: false, skipped: false, consoleErrors: 1, bbox: '', errors: [`Runtime build failed: ${redact(bRes.output).slice(-600)}`] };
        }
      }
    }

    const [sBin, sArgs] = spec.serve(port);
    serverProc = spawn(sBin, sArgs, {
      cwd: projDir,
      env: runtimeEnv,
      stdio: 'ignore',
      detached: process.platform !== 'win32',
    });
    serverProc.on('error', () => {});
    const url = `http://127.0.0.1:${port}`;
    await waitForHttp(url, 45000);

    let playwrightMod;
    try {
      playwrightMod = await import('playwright');
    } catch {
      const localPw = path.resolve(projDir, '..', '..', 'node_modules', 'playwright', 'index.mjs');
      playwrightMod = await import(pathToFileURL(localPw).href);
    }
    const { chromium } = playwrightMod;
    const browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    });
    const consoleErrors = [];
    const pageErrors = [];
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text();
          if (!SWIFTSHADER_NOISE_RE.test(text)) consoleErrors.push(redact(text));
        }
      });
      page.on('pageerror', (err) => pageErrors.push(redact(err.message || String(err))));

      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForTimeout(7000);

      const errOverlayCount = await page.locator('.gm-err-container').count();
      const mapBox = await page.evaluate(() => {
        const selectors = ['gmp-map-3d', 'gmp-map', '.gm-style', '[data-testid="map-canvas"]', '#map-container', '#map', 'canvas'];
        let best = { width: 0, height: 0 };
        for (const sel of selectors) {
          for (const el of document.querySelectorAll(sel)) {
            const r = el.getBoundingClientRect();
            if (r.width * r.height > best.width * best.height) {
              best = { width: Math.round(r.width), height: Math.round(r.height) };
            }
          }
        }
        return best;
      });

      if (screenshotsDir) {
        fs.mkdirSync(screenshotsDir, { recursive: true });
        await page.screenshot({ path: path.join(screenshotsDir, `${sol}-${fwSlug}.png`), fullPage: true });
      }

      const errors = [];
      if (errOverlayCount > 0) errors.push(`Detected ${errOverlayCount} Google Maps error overlay(s) (.gm-err-container).`);
      if (mapBox.width < 300 || mapBox.height < 300) errors.push(`Map rendered too small (${mapBox.width}x${mapBox.height}px; need >= 300x300).`);
      for (const ce of consoleErrors.slice(0, 5)) errors.push(`[console.error] ${ce}`);
      for (const pe of pageErrors.slice(0, 5)) errors.push(`[pageerror] ${pe}`);

      return {
        passed: errors.length === 0,
        skipped: false,
        consoleErrors: consoleErrors.length + pageErrors.length,
        bbox: `${mapBox.width}x${mapBox.height}`,
        errors,
      };
    } finally {
      await browser.close();
    }
  } catch (err) {
    return { passed: false, skipped: false, consoleErrors: 1, bbox: '', errors: [`Playwright execution error: ${redact(err.message || String(err))}`] };
  } finally {
    await stopServerProcess(serverProc);
    if (hadEnvFile && prevEnvContent !== null) {
      fs.writeFileSync(envFilePath, prevEnvContent, { mode: 0o600 });
    } else if (fs.existsSync(envFilePath)) {
      fs.unlinkSync(envFilePath);
    }
    // Remove build output dirs that could retain the runtime key
    if (spec.clientBundled) {
      for (const bdir of ['.next', 'dist', '.svelte-kit', 'build']) {
        const bp = path.join(projDir, bdir);
        if (fs.existsSync(bp)) fs.rmSync(bp, { recursive: true, force: true });
      }
    }
  }
}

async function verifySingleApp(rootDir, sol, fwSlug, { tier1Fix, skipBrowser, policy, screenshotsDir }) {
  const projDir = path.join(rootDir, sol, fwSlug);
  const spec = FRAMEWORKS[fwSlug];
  if (!spec || !fs.existsSync(projDir)) {
    return {
      solution_id: sol,
      framework: fwSlug,
      phase4_passed: false,
      phase5_passed: false,
      phase5_skipped: true,
      phase6_passed: false,
      overall_passed: false,
      blocking_cves: 0,
      console_error_count: 0,
      map_bbox: '',
      cve_ids: [],
      cve_fingerprint: computeFingerprint(sol, fwSlug, []),
      tier: tier1Fix ? 'tier1' : 'audit',
      failure_reasons: [`Unknown framework or missing directory: ${sol}/${fwSlug}`],
    };
  }

  const buildEnv = {
    ...process.env,
    [spec.envVar]: BUILD_PLACEHOLDER_KEY,
    GOOGLE_MAPS_API_KEY: BUILD_PLACEHOLDER_KEY,
  };
  const failures = [...runStaticChecks(projDir, fwSlug)];

  for (const [bin, args] of spec.install) {
    const res = runCommand(bin, args, projDir, buildEnv, 360000);
    if (!res.ok) {
      failures.push(`[INSTALL_FAILED] ${bin} ${args.join(' ')}: ${redact(res.output).slice(-500)}`);
      break;
    }
  }

  if (tier1Fix && failures.length === 0) {
    if (fwSlug === 'python-fastapi') {
      runCommand('.venv/bin/pip', ['install', '-q', '--upgrade', '-r', 'requirements.txt'], projDir, buildEnv, 240000);
    } else {
      runCommand('npm', ['audit', 'fix', '--no-audit', '--no-fund'], projDir, buildEnv, 240000);
    }
  }

  if (failures.length === 0) {
    for (const [bin, args] of [...spec.typecheck, ...spec.build]) {
      const res = runCommand(bin, args, projDir, buildEnv, 300000);
      if (!res.ok) {
        failures.push(`[BUILD_OR_TYPECHECK_FAILED] ${bin} ${args.join(' ')}: ${redact(res.output).slice(-600)}`);
        break;
      }
    }
  }

  const cveRes = fwSlug === 'python-fastapi'
    ? await auditPythonOsv(projDir, policy)
    : auditNpmLockfile(projDir, policy);
  if (!cveRes.ok) failures.push(...cveRes.errors);

  const phase4Passed = failures.length === 0;
  let phase5 = { passed: false, skipped: true, consoleErrors: 0, bbox: '', errors: [] };
  const apiKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  if (!skipBrowser && phase4Passed && apiKey && apiKey !== BUILD_PLACEHOLDER_KEY) {
    phase5 = await runPlaywrightCheck(projDir, sol, fwSlug, apiKey, screenshotsDir);
    if (!phase5.passed) failures.push(...phase5.errors);
  }

  const phase6Passed = !failures.some((f) => f.includes('HARDCODED_SECRET') || f.includes('LOCAL_PATH_LEAK'));
  const overallPassed = phase4Passed && (phase5.skipped || phase5.passed) && phase6Passed;
  return {
    solution_id: sol,
    framework: fwSlug,
    phase4_passed: phase4Passed,
    phase5_passed: phase5.passed,
    phase5_skipped: phase5.skipped,
    phase6_passed: phase6Passed,
    overall_passed: overallPassed,
    blocking_cves: cveRes.blocking,
    console_error_count: phase5.consoleErrors,
    map_bbox: phase5.bbox,
    cve_ids: cveRes.cveIds,
    cve_fingerprint: computeFingerprint(sol, fwSlug, cveRes.cveIds),
    tier: tier1Fix ? 'tier1' : 'audit',
    failure_reasons: failures,
  };
}

function evaluateTier1AutoMerge(outcomes, changedFiles) {
  const reasons = [];
  if (!outcomes.length) return { eligible: false, reasons: ['No apps were verified.'] };
  if (outcomes.some((o) => o.tier === 'tier2')) {
    reasons.push('Tier-2 agentic repair ran; human review is mandatory.');
  }
  if (Array.isArray(changedFiles)) {
    const cleaned = changedFiles.map((f) => f.trim()).filter(Boolean);
    if (!cleaned.length) {
      reasons.push('Changed file list is empty.');
    } else {
      const disallowed = cleaned.filter((f) => !isTier1AllowedFile(f));
      if (disallowed.length) {
        reasons.push(`Source/config files modified (${disallowed.slice(0, 5).join(', ')}); Tier-1 auto-merge forbids source edits.`);
      }
    }
  }
  for (const o of outcomes) {
    const id = `${o.solution_id}/${o.framework}`;
    if (!o.phase4_passed) reasons.push(`\`${id}\` failed Phase 4.`);
    if (o.phase5_skipped) reasons.push(`\`${id}\` skipped Phase 5 Playwright verification (live map render required for auto-merge).`);
    else if (!o.phase5_passed) reasons.push(`\`${id}\` failed Phase 5 Playwright verification.`);
    if (!o.phase6_passed) reasons.push(`\`${id}\` failed Phase 6 hygiene check.`);
    if (o.blocking_cves > 0) reasons.push(`\`${id}\` still has ${o.blocking_cves} blocking high/critical CVE(s).`);
  }
  return { eligible: reasons.length === 0, reasons };
}

function renderSummaryMarkdown(outcomes, tier1, mode = 'verify') {
  const allPassed = outcomes.length > 0 && outcomes.every((o) => o.overall_passed);
  const lines = [
    '<!-- gmp-sample-verify-summary -->',
    `## Sample Verification Summary (${mode}: ${allPassed ? 'PASS' : 'FAIL'})`,
    '',
    '| Solution | Framework | Tier | Phase 4 (Build/CVE) | Phase 5 (Playwright) | Phase 6 | Blocking CVEs |',
    '| :--- | :--- | :---: | :---: | :---: | :---: | :---: |',
  ];
  const markers = [];
  for (const o of outcomes) {
    const p5 = o.phase5_skipped ? 'SKIP' : (o.phase5_passed ? `PASS (${o.map_bbox})` : `FAIL (${o.console_error_count} err)`);
    lines.push(
      `| \`${o.solution_id}\` | \`${o.framework}\` | \`${o.tier}\` | ${o.phase4_passed ? 'PASS' : 'FAIL'} | ${p5} | ${o.phase6_passed ? 'PASS' : 'FAIL'} | ${o.blocking_cves} |`
    );
    if (!o.overall_passed && o.cve_fingerprint) {
      markers.push(`<!-- cve-fingerprint: ${o.cve_fingerprint} -->`);
    }
  }
  lines.push('');
  if (tier1.eligible) {
    lines.push('- **Tier-1 Auto-Merge:** Eligible (manifest/lockfile-only changes, 0 source edits, Phase 4/5/6 PASS, 0 blocking CVEs).');
  } else {
    lines.push('- **Tier-1 Auto-Merge:** Disabled (human review required):');
    for (const r of tier1.reasons) lines.push(`  - ${r}`);
  }
  const failing = outcomes.filter((o) => o.failure_reasons?.length);
  if (failing.length) {
    lines.push('', '### Failure Details', '');
    for (const o of failing) {
      lines.push(`- **\`${o.solution_id}/${o.framework}\`**:`);
      for (const r of o.failure_reasons.slice(0, 6)) lines.push(`  - ${r}`);
    }
  }
  if (markers.length) lines.push('', ...markers);
  return `${lines.join('\n')}\n`;
}

async function runScan(opts) {
  const rootDir = path.resolve(opts.root || '.');
  const policy = String(opts.policy || process.env.GMP_CVE_POLICY || 'fixable-high');
  const maxApps = opts['max-apps'] ? Number.parseInt(opts['max-apps'], 10) : 0;
  const scanned = [];
  const solDirs = fs.readdirSync(rootDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();

  for (const sol of solDirs) {
    for (const fw of Object.keys(FRAMEWORKS)) {
      const projDir = path.join(rootDir, sol, fw);
      if (!fs.existsSync(projDir)) continue;
      const staticErrors = runStaticChecks(projDir, fw);
      const cveRes = fw === 'python-fastapi'
        ? await auditPythonOsv(projDir, policy)
        : auditNpmLockfile(projDir, policy);
      const pyFloorErrors = staticErrors.filter((e) => e.includes('STALE_PYTHON_DEPENDENCY_FLOOR'));
      const blocking = Math.max(cveRes.blocking, pyFloorErrors.length);
      const cveIds = [...cveRes.cveIds];
      if (!cveIds.length && pyFloorErrors.length) cveIds.push('STALE_PYTHON_DEPENDENCY_FLOOR');
      const fp = computeFingerprint(sol, fw, cveIds);
      scanned.push({
        solution_id: sol,
        framework: fw,
        blocking_count: blocking,
        critical: cveRes.critical,
        high: cveRes.high,
        cve_ids: cveIds,
        cve_fingerprint: fp,
        summary_comment_marker: `<!-- cve-fingerprint: ${fp} -->`,
        needs_major_upgrade: cveRes.needsMajor,
        has_nonbreaking_autofix: cveRes.hasAutofix,
        errors: [...cveRes.errors, ...pyFloorErrors],
      });
      if (maxApps > 0 && scanned.filter((r) => r.blocking_count > 0).length >= maxApps) break;
    }
    if (maxApps > 0 && scanned.filter((r) => r.blocking_count > 0).length >= maxApps) break;
  }

  const vulnerable = scanned.filter((r) => r.blocking_count > 0);
  const payload = {
    policy,
    scanned_apps: scanned.length,
    vulnerable_apps: vulnerable.length,
    apps: vulnerable,
  };
  if (opts['json-out']) {
    fs.mkdirSync(path.dirname(path.resolve(opts['json-out'])), { recursive: true });
    fs.writeFileSync(opts['json-out'], `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  }
  console.log(JSON.stringify(payload, null, 2));
}

async function callGeminiTier2(promptText) {
  const model = (process.env.GMP_MODEL || 'gemini-flash-latest').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const accessToken = (process.env.GOOGLE_ACCESS_TOKEN || '').trim();
  const project = (process.env.GOOGLE_CLOUD_PROJECT || '').trim();
  const location = (process.env.GOOGLE_CLOUD_LOCATION || 'global').trim();

  let url;
  const headers = { 'Content-Type': 'application/json' };
  if (accessToken && project) {
    const host = location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
    url = `https://${host}/v1beta1/projects/${encodeURIComponent(project)}/locations/${encodeURIComponent(location)}/publishers/google/models/${encodeURIComponent(model)}:generateContent`;
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (geminiKey) {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
  } else {
    throw new Error('Tier-2 repair requires either GEMINI_API_KEY or GCP WIF (GOOGLE_ACCESS_TOKEN + GOOGLE_CLOUD_PROJECT).');
  }

  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: promptText }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    }),
    signal: AbortSignal.timeout(120000),
  });
  if (!resp.ok) {
    throw new Error(`Model API returned HTTP ${resp.status}: ${redact(await resp.text()).slice(0, 400)}`);
  }
  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return JSON.parse(text);
}

async function runTier2Repair(opts) {
  const rootDir = path.resolve(opts.root || '.');
  const appId = String(opts.app || '').trim();
  const [sol, fwSlug] = appId.split('/');
  if (!sol || !fwSlug || !FRAMEWORKS[fwSlug]) {
    throw new Error(`Invalid --app value: ${appId}`);
  }
  const projDir = path.join(rootDir, sol, fwSlug);
  const maxRetries = Math.max(1, Math.min(3, Number.parseInt(opts['max-retries'] || '3', 10)));
  const templatePath = path.resolve(opts['prompt-template'] || path.join(rootDir, '.github', 'scripts', 'tier2_repair_prompt.txt'));
  const promptTemplate = fs.readFileSync(templatePath, 'utf8');
  const policy = String(opts.policy || process.env.GMP_CVE_POLICY || 'fixable-high');

  let lastOutcome = await verifySingleApp(rootDir, sol, fwSlug, {
    tier1Fix: false,
    skipBrowser: Boolean(opts['skip-browser']),
    policy,
    screenshotsDir: opts['screenshots-dir'],
  });
  lastOutcome.tier = 'tier2';

  for (let attempt = 1; attempt <= maxRetries && !lastOutcome.overall_passed; attempt += 1) {
    const contextFiles = {};
    for (const fp of walkSourceFiles(projDir)) {
      const rel = path.relative(projDir, fp).replaceAll('\\', '/');
      const stat = fs.statSync(fp);
      if (stat.size <= 35000 && Object.keys(contextFiles).length < 20) {
        contextFiles[rel] = fs.readFileSync(fp, 'utf8');
      }
    }
    const prompt = promptTemplate
      .replace('{{APP_ID}}', appId)
      .replace('{{FRAMEWORK}}', fwSlug)
      .replace('{{FAILURE_REPORT}}', lastOutcome.failure_reasons.join('\n'))
      .replace('{{FILES_JSON}}', JSON.stringify(contextFiles));

    const response = await callGeminiTier2(prompt);
    for (const edit of response?.edits || []) {
      const rel = String(edit?.path || '').trim().replaceAll('\\', '/');
      if (!rel || rel.startsWith('/') || rel.includes('..') || rel.startsWith('.github/') || rel === '.env' || rel === '.env.local') {
        continue;
      }
      const target = path.resolve(projDir, rel);
      if (!target.startsWith(`${path.resolve(projDir)}${path.sep}`)) continue;
      const content = String(edit?.content ?? '');
      if (SECRET_RE.test(content)) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content, 'utf8');
    }

    lastOutcome = await verifySingleApp(rootDir, sol, fwSlug, {
      tier1Fix: false,
      skipBrowser: Boolean(opts['skip-browser']),
      policy,
      screenshotsDir: opts['screenshots-dir'],
    });
    lastOutcome.tier = 'tier2';
    lastOutcome.attempts = attempt;
  }

  const tier1 = evaluateTier1AutoMerge([lastOutcome], null); // always false for tier2
  const payload = {
    mode: 'tier2-repair',
    total_apps: 1,
    passed_apps: lastOutcome.overall_passed ? 1 : 0,
    failed_apps: lastOutcome.overall_passed ? 0 : 1,
    all_passed: lastOutcome.overall_passed,
    tier1_automerge_eligible: false,
    tier1_automerge_reasons: tier1.reasons,
    failing_fingerprints: lastOutcome.overall_passed ? [] : [lastOutcome.cve_fingerprint],
    apps: [lastOutcome],
  };
  if (opts['summary-md']) {
    fs.writeFileSync(opts['summary-md'], renderSummaryMarkdown([lastOutcome], tier1, 'tier2-repair'), 'utf8');
  }
  if (opts['summary-json']) {
    fs.writeFileSync(opts['summary-json'], `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  }
  process.exitCode = lastOutcome.overall_passed ? 0 : 1;
}

async function runVerify(opts) {
  const rootDir = path.resolve(opts.root || '.');
  const apps = String(opts.apps || '').split(',').map((s) => s.trim()).filter(Boolean);
  const policy = String(opts.policy || process.env.GMP_CVE_POLICY || 'fixable-high');
  const outcomes = [];
  for (const app of apps) {
    const [sol, fw] = app.split('/');
    if (!sol || !fw) continue;
    outcomes.push(
      await verifySingleApp(rootDir, sol, fw, {
        tier1Fix: Boolean(opts['tier1-fix']),
        skipBrowser: Boolean(opts['skip-browser']),
        policy,
        screenshotsDir: opts['screenshots-dir'],
      })
    );
  }
  let changedFiles = null;
  if (opts['changed-files-file'] && fs.existsSync(opts['changed-files-file'])) {
    changedFiles = fs.readFileSync(opts['changed-files-file'], 'utf8').split(/\r?\n/).filter(Boolean);
  }
  const tier1 = evaluateTier1AutoMerge(outcomes, changedFiles);
  const allPassed = outcomes.length > 0 && outcomes.every((o) => o.overall_passed);
  const payload = {
    mode: opts['tier1-fix'] ? 'tier1-fix' : 'verify',
    total_apps: outcomes.length,
    passed_apps: outcomes.filter((o) => o.overall_passed).length,
    failed_apps: outcomes.filter((o) => !o.overall_passed).length,
    all_passed: allPassed,
    tier1_automerge_eligible: tier1.eligible,
    tier1_automerge_reasons: tier1.reasons,
    failing_fingerprints: outcomes.filter((o) => !o.overall_passed).map((o) => o.cve_fingerprint),
    apps: outcomes,
  };
  if (opts['summary-md']) {
    fs.mkdirSync(path.dirname(path.resolve(opts['summary-md'])), { recursive: true });
    fs.writeFileSync(opts['summary-md'], renderSummaryMarkdown(outcomes, tier1, payload.mode), 'utf8');
  }
  if (opts['summary-json']) {
    fs.mkdirSync(path.dirname(path.resolve(opts['summary-json'])), { recursive: true });
    fs.writeFileSync(opts['summary-json'], `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  }
  console.log(JSON.stringify(payload, null, 2));
  process.exitCode = allPassed ? 0 : 1;
}

const { cmd, opts } = parseArgs(process.argv.slice(2));
if (cmd === 'scan') {
  await runScan(opts);
} else if (cmd === 'verify') {
  await runVerify(opts);
} else if (cmd === 'tier2-repair') {
  await runTier2Repair(opts);
} else {
  console.error('Usage: verify_sample.mjs <scan|verify|tier2-repair> [options]');
  process.exitCode = 2;
}
