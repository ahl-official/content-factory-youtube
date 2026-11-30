'use strict';

const fs = require('fs');
const path = require('path');
const logger = require('./logger');

const KNOWLEDGE_DIR = path.join(__dirname, 'knowledge');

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

  let contextParts = [];

  // 1. Brand Intelligence Context
  const isAlchemane = brandName.toLowerCase().includes('alchemane');
  const selectedBrand = isAlchemane ? brandData?.brands?.ALCHEMANE : brandData?.brands?.AHL;
  if (selectedBrand) {
    contextParts.push(`[BRAND PROFILE: ${selectedBrand.name}]\nPhilosophy: ${selectedBrand.corePhilosophy}\nApproved phrases: ${selectedBrand.approvedPhrases?.join(', ')}`);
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

module.exports = {
  getKnowledgeContext,
  readKnowledgeFile
};
