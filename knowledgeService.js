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
    const customStepData = readKnowledgeFile(CUSTOM_STEP_KNOWLEDGE_FILE) || {};
    const stepItems = Array.isArray(customStepData[agentKey]) ? customStepData[agentKey] : [];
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

function writeCustomStepKnowledge(data) {
  if (!fs.existsSync(KNOWLEDGE_DIR)) {
    fs.mkdirSync(KNOWLEDGE_DIR, { recursive: true });
  }
  const filePath = path.join(KNOWLEDGE_DIR, CUSTOM_STEP_KNOWLEDGE_FILE);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getCustomStepKnowledge(agentKey = null) {
  const data = readKnowledgeFile(CUSTOM_STEP_KNOWLEDGE_FILE) || {};
  if (agentKey) {
    return Array.isArray(data[agentKey]) ? data[agentKey] : [];
  }
  return data;
}

function upsertCustomStepKnowledge({ agentKey, id = null, title = '', content }) {
  if (!agentKey || !content || !String(content).trim()) {
    throw new Error('agentKey and content are required');
  }
  const data = readKnowledgeFile(CUSTOM_STEP_KNOWLEDGE_FILE) || {};
  const list = Array.isArray(data[agentKey]) ? [...data[agentKey]] : [];
  const now = new Date().toISOString();
  const cleanTitle = String(title || '').trim();
  const cleanContent = String(content).trim();

  if (id) {
    const idx = list.findIndex(item => item.id === id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], title: cleanTitle, content: cleanContent, updatedAt: now };
    } else {
      list.push({ id, title: cleanTitle, content: cleanContent, createdAt: now, updatedAt: now });
    }
  } else {
    const newId = `k_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    list.push({ id: newId, title: cleanTitle, content: cleanContent, createdAt: now, updatedAt: now });
  }

  data[agentKey] = list;
  writeCustomStepKnowledge(data);
  return list;
}

function deleteCustomStepKnowledge(agentKey, id) {
  const data = readKnowledgeFile(CUSTOM_STEP_KNOWLEDGE_FILE) || {};
  const list = Array.isArray(data[agentKey]) ? data[agentKey] : [];
  data[agentKey] = list.filter(item => item.id !== id);
  writeCustomStepKnowledge(data);
  return data[agentKey];
}

module.exports = {
  getKnowledgeContext,
  readKnowledgeFile,
  getCustomStepKnowledge,
  upsertCustomStepKnowledge,
  deleteCustomStepKnowledge
};
