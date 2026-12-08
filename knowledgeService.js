'use strict';

const fs = require('fs');
const path = require('path');
const logger = require('./logger');

const KNOWLEDGE_DIR = path.join(__dirname, 'knowledge');
const CUSTOM_STEP_KNOWLEDGE_FILE = 'custom_step_knowledge.json';

/**
 * Reads a JSON file safely from the knowledge directory.
 */
function readKnowledgeFile(filename) {
  try {
    const filePath = path.join(KNOWLEDGE_DIR, filename);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    logger.error({ err: err.message, file: filename }, 'Failed to read knowledge file');
    return null;
  }
}

/**
 * Builds a relevant knowledge context string for injection into agent prompts.
 */
function getKnowledgeContext({ topic = '', brandName = 'American Hairline (AHL)', agentKey = '' }) {
  const brandData = readKnowledgeFile('brand_intelligence.json');
  const propsData = readKnowledgeFile('props_and_experiments.json');
  const consultData = readKnowledgeFile('consultation_insights.json');
  const ytData = readKnowledgeFile('youtube_knowledge.json');
  const shafakData = readKnowledgeFile('shafak_strategist_brain.json');

  let contextParts = [];

  // 1. Brand Intelligence Context
  const isAlchemane = brandName.toLowerCase().includes('alchemane');
  const selectedBrand = isAlchemane ? brandData?.brands?.ALCHEMANE : brandData?.brands?.AHL;
  if (selectedBrand) {
    contextParts.push(`[BRAND PROFILE: ${selectedBrand.name}]\nPhilosophy: ${selectedBrand.corePhilosophy}\nApproved phrases: ${selectedBrand.approvedPhrases?.join(', ')}`);
  }

  // 1b. SHAFAK Content Strategist Brain (Targeted per agentKey + strict brand separation)
  if (shafakData) {
    const shafakBrand = isAlchemane ? shafakData.brandSeparation?.alchemane : shafakData.brandSeparation?.americanHairline;
    const shafakParts = [];

    if (!agentKey || agentKey === 'content_strategist') {
      shafakParts.push(
        `Core Mandate: ${shafakData.identityAndCollaboration?.coreMandate}\n` +
        `3 Connected Layers: (1) ${shafakData.threeConnectedLayers?.layer1_ideaAndOneLiner} (2) ${shafakData.threeConnectedLayers?.layer2_execution} (3) ${shafakData.threeConnectedLayers?.layer3_retention}\n` +
        `Audience Psychology: ${shafakData.audiencePsychology?.strangerTest} ${shafakData.audiencePsychology?.detachCreatorEgo}\n` +
        `Brand Separation (${isAlchemane ? 'Alchemane' : 'American Hairline'}): ${shafakData.brandSeparation?.rule}\n` +
        `Repeatable Formats: ${shafakBrand?.repeatableFormats?.join(', ')}\n` +
        `STEPPS Shareability: ${shafakData.shareabilityAndObjectives?.steppsLens?.join(' | ')}`
      );
    }

    if (agentKey === 'hook_specialist') {
      shafakParts.push(
        `Hook Principle: ${shafakData.hooksAndPackaging?.principle}\n` +
        `7 Hook Families: ${shafakData.hooksAndPackaging?.hookFamilies?.join(', ')}\n` +
        `Alignment: ${shafakData.hooksAndPackaging?.alignmentRule}\n` +
        `Multi-Option Rule: ${shafakData.hooksAndPackaging?.multiOptionRule}`
      );
    }

    if (agentKey === 'storytelling_retention_specialist') {
      shafakParts.push(
        `Story Arc: ${shafakData.storyArchitectureAndRetention?.flexibleArc}\n` +
        `Through-Line & Duration: ${shafakData.storyArchitectureAndRetention?.singleThroughLine} ${shafakData.storyArchitectureAndRetention?.durationRule}\n` +
        `Retention Mechanics: ${shafakData.storyArchitectureAndRetention?.retentionMechanics?.join(' ')}`
      );
    }

    if (['prop_specialist', 'visual_storytelling_specialist', 'shooting_director'].includes(agentKey)) {
      shafakParts.push(
        `3-Camera Consultation Coverage: ${shafakData.creativeDirectionAndProps?.threeCameraConsultationSetup}\n` +
        `Transformation Flow: ${shafakData.creativeDirectionAndProps?.transformationFlow}\n` +
        `Props Rule: ${shafakData.creativeDirectionAndProps?.propsRule}`
      );
    }

    if (agentKey === 'consultation_specialist') {
      shafakParts.push(
        `Consultation Mining: ${shafakData.consultationMining?.principle}\n` +
        `16 Search Lenses: ${shafakData.consultationMining?.sixteenMiningLenses?.join(', ')}\n` +
        `Integrity Rules: ${shafakData.consultationMining?.integrityRules?.join(' ')}`
      );
    }

    if (agentKey === 'scriptwriter') {
      shafakParts.push(
        `Scriptwriting Rules: ${shafakData.scriptwritingAndEditing?.scriptwritingRules?.join(' ')}\n` +
        `Stranger Test: ${shafakData.audiencePsychology?.strangerTest}`
      );
    }

    if (agentKey === 'editing_specialist') {
      shafakParts.push(
        `Retention Editing Rules: ${shafakData.scriptwritingAndEditing?.retentionEditingRules?.join(' ')}`
      );
    }

    if (agentKey === 'creative_critic') {
      shafakParts.push(
        `Quality Control Checklist: ${shafakData.qualityControlChecklist?.join(' ')}\n` +
        `Connected Chain: ${shafakData.identityAndCollaboration?.connectedChain}`
      );
    }

    if (shafakParts.length > 0) {
      contextParts.push(`[SHAFAK CONTENT STRATEGIST BRAIN v${shafakData.meta?.version || '2.0'}]\n${shafakParts.join('\n')}`);
    }
  }

  // 1c. Dynamic User-Added Step Knowledge (from Web App)
  if (agentKey) {
    const stepItems = getCustomStepKnowledge(agentKey);
    if (stepItems.length > 0) {
      const formatted = stepItems
        .map(item => `• ${item.title ? `${item.title}: ` : ''}${item.content}`)
        .join('\n');
      contextParts.push(`[CUSTOM STEP KNOWLEDGE FOR ${agentKey.toUpperCase()}]\n${formatted}`);
    }
  }

  // 2. Prop & Experiment Context (for Prop, Visual Storytelling & Shooting Director)
  if (['prop_specialist', 'visual_storytelling_specialist', 'shooting_director'].includes(agentKey) && propsData?.experiments) {
    const demos = propsData.experiments.map(e => `• ${e.name}: ${e.demonstration} (Props: ${e.propsRequired.join(', ')})`).join('\n');
    contextParts.push(`[PROVEN VISUAL EXPERIMENTS & PROPS LIBRARY]\n${demos}`);
  }

  // 3. Consultation Insights Context (for Consultation, Hook & Strategist)
  if (['consultation_specialist', 'hook_specialist', 'content_strategist'].includes(agentKey) && consultData?.clientQuestionsAndObjections) {
    const qas = consultData.clientQuestionsAndObjections.slice(0, 3).map(q => `• Question: "${q.question}" ➔ Hook Idea: ${q.bestHookIdea}`).join('\n');
    contextParts.push(`[AUTHENTIC CONSULTATION VAULT INSIGHTS]\n${qas}`);
  }

  // 4. YouTube Playlist Concepts
  if (ytData?.playlistInsights) {
    const yts = ytData.playlistInsights.slice(0, 3).map(y => `• Concept: ${y.topic} (${y.concept})`).join('\n');
    contextParts.push(`[YOUTUBE PLAYLIST KNOWLEDGE BASE]\n${yts}`);
  }

  return contextParts.join('\n\n');
}

