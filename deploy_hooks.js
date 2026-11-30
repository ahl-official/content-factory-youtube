#!/usr/bin/env node
/**
 * deploy_hooks.js
 * 
 * One-click deploy script to sync your hook library (and other seed data)
 * to production (Vercel → Google Sheets) WITHOUT needing to run the server locally.
 * 
 * Usage:
 *   node deploy_hooks.js                     → pushes to PRODUCTION (Vercel)
 *   node deploy_hooks.js --local             → pushes to localhost:3000
 *   node deploy_hooks.js --hooks-only        → pushes ONLY the hookLibrary
 *   node deploy_hooks.js --dry-run           → shows what would be sent without sending
 *   node deploy_hooks.js --url https://...   → pushes to a custom URL
 * 
 * How it works:
 *   1. Reads the payload from seed_db.js (hookLibrary, thumbnailStyles, etc.)
 *   2. POSTs it to your Vercel app's /api/db/save endpoint
 *   3. That endpoint writes it to Google Sheets (your production database)
 *   4. The frontend reads from Google Sheets → changes are live immediately
 */

'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

// ─── Parse CLI Args ──────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const isLocal = args.includes('--local');
const hooksOnly = args.includes('--hooks-only');
const dryRun = args.includes('--dry-run');
const urlIdx = args.indexOf('--url');
const customUrl = urlIdx !== -1 ? args[urlIdx + 1] : null;

// ─── Load .env for VERCEL_PROD_URL if present ────────────────────────────────
try { require('dotenv').config(); } catch (e) { /* dotenv is optional */ }

// ─── Determine target URL ───────────────────────────────────────────────────
function getTargetUrl() {
  if (customUrl) return customUrl;
  if (isLocal) return 'http://localhost:3000/api/db/save';
  
  // Try environment variable first
  const prodUrl = process.env.VERCEL_PROD_URL || process.env.PROD_URL;
  if (prodUrl) {
    const base = prodUrl.replace(/\/$/, '');
    return `${base}/api/db/save`;
  }

  // Fallback: prompt user
  console.error('');
  console.error('╔═══════════════════════════════════════════════════════════════╗');
  console.error('║  ERROR: No production URL configured!                        ║');
  console.error('║                                                              ║');
  console.error('║  Set VERCEL_PROD_URL in your .env file:                      ║');
  console.error('║  VERCEL_PROD_URL=https://your-app.vercel.app                 ║');
  console.error('║                                                              ║');
  console.error('║  Or pass it directly:                                        ║');
  console.error('║  node deploy_hooks.js --url https://your-app.vercel.app      ║');
  console.error('╚═══════════════════════════════════════════════════════════════╝');
  console.error('');
  process.exit(1);
}

// ─── Extract payload from seed_db.js ─────────────────────────────────────────
function loadSeedPayload() {
  const seedPath = path.join(__dirname, 'seed_db.js');
  if (!fs.existsSync(seedPath)) {
    console.error('❌ seed_db.js not found! Make sure it exists in the project root.');
    process.exit(1);
  }

  const seedContent = fs.readFileSync(seedPath, 'utf8');

  // The seed_db.js file defines a `payload` object then calls fetch.
  // We extract the payload by evaluating only the object definition.
  // We strip the fetch() call at the bottom to avoid executing it.
  const cleanedContent = seedContent
    .replace(/fetch\s*\([\s\S]*$/, '')  // remove the fetch() call and everything after
    .trim();

  // Use a sandboxed Function to evaluate the payload safely
  try {
    const extractFn = new Function(`
      ${cleanedContent}
      return payload;
    `);
    return extractFn();
  } catch (e) {
    console.error('❌ Failed to parse seed_db.js payload:', e.message);
    process.exit(1);
  }
}

// ─── HTTP POST helper ───────────────────────────────────────────────────────
function post(url, data) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;
    const postData = JSON.stringify(data);

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
    };

    const req = transport.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(body)); }
          catch (e) { resolve(body); }
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${body}`));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// ─── Main ───────────────────────────────────────────────────────────────────
async function main() {
  console.log('');
  console.log('🚀 Content Factory — Hook Library Deploy Script');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // 1. Load seed data
  const payload = loadSeedPayload();
  
  // 2. Filter if hooks-only mode
  let deployPayload;
  if (hooksOnly) {
    if (!payload.hookLibrary) {
      console.error('❌ No hookLibrary found in seed_db.js payload!');
      process.exit(1);
    }
    deployPayload = { hookLibrary: payload.hookLibrary };
    console.log(`📦 Mode: hooks-only (${payload.hookLibrary.length} hook templates)`);
  } else {
    deployPayload = payload;
    const keys = Object.keys(payload);
    console.log(`📦 Mode: full payload (${keys.length} keys: ${keys.join(', ')})`);
  }

  // 3. Get target URL
  const targetUrl = getTargetUrl();
  console.log(`🎯 Target: ${targetUrl}`);
  console.log(`📊 Payload size: ${(JSON.stringify(deployPayload).length / 1024).toFixed(1)} KB`);

  // 4. Dry run check
  if (dryRun) {
    console.log('');
    console.log('🔍 DRY RUN — Would send this payload:');
    console.log(JSON.stringify(deployPayload, null, 2).substring(0, 2000));
    if (JSON.stringify(deployPayload).length > 2000) {
      console.log('  ... (truncated)');
    }
    console.log('');
    console.log('✅ Dry run complete. No data was sent.');
    return;
  }

  // 5. Deploy!
  console.log('');
  console.log('⏳ Deploying to production...');
  
  try {
    const result = await post(targetUrl, deployPayload);
    console.log('');
    console.log('✅ SUCCESS! Hook library deployed to production.');
    console.log('📋 Server response:', JSON.stringify(result));
    console.log('');
    console.log('🌐 Changes are now LIVE. Refresh your Vercel app to see them.');
    console.log('');
  } catch (e) {
    console.error('');
    console.error('❌ DEPLOYMENT FAILED:', e.message);
    console.error('');
    if (e.message.includes('ECONNREFUSED')) {
      console.error('💡 The server is not reachable. If deploying to production,');
      console.error('   make sure VERCEL_PROD_URL is set correctly in .env');
      console.error('   If deploying locally, make sure the server is running (npm start)');
    }
    process.exit(1);
  }
}

main();
