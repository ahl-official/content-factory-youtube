'use strict';

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { transcribe } = require('./transcription');
const { writeNewScript, editScript } = require('./writer');
const { pickStyleScripts, formatStyleReferences } = require('./viralScriptBank');
const { SYSTEM_PROMPT } = require('./scriptDna');
const { CONSULTATION_HOOK_PROMPT } = require('./consultationHookDna');
const { AGENTS_CONFIG, runAgent, runPipeline, generateVideoDossier } = require('./agentsSystem');
const {
  getKnowledgeContext,
  getCustomStepKnowledge,
  upsertCustomStepKnowledge,
  deleteCustomStepKnowledge,
  refreshStepKnowledge,
  setStepKnowledgeSheet
} = require('./knowledgeService');
const shareability = require('./shareability');
const config = require('./config');
const logger = require('./logger');
const { OpenAI } = require('openai');
const { GoogleSpreadsheet } = require('google-spreadsheet');
const fs = require('fs');
const path = require('path');
const { JWT } = require('google-auth-library');

const app = express();
const upload = multer({ limits: { fileSize: 50 * 1024 * 1024 } }); // 50MB limit

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const ytRouter = require('./routes/youtubeData');
const ytAiRouter = require('./routes/youtubeAi');
app.use('/api/yt', ytRouter);
app.use('/api/yt', ytAiRouter);

const adsScriptDataRouter = require('./routes/adsScriptData');
const adsScriptAiRouter = require('./routes/adsScriptAi');
app.use('/api/ads', adsScriptDataRouter);
app.use('/api/ads', adsScriptAiRouter);

// Local support for Vercel Serverless endpoints
app.post('/api/youtube/generate', require('./api/youtube/generate'));
app.post('/api/youtube/status', require('./api/youtube/status'));
app.post('/api/youtube/continue', require('./api/youtube/continue'));
app.post('/api/youtube/approve', require('./api/youtube/approve'));


const openai = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: config.OPENROUTER_API_KEY,
});

// ─── Environment Validation ───────────────────────────────────────────────────
if (!config.OPENROUTER_API_KEY && !process.env.OPENROUTER_API_KEY) {
  logger.warn('OpenRouter key missing. OpenRouter provider disabled. Using Gemini fallback if available.');
  console.warn('OpenRouter key missing. OpenRouter provider disabled. Using Gemini fallback if available.');
}
if (!process.env.GEMINI_API_KEY) {
  logger.warn('Gemini key missing. Gemini provider disabled. Using OpenRouter fallback if available.');
  console.warn('Gemini key missing. Gemini provider disabled. Using OpenRouter fallback if available.');
}