// ─── Custom step knowledge (Content Strategist page) ──────────────────────────
// Stored in the Reel Google Sheet, tab `stepKnowledge`, because the live site
// (Vercel) cannot write files: saving to knowledge/custom_step_knowledge.json
// failed there with EROFS. That JSON file is now only the built-in starting set.
//
// Merged view = built-in notes from the JSON file + sheet rows. A sheet row with
// the same id overrides the built-in note; deleted=true hides it (a built-in note
// can't be removed from the file at runtime, so deleting one leaves that marker).
//
// Agent prompts are built synchronously, so reads come from an in-memory copy of
// the sheet; routes call refreshStepKnowledge() first to keep it fresh.
// Without a sheet (local dev with no credentials) it falls back to the file.

const STEP_KNOWLEDGE_TAB = 'stepKnowledge';
const STEP_KNOWLEDGE_HEADERS = ['id', 'agentKey', 'title', 'content', 'createdAt', 'updatedAt', 'deleted'];
const STEP_KNOWLEDGE_TTL_MS = 60 * 1000;

let getSheetDoc = () => null;
let sheetRows = null; // array of plain row objects, or null when never loaded
let sheetLoadedAt = 0;

function setStepKnowledgeSheet(provider) {
  getSheetDoc = typeof provider === 'function' ? provider : () => null;
}

function isDeleted(row) {
  return row.deleted === true || String(row.deleted).toLowerCase() === 'true';
}

async function getStepSheet(createIfMissing) {
  const doc = getSheetDoc();
  if (!doc) return null;
  await doc.loadInfo();
  let sheet = doc.sheetsByTitle[STEP_KNOWLEDGE_TAB];
  if (!sheet && createIfMissing) {
    sheet = await doc.addSheet({ title: STEP_KNOWLEDGE_TAB, headerValues: STEP_KNOWLEDGE_HEADERS });
  }
  return sheet || null;
}

async function refreshStepKnowledge({ force = false } = {}) {
  if (!getSheetDoc()) return;
  if (!force && sheetRows && Date.now() - sheetLoadedAt < STEP_KNOWLEDGE_TTL_MS) return;
  try {
    const sheet = await getStepSheet(false);
    const rows = sheet ? await sheet.getRows() : [];
    sheetRows = rows.map(r => Object.fromEntries(STEP_KNOWLEDGE_HEADERS.map(h => [h, r.get(h) ?? ''])));
    sheetLoadedAt = Date.now();
  } catch (err) {
    // Keep the last good copy; agents still get the built-in notes.
    logger.error({ err: err.message }, 'Failed to load step knowledge from sheet');
  }
}

function mergedStepKnowledge() {
  const data = {};
  const base = readKnowledgeFile(CUSTOM_STEP_KNOWLEDGE_FILE) || {};
  for (const [agentKey, list] of Object.entries(base)) {
    data[agentKey] = Array.isArray(list) ? list.map(item => ({ ...item })) : [];
  }
  for (const row of sheetRows || []) {
    if (!row.id || !row.agentKey) continue;
    const list = data[row.agentKey] || (data[row.agentKey] = []);
    const idx = list.findIndex(item => item.id === row.id);
    if (isDeleted(row)) {
      if (idx >= 0) list.splice(idx, 1);
      continue;
    }
    const item = { id: row.id, title: row.title, content: row.content, createdAt: row.createdAt, updatedAt: row.updatedAt };
    if (idx >= 0) list[idx] = { ...list[idx], ...item, createdAt: list[idx].createdAt || row.createdAt };
    else list.push(item);
  }
  return data;
}

function getCustomStepKnowledge(agentKey = null) {
  const data = mergedStepKnowledge();
  if (agentKey) {
    return Array.isArray(data[agentKey]) ? data[agentKey] : [];
  }
  return data;
}