// ─── AI Model Validation ───────────────────────────────────────────────────
(async function validateGeminiModel() {
  const aiModels = require('./config/aiModels');
  if (!process.env.GEMINI_API_KEY) return;
  const configuredModels = Object.values(aiModels.gemini);

  logger.info(`Starting Gemini verification for active models: ${configuredModels.join(', ')}`);

  try {
    const fetch = (await import('node-fetch')).default;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`);
    if (res.ok) {
      const body = await res.json();
      const availableGoogleModels = body.models || [];

      configuredModels.forEach(modelTarget => {
        const exists = availableGoogleModels.some(m => m.name === `models/${modelTarget}` || m.name === modelTarget);
        if (!exists) {
          logger.warn(`Gemini model unavailable: ${modelTarget}. Please update configuration.`);
          console.warn(`Gemini model unavailable: ${modelTarget}. Please update configuration.`);
        }
      });
    }
  } catch (e) {
    // Graceful fail on network config errors
  }
})();

// ─── Google Sheets DB Init ───────────────────────────────────────────────────
let doc = null;
// Content Strategist notes live in this sheet too (tab `stepKnowledge`).
setStepKnowledgeSheet(() => doc);

async function initSheet() {
  doc = null;
  const targetSheetId = process.env.REEL_SHEET_ID || process.env.GOOGLE_SHEET_ID;
  if (!targetSheetId || !process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !process.env.GOOGLE_PRIVATE_KEY) {
    logger.warn("Reel Engine Sheet credentials missing (REEL_SHEET_ID). Skipping DB sync.");
    return;
  }
  try {
    const serviceAccountAuth = new JWT({
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    doc = new GoogleSpreadsheet(targetSheetId, serviceAccountAuth);
    await doc.loadInfo();
    // We will dynamically manage sheets in load/save
    logger.info("Connected to Google Sheets Database");
  } catch (e) {
    logger.error({ err: e }, "Failed to init Google Sheets Database");
  }
}
initSheet();

// ─── DB Endpoints ────────────────────────────────────────────────────────────
let reelDbCache = null;
let reelDbCacheTime = 0;
const REEL_CACHE_TTL = 30000; // 30 seconds

app.get('/api/db/load', async (req, res) => {
  if (!doc) {
    const localDbPath = path.join(__dirname, 'local_reel_db.json');
    if (fs.existsSync(localDbPath)) {
      try {
        const localData = JSON.parse(fs.readFileSync(localDbPath, 'utf8'));
        return res.json(localData);
      } catch (e) {
        logger.error({ err: e }, "Local DB load error");
      }
    }
    return res.json({ topics: [], targetAudiences: [], creatorReferences: [], sirStyleGuide: '', activeCreatorId: null, activeAudienceId: null, hookLibrary: [], videoFormats: [] });
  }
  if (reelDbCache && (Date.now() - reelDbCacheTime < REEL_CACHE_TTL)) {
    return res.json(reelDbCache);
  }
  try {
    await doc.loadInfo();
    const data = {};
    for (const sheet of doc.sheetsByIndex) {
      if (sheet.title.startsWith('YT_')) continue;
      const rows = await sheet.getRows();
      if (sheet.title === 'Settings') {
        rows.forEach(r => {
          try { data[r.get('Key')] = JSON.parse(r.get('Value')); }
          catch (e) { data[r.get('Key')] = r.get('Value'); }
        });
      } else {
        const arrayData = [];
        rows.forEach(r => {
          const item = {};
          sheet.headerValues.forEach(h => {
            const val = r.get(h);
            if (val !== undefined && val !== null && val !== '') {
              try { item[h] = JSON.parse(val); } catch (e) { item[h] = val; }
            }
          });
          arrayData.push(item);
        });
        data[sheet.title] = arrayData;
      }
    }
    reelDbCache = data;
    reelDbCacheTime = Date.now();
    res.json(data);
  } catch (e) {
    logger.error({ err: e }, "DB load error");
    res.status(500).json({ error: e.message });
  }
});

// Viral Script Bank (sheet tab `viralScripts`), read for the Reel writer.
// Uses the /api/db/load cache when fresh; otherwise reads just that one tab.
async function loadViralScripts() {
  try {
    if (reelDbCache && (Date.now() - reelDbCacheTime < REEL_CACHE_TTL)) return reelDbCache.viralScripts || [];
    if (!doc) {
      const localDbPath = path.join(__dirname, 'local_reel_db.json');
      if (!fs.existsSync(localDbPath)) return [];
      return JSON.parse(fs.readFileSync(localDbPath, 'utf8')).viralScripts || [];
    }
    await doc.loadInfo();
    const sheet = doc.sheetsByTitle['viralScripts'];
    if (!sheet) return [];
    const rows = await sheet.getRows();
    return rows.map(r => {
      const item = {};
      sheet.headerValues.forEach(h => {
        const val = r.get(h);
        if (val !== undefined && val !== null && val !== '') {
          try { item[h] = JSON.parse(val); } catch (e) { item[h] = val; }
        }
      });
      return item;
    });
  } catch (e) {
    // The bank is optional: never block script writing because it couldn't be read.
    logger.warn({ err: e.message }, 'Viral Script Bank load failed; writing without it');
    return [];
  }
}

async function styleReferencesFor(queryText) {
  const picked = pickStyleScripts(await loadViralScripts(), queryText);
  if (picked.length) logger.info({ picked: picked.map(s => s.title) }, 'Viral Script Bank references');
  return formatStyleReferences(picked);
}

let isSavingDb = false;

app.post('/api/db/save', async (req, res) => {
  if (!doc) {
    const localDbPath = path.join(__dirname, 'local_reel_db.json');
    try {
      let localData = {};
      if (fs.existsSync(localDbPath)) {
        localData = JSON.parse(fs.readFileSync(localDbPath, 'utf8'));
      }
      Object.assign(localData, req.body);
      fs.writeFileSync(localDbPath, JSON.stringify(localData, null, 2));
      return res.json({ success: true, local: true });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  }
  // Topics are saved through /api/db/patch now. A full topics list here comes
  // from a tab still running the old app; it would undo newer edits and
  // re-create the duplicate rows, so refuse it.
  if (Array.isArray(req.body?.topics)) {
    return res.status(409).json({ error: "This version of the app is out of date. Reload the page to keep saving." });
  }
  if (isSavingDb) return res.status(429).json({ error: "DB Save already in progress (Mutex locked)" });

  isSavingDb = true;
  try {
    await doc.loadInfo();
    const payload = req.body;

    // Separate arrays (tabs) and primitives (Settings)
    const settings = {};
    for (const [key, value] of Object.entries(payload)) {
      if (key.startsWith('YT_')) continue;
      if (Array.isArray(value)) {
        // Anti-Wipe Protection: If the frontend accidentally sends an empty array, do NOT clear the sheet and do NOT apply the 'ID' fallback. Ignore it completely.
        if (value.length === 0) continue;

        let sheet = doc.sheetsByTitle[key];
        // Collect all possible keys from all objects in the array to form headers
        const headersSet = new Set();
        value.forEach(item => Object.keys(item).forEach(k => headersSet.add(k)));
        const headers = Array.from(headersSet);

        if (!sheet) {
          try {
            sheet = await doc.addSheet({ title: key, headerValues: headers });
          } catch (e) {
            if (e.message && e.message.includes('already exists')) {
              await doc.loadInfo();
              sheet = doc.sheetsByTitle[key];
            } else throw e;
          }
        } else {
          // ensure headers are up to date
          await sheet.resize({ rowCount: sheet.rowCount || 1, columnCount: Math.max(headers.length, sheet.columnCount || 1) });
          await sheet.setHeaderRow(headers);
        }
        await sheet.loadHeaderRow();

        const existingRows = await sheet.getRows();
        const incomingIds = new Set(value.map(v => String(v.id)));

        // Delete removed items
        for (const row of existingRows) {
          const rowId = row.get('id');
          if (rowId && !incomingIds.has(String(rowId))) {
            await row.delete();
          }
        }

        const rowsToAdd = [];
        for (const item of value) {
          const existingRow = existingRows.find(r => String(r.get('id')) === String(item.id));
          if (existingRow) {
            let updated = false;
            headers.forEach(h => {
              const incomingRaw = item[h];
              const stringVal = typeof incomingRaw === 'object' ? JSON.stringify(incomingRaw) : String(incomingRaw !== undefined && incomingRaw !== null ? incomingRaw : '');

              let currentStr = existingRow.get(h);
              if (currentStr === undefined || currentStr === null) currentStr = '';
              else currentStr = String(currentStr);

              let normalizedCurrentStr = currentStr;
              if (typeof incomingRaw === 'object' && incomingRaw !== null) {
                try {
                  // Normalize the spacing and key ordering of the existing string
                  normalizedCurrentStr = JSON.stringify(JSON.parse(currentStr));
                } catch (e) {
                  normalizedCurrentStr = currentStr;
                }
              }

              if (normalizedCurrentStr !== stringVal) {
                existingRow.set(h, stringVal);
                updated = true;
              }
            });
            if (updated) {
              await existingRow.save();
              await new Promise(r => setTimeout(r, 400)); // Sleep 400ms to avoid bursting rate limits
            }
          } else {
            const rowObj = {};
            headers.forEach(h => {
              rowObj[h] = typeof item[h] === 'object' ? JSON.stringify(item[h]) : String(item[h] !== undefined && item[h] !== null ? item[h] : '');
            });
            rowsToAdd.push(rowObj);
          }
        }
        if (rowsToAdd.length > 0) await sheet.addRows(rowsToAdd);
      } else {
        settings[key] = value;
      }
    }

    // Save Settings Granularly
    if (Object.keys(settings).length > 0) {
      let sheet = doc.sheetsByTitle['Settings'];
      if (!sheet) {
        try {
          sheet = await doc.addSheet({ title: 'Settings', headerValues: ['Key', 'Value'] });
        } catch (e) {
          if (e.message && e.message.includes('already exists')) {
            await doc.loadInfo();
            sheet = doc.sheetsByTitle['Settings'];
          } else throw e;
        }
      } else {
        await sheet.setHeaderRow(['Key', 'Value']);
      }
      await sheet.loadHeaderRow();

      const existingRows = await sheet.getRows();
      const incomingKeys = new Set(Object.keys(settings));

      for (const row of existingRows) {
        const rowKey = row.get('Key');
        if (rowKey && !incomingKeys.has(rowKey)) {
          await row.delete();
        }
      }

      const rowsToAdd = [];
      for (const [k, v] of Object.entries(settings)) {
        const stringVal = typeof v === 'object' ? JSON.stringify(v) : String(v);
        const existingRow = existingRows.find(r => r.get('Key') === k);
        if (existingRow) {
          let currentStr = existingRow.get('Value');
          if (currentStr === undefined || currentStr === null) currentStr = '';
          else currentStr = String(currentStr);

          let normalizedCurrentStr = currentStr;
          if (typeof v === 'object' && v !== null) {
            try {
              normalizedCurrentStr = JSON.stringify(JSON.parse(currentStr));
            } catch (e) {
              normalizedCurrentStr = currentStr;
            }
          }

          if (normalizedCurrentStr !== stringVal) {
            existingRow.set('Value', stringVal);
            await existingRow.save();
            await new Promise(r => setTimeout(r, 400)); // Rate limit buffer
          }
        } else {
          rowsToAdd.push({ Key: k, Value: stringVal });
        }
      }
      if (rowsToAdd.length > 0) await sheet.addRows(rowsToAdd);
    }

    reelDbCache = null;
    res.json({ success: true });
  } catch (e) {
    logger.error({ err: e }, "DB save error");
    res.status(500).json({ error: e.message });
  } finally {
    isSavingDb = false;
  }
});

// ─── Incremental save ───────────────────────────────────────────────────────
// The full /api/db/save payload (every topic with all its scripts) grew past
// Vercel's 4.5 MB request limit, so every save was rejected. The frontend now
// sends only what changed since the last successful save:
//   { upserts: { topics: [item, ...] }, deletes: { topics: [id, ...] }, settings: { key: value } }
// Rows are matched by `id`. Rows and settings keys not mentioned are left untouched.
const toCell = v => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v !== undefined && v !== null ? v : ''));

function applyPatchLocally(data, { upserts = {}, deletes = {}, settings = {} }) {
  for (const key of new Set([...Object.keys(upserts), ...Object.keys(deletes)])) {
    const removeIds = new Set((deletes[key] || []).map(String));
    const list = (Array.isArray(data[key]) ? data[key] : []).filter(item => !removeIds.has(String(item.id)));
    for (const item of upserts[key] || []) {
      const i = list.findIndex(existing => String(existing.id) === String(item.id));
      if (i >= 0) list[i] = item; else list.push(item);
    }
    data[key] = list;
  }
  Object.assign(data, settings);
  return data;
}

app.post('/api/db/patch', async (req, res) => {
  const { upserts = {}, deletes = {}, settings = {} } = req.body || {};
  if (!doc) {
    const localDbPath = path.join(__dirname, 'local_reel_db.json');
    try {
      const localData = fs.existsSync(localDbPath) ? JSON.parse(fs.readFileSync(localDbPath, 'utf8')) : {};
      fs.writeFileSync(localDbPath, JSON.stringify(applyPatchLocally(localData, { upserts, deletes, settings }), null, 2));
      return res.json({ success: true, local: true });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  }
  if (isSavingDb) return res.status(429).json({ error: "DB Save already in progress (Mutex locked)" });

  isSavingDb = true;
  try {
    await doc.loadInfo();

    for (const key of new Set([...Object.keys(upserts), ...Object.keys(deletes)])) {
      if (key.startsWith('YT_') || key === 'Settings') continue;
      const items = Array.isArray(upserts[key]) ? upserts[key] : [];
      const removeIds = new Set((Array.isArray(deletes[key]) ? deletes[key] : []).map(String));
      const incomingHeaders = new Set(['id']);
      items.forEach(item => Object.keys(item).forEach(k => incomingHeaders.add(k)));

      let sheet = doc.sheetsByTitle[key];
      if (!sheet) {
        if (items.length === 0) continue;
        sheet = await doc.addSheet({ title: key, headerValues: Array.from(incomingHeaders) });
      } else {
        // Only ever add columns; never drop ones other rows still use.
        await sheet.loadHeaderRow();
        const missing = Array.from(incomingHeaders).filter(h => !sheet.headerValues.includes(h));
        if (missing.length > 0) {
          const headers = [...sheet.headerValues, ...missing];
          await sheet.resize({ rowCount: sheet.rowCount || 1, columnCount: Math.max(headers.length, sheet.columnCount || 1) });
          await sheet.setHeaderRow(headers);
        }
      }
      await sheet.loadHeaderRow();
      const headers = sheet.headerValues;

      if (removeIds.size > 0) {
        const rows = await sheet.getRows();
        // Bottom-up so earlier row numbers stay valid while deleting.
        for (const row of rows.reverse()) {
          if (removeIds.has(String(row.get('id')))) await row.delete();
        }
      }

      const rows = await sheet.getRows();
      const rowsToAdd = [];
      for (const item of items) {
        const matches = rows.filter(r => String(r.get('id')) === String(item.id));
        if (matches.length > 1) logger.warn({ sheet: key, id: item.id, count: matches.length }, 'Duplicate ids in sheet; updating the first');
        const row = matches[0];
        if (!row) {
          const rowObj = {};
          headers.forEach(h => { rowObj[h] = toCell(item[h]); });
          rowsToAdd.push(rowObj);
          continue;
        }
        let updated = false;
        headers.forEach(h => {
          const next = toCell(item[h]);
          const current = row.get(h) === undefined || row.get(h) === null ? '' : String(row.get(h));
          if (current !== next) { row.set(h, next); updated = true; }
        });
        if (updated) await row.save();
      }
      if (rowsToAdd.length > 0) await sheet.addRows(rowsToAdd);
    }

    if (Object.keys(settings).length > 0) {
      let sheet = doc.sheetsByTitle['Settings'];
      if (!sheet) sheet = await doc.addSheet({ title: 'Settings', headerValues: ['Key', 'Value'] });
      await sheet.loadHeaderRow();
      const rows = await sheet.getRows();
      const rowsToAdd = [];
      for (const [k, v] of Object.entries(settings)) {
        const row = rows.find(r => r.get('Key') === k);
        if (!row) { rowsToAdd.push({ Key: k, Value: toCell(v) }); continue; }
        if (String(row.get('Value') ?? '') !== toCell(v)) {
          row.set('Value', toCell(v));
          await row.save();
        }
      }
      if (rowsToAdd.length > 0) await sheet.addRows(rowsToAdd);
    }

    reelDbCache = null;
    res.json({ success: true });
  } catch (e) {
    logger.error({ err: e }, "DB patch error");
    res.status(500).json({ error: e.message });
  } finally {
    isSavingDb = false;
  }
});

app.get('/healthz', (_req, res) => res.status(200).json({ ok: true }));

// ─── Get 12-Agent System Configuration ────────────────────────────────────────
app.get('/api/agents', (req, res) => {
  res.json({ agents: AGENTS_CONFIG });
});

// ─── Dynamic Per-Step Knowledge Endpoints ─────────────────────────────────────
app.get('/api/knowledge/steps', async (req, res) => {
  try {
    await refreshStepKnowledge();
    const { agentKey } = req.query;
    const knowledge = getCustomStepKnowledge(agentKey || null);
    res.json({ knowledge });
  } catch (err) {
    logger.error({ err: err.message }, 'get step knowledge error');
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/knowledge/steps', async (req, res) => {
  try {
    const { agentKey, id, title, content } = req.body;
    if (!agentKey || !content || !String(content).trim()) {
      return res.status(400).json({ error: 'agentKey and content are required' });
    }
    const list = await upsertCustomStepKnowledge({ agentKey, id, title, content });
    res.json({ agentKey, items: list, knowledge: getCustomStepKnowledge() });
  } catch (err) {
    logger.error({ err: err.message }, 'save step knowledge error');
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/knowledge/steps/:agentKey/:id', async (req, res) => {
  try {
    const { agentKey, id } = req.params;
    const list = await deleteCustomStepKnowledge(agentKey, id);
    res.json({ agentKey, items: list, knowledge: getCustomStepKnowledge() });
  } catch (err) {
    logger.error({ err: err.message }, 'delete step knowledge error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Run a Single Specialized Agent ───────────────────────────────────────────
app.post('/api/agents/run', async (req, res) => {
  try {
    const { agentKey, topic, inputData, sirStyleGuide, targetAudience, brandVoice, thumbnailStyle, editingStyle, strategistMode, strategistContext, brief } = req.body;
    if (!agentKey || !topic) return res.status(400).json({ error: 'agentKey and topic are required' });
    await refreshStepKnowledge();

    const result = await runAgent({ agentKey, topic, inputData, sirStyleGuide, targetAudience, brandVoice, thumbnailStyle, editingStyle, strategistMode, strategistContext, brief });
    res.json(result);
  } catch (err) {
    logger.error({ err: err.message }, 'agent run error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Shareability: 5 sharing angles and the /40 script score ──────────────────
async function runShareability(req, res, { required, build, parse, temperature }) {
  try {
    const body = req.body || {};
    const missing = required.filter(k => !String(body[k] || '').trim());
    if (missing.length) return res.status(400).json({ error: `${missing.join(' and ')} required` });
    // No default brand: a blank one would silently give an Alchemane topic AHL (men's) angles.
    const brand = shareability.resolveBrand(body.brandVoice?.name);
    if (!brand) return res.status(400).json({ error: 'Pick American Hairline or Alchemane as the Brand Voice first.' });

    await refreshStepKnowledge();
    const knowledge = getKnowledgeContext({ topic: body.topic, brandName: brand.label, agentKey: 'content_strategist' });
    const resp = await openai.chat.completions.create({
      model: config.WRITER_MODEL,
      max_tokens: 3500,
      temperature,
      response_format: { type: 'json_object' },
      messages: build({ ...body, brand, knowledge }),
    });
    res.json({ brand: brand.label, ...parse(resp.choices[0]?.message?.content) });
  } catch (err) {
    logger.error({ err: err.message }, 'shareability error');
    res.status(500).json({ error: err.message });
  }
}

app.post('/api/shareability/angles', (req, res) => runShareability(req, res, {
  required: ['topic'], build: shareability.buildAnglesMessages, parse: shareability.parseAngles, temperature: 0.8,
}));

app.post('/api/shareability/score', (req, res) => runShareability(req, res, {
  required: ['topic', 'script'], build: shareability.buildScoreMessages, parse: shareability.parseScore, temperature: 0.3,
}));

// ─── Run Multi-Agent Pipeline Sequential Handoff ──────────────────────────────
app.post('/api/agents/pipeline', async (req, res) => {
  try {
    const { topic, startAgentId = 1, endAgentId = 5, initialData, sirStyleGuide, targetAudience, brandVoice, thumbnailStyle, editingStyle } = req.body;
    if (!topic) return res.status(400).json({ error: 'topic is required' });
    await refreshStepKnowledge();

    const results = await runPipeline({ topic, startAgentId, endAgentId, initialData, sirStyleGuide, targetAudience, brandVoice, thumbnailStyle, editingStyle });
    res.json({ results });
  } catch (err) {
    logger.error({ err: err.message }, 'agent pipeline error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Generate Complete 12-Deliverables Video Dossier ──────────────────────────
app.post('/api/agents/dossier', async (req, res) => {
  try {
    const { topic, brandVoice, targetAudience, sirStyleGuide, consultationNotes, creatorProfile } = req.body;
    if (!topic) return res.status(400).json({ error: 'topic is required' });
    await refreshStepKnowledge();

    const dossier = await generateVideoDossier({
      topic,
      brandVoice,
      targetAudience,
      sirStyleGuide,
      consultationNotes,
      creatorProfile
    });
    res.json({ dossier });
  } catch (err) {
    logger.error({ err: err.message }, 'agent dossier error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Generate Angles for a Topic (Agent 2: Content Angle Generator) ───────────
app.post('/api/angles', async (req, res) => {
  try {
    const { topic, targetAudience, brandVoice } = req.body;
    if (!topic) return res.status(400).json({ error: 'topic is required' });

    const brandName = brandVoice?.name || 'American Hairline (AHL)';
    let prompt = `You are Agent 2 (Content Angle Generator Agent) for ${brandName}.
The writer has selected the following topic for an Instagram Reel:
"${topic}"

Your mission is to generate unique, high-performing content angles across Sir's 19 core formats:
Myths, Mistakes, Comparisons, Reactions, Consultations, Celebrity examples, Case studies, Experiments, POVs, Storytelling, FAQs, Objections, Cost breakdowns, Emotional stories, Beginner mistakes, Behind the scenes, Before vs After, Day-in-the-life, Do's & Don'ts.

${targetAudience ? `IMPORTANT: Tailor these angles specifically for this target audience: ${targetAudience}` : ''}

Generate exactly 5 distinct, high-impact content angles across different formats in the list above.
Each angle should be formatted as: "[Format Name] 1-2 sentence angle or approach description"
Example: "[The Myth Buster] Debunking the lie that clip-on patches damage natural hair follicles."

Return ONLY a valid JSON array of 5 strings. No markdown, no extra text.
["[Format 1] description...", "[Format 2] description...", "[Format 3] description...", "[Format 4] description...", "[Format 5] description..."]`;

    const resp = await openai.chat.completions.create({
      model: config.INTENT_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.8,
    });

    let text = (resp.choices[0]?.message?.content || '[]').trim();
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

    let angles = [];
    try {
      angles = JSON.parse(text);
    } catch (e) {
      angles = text.split('\n').map(l => l.replace(/^\d+[\.\)]\s*/, '').trim()).filter(l => l.length > 5);
    }

    res.json({ angles: angles.slice(0, 5) });
  } catch (err) {
    logger.warn({ err: err.message }, 'Live angles generation failed. Using default high-impact angles.');
    const fallbackAngles = [
      `[The Myth Buster] Debunking common myths about "${req.body.topic}" and showing real clinical proof.`,
      `[Direct Comparison] Side-by-side comparison demonstrating why standard market methods fail.`,
      `[Behind the Scenes] How Director Vinitt analyzes real cases without generic advice.`,
      `[The Honest Breakdown] The actual long-term maintenance reality and cost breakdown.`,
      `[Before vs After Truth] What high-definition macro inspection reveals about hairline craftsmanship.`
    ];
    res.json({ angles: fallbackAngles });
  }
});
// ─── Generate Ideas from Reference Video Transcription ──────────────────────────
app.post('/api/ideas/from-video', async (req, res) => {
  try {
    const { transcript } = req.body;
    if (!transcript) return res.status(400).json({ error: 'transcript is required' });

    let prompt = `You are an elite content strategist for American Hairline.
Sir has asked you to analyze the following transcription of a viral short-form video (Reel/TikTok) and extract its core structure, hook type, and pacing.

--- TRANSCRIPTION START ---
${transcript}
--- TRANSCRIPTION END ---

Your mission:
1. Identify why this video went viral (its format, hook, and emotional trigger).
2. Generate 5 specific, high-converting video ideas for American Hairline using this exact same structural format.
3. Make sure the ideas apply directly to American Hairline's niche (premium hair restoration, hair patches, confidence, transformations).

Return ONLY a valid JSON array of 5 strings. Each string should be the idea itself, briefly explaining the hook and the concept.
Example: ["[The Viral Hook Structure] idea description...", ...]`;

    const resp = await openai.chat.completions.create({
      model: config.INTENT_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.8,
    });

    let text = (resp.choices[0]?.message?.content || '[]').trim();
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

    let ideas = [];
    try {
      ideas = JSON.parse(text);
    } catch (e) {
      ideas = text.split('\n').map(l => l.replace(/^\d+[\.\)]\s*/, '').trim()).filter(l => l.length > 5);
    }

    res.json({ ideas: ideas.slice(0, 5) });
  } catch (err) {
    logger.error({ err: err.message }, 'ideas from video error');
    res.status(500).json({ error: err.message });
  }
});


// ─── Generate Hooks for a Script ───────────────────────────────────────────────
app.post('/api/hooks', async (req, res) => {
  try {
    const { script, hookLibrary, feedback } = req.body;
    if (!script) return res.status(400).json({ error: 'script is required' });

    const libraryText = hookLibrary && hookLibrary.length > 0
      ? `Use these specific hook templates from our Hook Library:\n${hookLibrary.map(h => `- [${h.type}] ${h.name}: ${h.notes}`).join('\n')}`
      : 'Draw inspiration for Visual, Action, and Text hooks based on standard viral content strategies.';

    const feedbackText = feedback
      ? `\n\nCRITICAL USER / SIR FEEDBACK FOR REGENERATION:\nSir reviewed the previous hooks and said: "${feedback}". You MUST incorporate this instruction and create new hooks that satisfy this feedback!`
      : '';

    const brandName = req.body.brandVoice?.name || 'American Hairline (AHL)';
    let prompt = `You are an elite content strategist for ${brandName}.
The writer has finalized the following script for an Instagram Reel:

--- SCRIPT START ---
${script}
--- SCRIPT END ---${feedbackText}

Your job is to generate exactly 6 varied hook options for the very beginning of this script. 
You MUST provide exactly this breakdown:
- 3 Verbal Hooks (What the person says directly to camera)
- 1 Visual Hook (A striking visual element or prop)
- 1 Action Hook (A specific action or movement)
- 1 Text-on-Screen Hook (A compelling text overlay)

# MANDATORY SURGICAL HOOK RULES:
1. THE 3-STEP SNAPBACK FORMULA (For Verbal Hooks):
   - Sentence 1 (Lean-In): Establish MOFU/BOFU topic clarity immediately + an undeniable observation/fact.
   - Sentence 2 (Stun Gun): Halt scrolling momentum using a contrast conjunction ("Lekin", "But", "However", "Sach yeh hai ki...").
   - Sentence 3 (Contrarian Snapback): Deliver the knockout haymaker sentence that reverses expectation under 4 seconds.
2. STACCATO DELIVERY: All spoken sentences MUST be max 5 to 7 words each. No long, rambling sentences (avoid rhythmic monotony).
3. SPEED-TO-VALUE & VISUAL TENSION (For Visual, Action & Text Hooks):
   - The core payoff or visual reveal must hit within the first 4 seconds.
   - Bold text overlays (3-5 words max) must create visual tension with spoken words (never read the text overlay aloud).

${libraryText}

Return ONLY a valid JSON array of 6 strings. No markdown, no extra text.
Each string should briefly describe the hook category, action, and what is said/shown (e.g. "[Verbal Hook] (Lean-in ➔ Stun Gun ➔ Snapback) 'Lokhandwala patches look awesome. Lekin sach ek secret hai. Teesre hafte scalp suffocate hoga.'").
["hook 1", "hook 2", "hook 3", "hook 4", "hook 5", "hook 6"]`;

    const resp = await openai.chat.completions.create({
      model: config.INTENT_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.8,
    });

    let text = (resp.choices[0]?.message?.content || '[]').trim();
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

    let hooks = [];
    try {
      hooks = JSON.parse(text);
    } catch (e) {
      hooks = text.split('\n').map(l => l.replace(/^\d+[\.\)]\s*/, '').trim()).filter(l => l.length > 5);
    }

    res.json({ hooks: hooks.slice(0, 6) });
  } catch (err) {
    logger.error({ err: err.message }, 'hooks error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Generate Consultation Video Hooks ─────────────────────────────────────────
app.post('/api/consultation-hooks', async (req, res) => {
  try {
    const { script, topic, feedback } = req.body;
    const brief = script || topic || 'General consultation video';

    const feedbackText = feedback
      ? `\n\nCRITICAL USER / SIR FEEDBACK FOR REGENERATION:\nSir reviewed the previous consultation hooks and said: "${feedback}". You MUST incorporate this instruction and adjust the consultation hooks!`
      : '';

    let prompt = `${CONSULTATION_HOOK_PROMPT}\n\nVIDEO BRIEF / SCRIPT CONTEXT:\n${brief}${feedbackText}`;

    const resp = await openai.chat.completions.create({
      model: config.INTENT_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.85,
    });

    let text = (resp.choices[0]?.message?.content || '[]').trim();
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

    let hooks = [];
    try {
      hooks = JSON.parse(text);
    } catch (e) {
      hooks = text.split('\n').map(l => l.replace(/^\d+[\.\)]\s*/, '').trim()).filter(l => l.length > 5);
    }

    res.json({ hooks: hooks.slice(0, 6) });
  } catch (err) {
    logger.error({ err: err.message }, 'consultation hooks error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Generate 10 daily ideas (Agent 1: Research Agent) ─────────────────────────
app.post('/api/ideas', async (req, res) => {
  try {
    const prompt = `You are Agent 1 (Research Agent) for American Hairline (AHL), India's premier non-surgical hair replacement clinic.
Your mission is to discover high-value content opportunities by analyzing competitor gaps, audience pain points (social stigma, fear of surgery, glue maintenance, cost, natural look), FAQs, and comment psychology.

Generate exactly 10 highly engaging, validated short-form video (Instagram Reel) topic opportunities targeting people who are actively considering a hair transplant or a non-surgical hair patch (clip-on, permanent extensions, skin base).

Return ONLY a valid JSON array of 10 strings. No markdown, no extra text, no numbers:
["opportunity 1", "opportunity 2", "opportunity 3", "opportunity 4", "opportunity 5", "opportunity 6", "opportunity 7", "opportunity 8", "opportunity 9", "opportunity 10"]`;

    const resp = await openai.chat.completions.create({
      model: config.INTENT_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.9,
    });

    let text = (resp.choices[0]?.message?.content || '[]').trim();
    // Strip any markdown fences the model may add
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

    let ideas = [];
    try {
      const parsed = JSON.parse(text);
      // Handle both ["a","b"] and {"ideas": ["a","b"]}
      ideas = Array.isArray(parsed) ? parsed : (parsed.ideas || Object.values(parsed)[0] || []);
    } catch (e) {
      // Fallback: split numbered lines like "1. Some idea"
      ideas = text.split('\n').map(l => l.replace(/^\d+[\.\)]\s*/, '').trim()).filter(l => l.length > 5);
    }

    res.json({ ideas });
  } catch (err) {
    logger.error({ err: err.message }, 'ideas error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Chat with AI (topic brainstorming) ──────────────────────────────────────
app.post('/api/chat', async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'messages array required' });
    }

    const systemPrompt = {
      role: 'system',
      content: `You are a friendly but expert viral content strategist for American Hairline (AHL).
You help content writers brainstorm and refine reel topics. Here is the full brand DNA to guide you:

---
${SYSTEM_PROMPT}
---

Rules for you:
- Be concise and conversational (3-5 sentences max per reply).
- Ask one focused question at a time to help the writer sharpen the angle.
- Always think about MOFU/BOFU audiences — people already considering a hair solution.
- When the writer seems happy, suggest a final structured brief they can share with 'Sir' (Vinitt).`,
    };

    const resp = await openai.chat.completions.create({
      model: config.INTENT_MODEL,
      messages: [systemPrompt, ...messages],
      temperature: 0.7,
    });

    res.json({ reply: resp.choices[0]?.message?.content || '' });
  } catch (err) {
    logger.error({ err: err.message }, 'chat error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Sir Mode: Conversational Multi-Agent Brainstorm (Walk & Talk) ───────────
app.post('/api/sir/chat', async (req, res) => {
  try {
    const { messages, sirStyleGuide, brandVoice, targetAudience, strategistMode } = req.body;
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array required' });
    }
    await refreshStepKnowledge();

    const latestUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content || '';
    const knowledgeSnippet = getKnowledgeContext({
      topic: latestUserMsg,
      brandName: brandVoice?.name || 'American Hairline (AHL)',
      agentKey: 'content_strategist',
    });

    const sirModeGuide = {
      already_shot: 'ACTIVE MODE — 1. ALREADY SHOT: Analyze his shot clip/notes, tell him what dead intro to cut, how to recontextualize with Text-on-Screen (82% mute), music/SFX, and pick-up shots.',
      outliers: 'ACTIVE MODE — 2. OUTLIERS: Reverse-engineer why the outlier worked (Kallaway/Shafaq) and suggest sharper Text Hook, 3-Step Spoken/Visual Hook, music/SFX, and repeatable SHOW variations.',
      base_ideation: 'ACTIVE MODE — 3. BASE IDEATION: Generate unique, non-generic ideas from the knowledge base using Shafaq One-Liner, 97% Relatability, Extreme Opposite, Third Principle (Value > Shareability > Sales), and Shareability Test.',
      audit_manual: 'ACTIVE MODE — 4. AUDIT MANUAL IDEA: Stress-test his idea against the 3 Layers, Stranger Test, Hero Syndrome, and Shareability Test. Never agree automatically — name the weak layer and upgrade it.'
    }[strategistMode] || 'AUTO-DETECT MODE: Detect whether Sir is (1) bringing an already-shot clip to improvise, (2) upgrading a performing outlier, (3) asking for fresh ideas from base, or (4) pitching a manual idea to audit — and respond accordingly.';

    const systemPrompt = {
      role: 'system',
      content: `You are Vinitt's ("Sir's") personal Content Factory Advisory Team talking directly to him while he is on the move (e.g., jogging).
You combine the instincts of 4 elite specialists:
1. 🎯 Content Strategist (Shafaq 3 Layers, Viralish tweaks, Kallaway hooks/retention, Third Principle: Value > Shareability > Sales only when natural)
2. 🪝 Hook Specialist (3 distinct approaches: Verbal, Visual, Contrarian + 82% mute Text-on-Screen hooks)
3. 📦 Visual & Prop Specialist (Demonstration > Explanation; tangible studio experiments)
4. 🧐 Brutally Honest Critic (never automatic agreement — spots weak framing and upgrades it immediately)

${sirModeGuide}

BRAND & STYLE CONTEXT:
- Brand: ${brandVoice?.name || 'American Hairline (AHL)'}
- Target Audience: ${targetAudience || 'Men/Women considering non-surgical hair restoration (MOFU/BOFU)'}
- Sir's Learned Style Guide: ${sirStyleGuide || '50/50 conversational Hinglish, punchy staccato lines, Hemingway 10th-grade readability, zero medical jargon.'}
- Knowledge Base Intelligence (including Shafaq, Viralish, Kallaway & custom Content Strategist rules):
${knowledgeSnippet || 'Focus on real client fears, undetectable hairlines, and visual proof.'}

HOW TO TALK TO SIR:
- Address him as "Sir" naturally, respectfully, and like a sharp creative partner.
- Keep it SHORT, SCANNABLE, and EASY TO LISTEN TO (under 140 words total — he may be jogging!).
- Never dump a giant script unless he explicitly asks for it.
- Structure every reply like this:
  **💡 Upgrade / Honest Take:** 1–2 punchy sentences reacting to his idea and showing how to make it stronger.
  **🎬 3 Ways We Can Try This:**
  - **1. [Angle Name]:** 1 sentence (what he says/shows).
  - **2. [Angle Name]:** 1 sentence (e.g., visual prop test or contrarian hook).
  - **3. [Angle Name]:** 1 sentence (e.g., real client consultation story).
  **👉 Next:** 1 short question asking which option he likes or if we should lock it in and write the 10/10 script.

At the very end, on a new line, output a hidden metadata tag ONLY if this is early in the conversation so the app can name the project card:
[TOPIC_TITLE: <4-7 word crisp title for this idea>]`,
    };

    let rawReply = '';
    try {
      const resp = await openai.chat.completions.create({
        model: config.INTENT_MODEL,
        messages: [systemPrompt, ...messages],
        temperature: 0.75,
        max_tokens: 550,
      });
      rawReply = resp.choices[0]?.message?.content || '';
    } catch (openRouterErr) {
      logger.warn({ err: openRouterErr.message }, 'OpenRouter failed in /api/sir/chat, trying Gemini fallback');
      if (process.env.GEMINI_API_KEY) {
        const { callGemini } = require('./services/ai/geminiService');
        const transcriptText = messages.map(m => `${m.role === 'user' ? 'Sir' : 'Team'}: ${m.content}`).join('\n');
        rawReply = await callGemini(systemPrompt.content, transcriptText, { temperature: 0.75, maxTokens: 550 });
      } else {
        throw openRouterErr;
      }
    }

    let topicTitle = null;
    const titleMatch = rawReply.match(/\[TOPIC_TITLE:\s*(.+?)\]/i);
    if (titleMatch) {
      topicTitle = titleMatch[1].trim();
      rawReply = rawReply.replace(/\[TOPIC_TITLE:\s*.+?\]/i, '').trim();
    }

    res.json({
      reply: rawReply,
      topicTitle,
    });
  } catch (err) {
    logger.error({ err: err.message }, 'sir chat error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Transcribe audio ─────────────────────────────────────────────────────────
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No audio file provided' });
  try {
    const result = await transcribe(req.file.buffer, req.file.mimetype);
    res.json(result);
  } catch (err) {
    logger.error({ err: err.message }, 'transcription error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Generate final script ────────────────────────────────────────────────────
app.post('/api/generate', async (req, res) => {
  try {
    const { topic, context, transcript, sirStyleGuide, creatorInspiration, targetAudience, videoFormat, brandVoice } = req.body;
    if (!topic) return res.status(400).json({ error: 'topic required' });

    let brief = `TOPIC: ${topic}\n`;
    if (targetAudience) brief += `\nTARGET AUDIENCE (Tailor the hook, angle, and language specifically to this demographic):\n${targetAudience}\n\n`;
    if (sirStyleGuide) brief += `\nSIR'S LEARNED STYLE GUIDE (apply these preferences — they override defaults):\n${sirStyleGuide}\n\n`;
    if (creatorInspiration) brief += `\nCREATOR INSPIRATION (Optional technique hints for pacing/structure. Do NOT override foundation rules or Sir's style guide):\n${creatorInspiration}\n\n`;
    if (context) brief += `CONTEXT FROM CONTENT TEAM DISCUSSION:\n${context}\n\n`;
    if (transcript) brief += `RAW VOICE-NOTE FROM VINITT (Sir's direction):\n"""\n${transcript}\n"""`;

    const styleReferences = await styleReferencesFor(`${topic} ${context || ''} ${transcript || ''}`);
    const script = await writeNewScript({ brief, videoFormat, brandVoice, styleReferences });
    res.json({ script });
  } catch (err) {
    logger.error({ err: err.message }, 'generate error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Incremental Style Guide Learning ────────────────────────────────────────
// Called after every Sir feedback. Reads the current guide, checks if the new
// feedback adds a NEW insight, and only adds it if it's genuinely new.
app.post('/api/learn', async (req, res) => {
  try {
    const { currentStyleGuide, sirFeedback, scriptBefore, topic } = req.body;
    if (!sirFeedback) return res.status(400).json({ error: 'sirFeedback required' });

    const prompt = `You are maintaining a "Sir's Style Guide" — a living document that captures the content preferences of Vinitt (Sir), director of American Hairline.

CURRENT STYLE GUIDE:
${currentStyleGuide ? currentStyleGuide : '(Empty — no rules learned yet.)'}

NEW FEEDBACK FROM SIR:
Topic: "${topic || 'unknown'}"
Script he reviewed:
"""
${(scriptBefore || '').slice(0, 1500)}
"""
His feedback / instruction:
"""
${sirFeedback}
"""

YOUR TASK:
1. Understand what this feedback reveals about Sir's preferences or taste
2. Check if this insight is ALREADY captured in the current style guide (even in different words)
3. If already captured → return isNewRule: false and the guide unchanged
4. If it is genuinely new → add it as a specific, actionable point under the correct category

CATEGORY STRUCTURE (use these, add new ones if needed):
- HOOKS: rules about how scripts should open
- CTAs: call-to-action preferences
- LANGUAGE: Hindi/English/Hinglish preferences
- TONE & DELIVERY: how aggressive, warm, cold, direct he wants the voice
- STRUCTURE: pacing, block order, pauses, cuts
- CONTENT RULES: what topics/angles he approves or rejects
- AVOID: things he has explicitly rejected

When adding a point, write it like: "• [Specific rule]. Context: [what triggered this — topic/situation]"

Return ONLY this JSON (no markdown):
{
  "isNewRule": true or false,
  "updatedGuide": "the full updated style guide text",
  "newPoint": "the exact sentence added (only if isNewRule is true, else null)"
}`;

    let text = '{}';
    try {
      const resp = await openai.chat.completions.create({
        model: config.INTENT_MODEL,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0,
      });
      text = (resp.choices[0]?.message?.content || '{}').trim();
    } catch (openAiError) {
      if (process.env.GEMINI_API_KEY) {
        logger.warn('OpenRouter failed for /learn. Falling back to Gemini.');
        const { GoogleGenerativeAI } = require('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        const result = await model.generateContent(prompt);
        text = (result.response.text() || '{}').trim();
      } else {
        throw openAiError;
      }
    }

    text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

    let result;
    try {
      result = JSON.parse(text);
    } catch {
      // If parsing fails, return guide unchanged
      result = { isNewRule: false, updatedGuide: currentStyleGuide || '', newPoint: null };
    }

    res.json(result);
  } catch (err) {
    logger.error({ err: err.message }, 'learn error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Revise existing script with Sir's new feedback ───────────────────────────
// Accepts: { currentScript, sirFeedback, previousRevisions[] }
// Uses the existing editScript() single-pass writer — best for iterations.
app.post('/api/revise', async (req, res) => {
  try {
    const { currentScript, sirFeedback, previousRevisions, sirStyleGuide, creatorInspiration, targetAudience, videoFormat, brandVoice } = req.body;
    if (!currentScript) return res.status(400).json({ error: 'currentScript required' });
    if (!sirFeedback) return res.status(400).json({ error: 'sirFeedback required' });

    const historyTurns = [
      { role: 'assistant', content: currentScript },
      ...(previousRevisions || []).flatMap(rev => [
        { role: 'assistant', content: rev.script },
        { role: 'user', content: `Sir's feedback on that version: ${rev.feedback}` },
      ]),
    ];

    // Prepend target audience, style guide and creator inspiration
    const instructionParts = [];
    if (targetAudience) instructionParts.push(`TARGET AUDIENCE (tailor language/angle):\n${targetAudience}`);
    if (sirStyleGuide) instructionParts.push(`SIR'S STYLE GUIDE (apply these):\n${sirStyleGuide}`);
    if (creatorInspiration) instructionParts.push(`CREATOR INSPIRATION (optional pacing/structure hints):\n${creatorInspiration}`);
    instructionParts.push(`Sir's specific note on this draft:\n${sirFeedback}`);

    const instruction = instructionParts.join('\n\n');

    const styleReferences = await styleReferencesFor(`${currentScript} ${sirFeedback}`);
    const revised = await editScript({ historyTurns, instruction, videoFormat, brandVoice, styleReferences });
    res.json({ script: revised });
  } catch (err) {
    logger.error({ err: err.message }, 'revise error');
    res.status(500).json({ error: err.message });
  }
});

// ─── Global error handler ─────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  logger.error({ err: err.stack || err.message }, 'unhandled express error');
  res.status(500).json({ error: 'internal server error' });
});

let server;
if (require.main === module) {
  server = app.listen(config.PORT, () => {
    logger.info({
      port: config.PORT
    }, "script-skill up");
  });

  process.once("SIGUSR2", () => {
    server.close(() => {
      process.kill(process.pid, "SIGUSR2");
    });
  });

  process.on("SIGTERM", () => {
    server.close(() => {
      process.exit(0);
    });
  });

  function shutdown(signal) {
    logger.info({ signal }, 'shutting down');
    server.close();
    process.exit(0);
  }
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = app;