// Local dev without a sheet: the old behaviour (write the JSON file).
function writeCustomStepKnowledgeFile(mutate) {
  const data = readKnowledgeFile(CUSTOM_STEP_KNOWLEDGE_FILE) || {};
  mutate(data);
  if (!fs.existsSync(KNOWLEDGE_DIR)) fs.mkdirSync(KNOWLEDGE_DIR, { recursive: true });
  fs.writeFileSync(path.join(KNOWLEDGE_DIR, CUSTOM_STEP_KNOWLEDGE_FILE), JSON.stringify(data, null, 2), 'utf8');
}

async function upsertCustomStepKnowledge({ agentKey, id = null, title = '', content }) {
  if (!agentKey || !content || !String(content).trim()) {
    throw new Error('agentKey and content are required');
  }
  const now = new Date().toISOString();
  const itemId = id || `k_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanTitle = String(title || '').trim();
  const cleanContent = String(content).trim();

  if (!getSheetDoc()) {
    writeCustomStepKnowledgeFile(data => {
      const list = Array.isArray(data[agentKey]) ? data[agentKey] : (data[agentKey] = []);
      const idx = list.findIndex(item => item.id === itemId);
      if (idx >= 0) list[idx] = { ...list[idx], title: cleanTitle, content: cleanContent, updatedAt: now };
      else list.push({ id: itemId, title: cleanTitle, content: cleanContent, createdAt: now, updatedAt: now });
    });
    return getCustomStepKnowledge(agentKey);
  }

  const sheet = await getStepSheet(true);
  const rows = await sheet.getRows();
  const row = rows.find(r => r.get('id') === itemId && r.get('agentKey') === agentKey);
  if (row) {
    row.set('title', cleanTitle);
    row.set('content', cleanContent);
    row.set('updatedAt', now);
    row.set('deleted', '');
    await row.save();
  } else {
    const existing = getCustomStepKnowledge(agentKey).find(item => item.id === itemId);
    await sheet.addRow({
      id: itemId, agentKey, title: cleanTitle, content: cleanContent,
      createdAt: existing?.createdAt || now, updatedAt: now, deleted: '',
    });
  }
  await refreshStepKnowledge({ force: true });
  return getCustomStepKnowledge(agentKey);
}

async function deleteCustomStepKnowledge(agentKey, id) {
  if (!getSheetDoc()) {
    writeCustomStepKnowledgeFile(data => {
      data[agentKey] = (Array.isArray(data[agentKey]) ? data[agentKey] : []).filter(item => item.id !== id);
    });
    return getCustomStepKnowledge(agentKey);
  }

  const base = readKnowledgeFile(CUSTOM_STEP_KNOWLEDGE_FILE) || {};
  const isBuiltIn = (Array.isArray(base[agentKey]) ? base[agentKey] : []).some(item => item.id === id);
  const sheet = await getStepSheet(isBuiltIn);
  if (sheet) {
    const rows = await sheet.getRows();
    const row = rows.find(r => r.get('id') === id && r.get('agentKey') === agentKey);
    const now = new Date().toISOString();
    if (isBuiltIn) {
      // Can't remove it from the file, so leave a marker that hides it.
      if (row) { row.set('deleted', 'true'); row.set('updatedAt', now); await row.save(); }
      else await sheet.addRow({ id, agentKey, title: '', content: '', createdAt: now, updatedAt: now, deleted: 'true' });
    } else if (row) {
      await row.delete();
    }
  }
  await refreshStepKnowledge({ force: true });
  return getCustomStepKnowledge(agentKey);
}

module.exports = {
  getKnowledgeContext,
  readKnowledgeFile,
  getCustomStepKnowledge,
  upsertCustomStepKnowledge,
  deleteCustomStepKnowledge,
  refreshStepKnowledge,
  setStepKnowledgeSheet
};
