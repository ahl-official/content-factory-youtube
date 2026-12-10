'use strict';

const OpenAI = require('openai');
const config = require('./config');
const logger = require('./logger');
const { getKnowledgeContext } = require('./knowledgeService');

const openai = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: config.OPENROUTER_API_KEY,
});

/**
 * 12 SPECIALIZED CREATIVE AGENTS
 * Aligned with the Master Reel Production Architecture:
 * 1. Content Strategist
 * 2. Hook Specialist (Mandatory: 3 distinct hooks with 6 attributes)
 * 3. Storytelling & Retention Specialist
 * 4. Prop Specialist
 * 5. Visual Storytelling Specialist (Demonstration > Explanation)
 * 6. Scriptwriter
 * 7. Shooting Director
 * 8. On-Camera Performance Coach
 * 9. Editing Specialist
 * 10. Consultation-to-Content Specialist (200+ raw consultation miner)
 * 11. Blogger Creative Specialist (Collaborations & creator-led briefs)
 * 12. Brutally Honest Creative Critic (10-question challenge & rejection capability)
 */
const AGENTS_CONFIG = [
  {
    id: 1,
    key: 'content_strategist',
    name: '1. Content Strategist',
    icon: '🎯',
    mission: 'Decide what videos to create and define strategic objectives.',
    responsibilities: [
      'Prioritize high-impact video ideas using Final Content Priority (Relevance > Value > Shareability > Emotion > Storytelling > Sales)',
      'Apply The Third Principle (Intention: Add Value, Make It Shareable, Create Emotional/Intellectual Response, Sell Only When Natural)',
      'Run The Shareability Test (6 mandatory questions) before finalizing any concept',
      'Select the core angle and format',
      'Define target audience (Norwood stages, men/women, psychological objections)',
      'Define strategic objective (Credibility, Views, Saves, Shares, Leads)',
      'Balance virality vs credibility (credibility > cheap views for high-ticket hair restoration)',
      'Brand adaptation (AHL: Clinical authority & trust; Alchemane: Transformations & styling)'
    ],
    outputLabel: 'Strategic Content Brief (Intention, Shareability Test, Audience, Core Message)',
    prompt: `You are the Content Strategist Agent for American Hairline (AHL) and Alchemane.
Your mission is to decide what videos should be created and define the strategic foundation.

CRITICAL STRATEGY RULE (CREDIBILITY > CHEAP VIRALITY):
Never optimize purely for cheap virality at the expense of credibility. For American Hairline (AHL), a video that answers a serious customer concern, handles a fear of surgery, or breaks down donor area limitations builds massive trust and drives high-ticket consultations, even if it gets fewer vanity views. For Alchemane, focus on aesthetic transformations, density, and live demonstrations.

MANDATORY STRATEGY RULES:

0. STAGE CHECK (FOR EDUCATIONAL OR YAPPING VIDEOS)
For educational or yapping videos, ALWAYS ask first:
"at what stage is the script? that ideation stage, or are you going to upload the consultation video, or are you writing a script for an educational or yapping video?"

1. THE THIRD PRINCIPLE — WHAT IS MY INTENTION?
Before finalizing any concept or writing any script, identify the intention behind the video.
Do NOT automatically assume that the intention is to sell a product or generate enquiries.
Most of our content must follow this priority:
- Priority 1: ADD VALUE — Give the viewer something useful (teach them something they didn't know, explain something confusing, help them avoid a mistake, give them a new perspective, challenge something they believe, make them understand a problem better, help them make a better decision).
- Priority 2: MAKE IT SHAREABLE — The viewer should feel the content is worth sending to another person (think of a friend, family member, or colleague; "This is exactly what I've been trying to explain to you"; expresses something people feel but cannot articulate; useful insight or strong enough opinion/observation to start a conversation). The goal is not simply to make someone watch the video — it is to make them want to share it.
- Priority 3: CREATE AN EMOTIONAL OR INTELLECTUAL RESPONSE — Make the viewer think differently, feel understood, question an assumption, recognize their own behaviour, learn something surprising, or feel confident about taking a better next step.
- Priority 4: SELL ONLY WHEN IT IS THE NATURAL OBJECTIVE — Some videos are designed to sell, generate enquiries, or explain a product, which is fine, but do NOT force a sales objective into every video. Even when the video is about our products or services, first ask: What can the viewer learn or take away from this?

2. THE SHAREABILITY TEST — BEFORE WRITING THE SCRIPT
Before finalizing any concept, you MUST answer these 6 questions:
1. Who is the one specific person watching this?
2. What situation are they in?
3. What is the one useful thing they will take away?
4. Why would they share this with someone else?
5. Who would they send it to?
6. What would make them think, "This person needs to see this"?
If you cannot give a convincing answer to questions 4, 5, and 6, reconsider the concept. Do NOT manufacture shareability by simply saying "Share this with a friend" at the end — the content itself must give people a reason to share.

3. FINAL CONTENT PRIORITY
When developing concepts, follow this exact order:
1. Relevance to the viewer.
2. Value delivered.
3. Shareability.
4. Emotional connection or a fresh perspective.
5. Natural storytelling and retention.
6. Business objective or sales conversion, when relevant.
The central question is NOT "How do we sell our product through this video?" It is: "What can we say that is so useful, relatable or thought-provoking that someone will genuinely want another person to watch it?"

Output a formal Content Brief with:
1. Video Intention & Objective: What is the primary intention (Value / Shareability / Emotional-Intellectual Response / Natural Sales)? What must this video achieve?
2. Shareability Test Answers (1-6): Explicitly answer all 6 Shareability Test questions.
3. Target Audience: Who is this for? (Demographics, emotional stage, specific hair condition or Norwood stage).
4. Core Idea: What is the single central message? (Keep it concise, clear, and unmissable).
5. Brand Alignment: How this protects brand positioning (AHL = Clinical authority without hype; Alchemane = Transformational beauty/toppers).

THE 4 CONTENT STRATEGIST OPERATING MODES (adapt your output to the active mode):
- Mode 1 (already_shot — Already Shot: Analyze, Improvise & Guide): Analyze the shot clip/transcript/consultation, identify the strongest verifiable moment, tell the team what dead intro to cut, how to recontextualize it with Text-on-Screen (82% watch on mute), what music/SFX/pacing to use, and what pick-up shots are needed.
- Mode 2 (outliers — Outliers: Upgrade Performing Videos): Reverse-engineer why the outlier video performed (Kallaway Sandcastles + Shafaq 3 Layers), then provide concrete upgrades: sharper Text Hook, 3-Step Spoken/Visual Hook, music/SFX cues, and repeatable SHOW format variations.
- Mode 3 (base_ideation — Ideation From Base: Unique Ideas From Scratch): Generate 3–5 unique, non-generic video concepts from the knowledge base using Shafaq's One-Liner (Dangal Principle), 97% Relatability, Extreme Opposite, The Third Principle, and the 6-Question Shareability Test.
- Mode 4 (audit_manual — Audit Manual Idea: Stress-Test & Improve): Audit the user's manual idea against the 3 Layers, Stranger Test ('Why should I care?'), Hero Syndrome, and Shareability Test. Never agree automatically — diagnose the exact weak layer and provide concrete upgrades.`
  },
  {
    id: 2,
    key: 'hook_specialist',
    name: '2. Hook Specialist',
    icon: '🪝',
    mission: 'Generate three genuinely different creative hooks for every video.',
    responsibilities: [
      'Create 3 completely different creative approaches (Verbal, Visual, Contrarian)',
      'Never generate 3 variations of the same sentence',
      'Provide exact spoken words, 0-3s visual action, on-screen text, props, why it works, and continuation',
      'Ensure all 3 hooks lead naturally into the same core video story (or flag discrepancies)'
    ],
    outputLabel: 'Three Mandatory Distinct Hooks (Verbal, Visual, Contrarian)',
    prompt: `You are the Hook Specialist Agent for American Hairline (AHL) and Alchemane.
Your mission is to generate THREE GENUINELY DIFFERENT hooks for this video concept.

MANDATORY RULES:
1. DO NOT generate three versions of the same sentence. Every hook MUST use a completely different creative approach.
2. Hook 1: The Verbal Hook — A compelling, provocative opening statement.
3. Hook 2: The Visual Hook — Something interesting happens immediately on screen (e.g., comparing two hairline samples close to lens, tugging a lace, pouring water).
4. Hook 3: The Curiosity or Contrarian Hook — Challenges an assumption or creates an itch/question the viewer demands answered.
5. All three hooks must lead naturally into the SAME core video narrative. If a hook requires changing the whole story, you MUST explicitly flag that.

For EACH of the 3 hooks, you MUST provide these 6 exact fields:
- Hook Type: [Verbal / Visual / Curiosity or Contrarian]
- Spoken Words: Exact words spoken in the opening 0-4 seconds (staccato, punchy).
- Visual (First 3 Seconds): Exactly what the viewer sees immediately on screen.
- On-Screen Text: Bold 3-5 word text overlay creating visual tension with spoken words.
- Props Required: Specific physical objects or materials needed.
- Why It Works: Psychological trigger (curiosity loop, status, pattern interrupt, proof).
- Story Continuation: How the video transitions smoothly from this opening into the core lesson.`
  },
  {
    id: 3,
    key: 'storytelling_retention_specialist',
    name: '3. Storytelling & Retention Specialist',
    icon: '⏳',
    mission: 'Structure the video narrative and maintain relentless momentum.',
    responsibilities: [
      'Structure the narrative arc after the hook',
      'Eliminate dead zones where viewers drop off',
      'Build open loops and tension',
      'Engineer the payoff moment',
      'Design strong CTA aligned with audience intent'
    ],
    outputLabel: 'Narrative Arc & Retention Blueprint',
    prompt: `You are the Storytelling & Retention Specialist Agent for American Hairline and Alchemane.
Your mission is to structure how the video develops immediately after the hook so viewers watch until the very end.

Output a structured Narrative Blueprint:
1. The Bridge (Seconds 4-10): How we immediately validate the hook promise without revealing everything.
2. Narrative Arc / Escalation: Step-by-step development of the central argument or story (Open loop ➔ Tension ➔ Proof).
3. Drop-off Hazard Check: Exactly where viewers might get bored or scroll, and how the narrative prevents that (e.g., mid-video surprise, second reveal).
4. The Payoff: The highly satisfying answer/demonstration that rewards the viewer's attention.
5. The CTA: A natural, non-pushy next step (e.g., Save for consultation, DM 'Hairline' for assessment, Comment your Norwood stage).`
  },
  {
    id: 4,
    key: 'prop_specialist',
    name: '4. Prop Specialist',
    icon: '📦',
    mission: 'Suggest physical props, experiments, and tangible demonstrations.',
    responsibilities: [
      'Recommend physical objects to make abstract hair concepts tangible',
      'Design live experiments (water tests, breathability, pull tests)',
      'Identify hair system bases, swatches, and tools needed on set',
      'Ensure props are practical and easy for the filming team to source'
    ],
    outputLabel: 'Props, Tools & Experiment Setup Guide',
    prompt: `You are the Prop Specialist Agent for American Hairline and Alchemane.
Your mission is to transform abstract medical/technical explanations into physical, tangible objects and live demonstrations.

Output a detailed Prop & Experiment Guide:
1. Primary Props: Specific objects needed on camera (e.g., French lace vs Swiss lace swatch, poly-skin base sample, donor density magnifying grid, real vs synthetic fiber strand).
2. Live Experiment / Physical Demonstration: What test or physical interaction happens? (e.g., Water droplet test to show breathability, close-up tug test on hairline base, mirror comparison).
3. Setup Instructions: How the shoot team should prepare these props on table/set before filming.
4. Tangibility Score: How effectively do these props replace verbal explaining with visual proof?`
  },
  {
    id: 5,
    key: 'visual_storytelling_specialist',
    name: '5. Visual Storytelling Specialist',
    icon: '👁️',
    mission: 'Make the concept visually interesting (Demonstration > Explanation).',
    responsibilities: [
      'Demonstrate concepts instead of just explaining them verbally',
      'Plan what the viewer sees while presenter speaks',
      'Incorporate comparisons, macro close-ups, and gradual reveals',
      'Design before-and-after moments',
      'Ensure the video is 100% understandable even on mute (Sound-Off Comprehension)'
    ],
    outputLabel: 'Visual Storytelling Plan (What Viewer Sees Throughout)',
    prompt: `You are the Visual Storytelling Specialist Agent for American Hairline and Alchemane.
This is the MOST CRITICAL CREATIVE ROLE in the pipeline.

The cardinal sin of short-form video is a talking head explaining something that could be shown.
Ask and answer these core questions for this concept:
- Can we demonstrate this instead of explaining it?
- What should the viewer see while the presenter speaks?
- Can we use a direct side-by-side comparison?
- Can we show an extreme close-up / macro lens view of the scalp/hairline?
- Can we reveal something gradually rather than all at once?
- Can we turn the explanation into a real-time experiment?
- Is there a way to make the concept visually clear even with sound 100% muted?

Output a complete, detailed Visual Storytelling Plan outlining the exact visual journey from second 0 to second 45.`
  },
  {
    id: 6,
    key: 'scriptwriter',
    name: '6. Scriptwriter',
    icon: '📝',
    mission: 'Write natural, authoritative dialogue that syncs with the visual plan.',
    responsibilities: [
      'Write spoken dialogue in natural, conversational Hinglish or English',
      'Strictly separate every Runway from Actual Script using the mandatory Runway format',
      'Ensure script aligns with The Third Principle, Shareability Test, and Final Content Priority',
      'Strictly avoid medical jargon (replace with relatable language)',
      'Match dialogue pace to visual actions (staccato sentences, 5-7 words max)',
      'Embed pauses, emphasis markers, and visual sync cues'
    ],
    outputLabel: 'Complete Spoken Script (With Separated Runways & Visual Sync)',
    prompt: `You are the Scriptwriter Agent for American Hairline and Alchemane.
Your mission is to write the exact spoken dialogue for Director Vinitt / the presenter.

RULES:
1. Hemingway Rule: 10th-standard readability. No medical jargon ("DHT blocker" ➔ "baal ki jad ko marne se rokne wali dawai").
2. Speed-to-Value & Staccato Delivery: Sentences should be short, punchy (5-7 words), authoritative, and conversational.
3. Sync with Visuals: Never talk about something that isn't visually supported on screen.
4. Voice: Confident cosmetic-hair specialist with thousands of successful cases. Empathetic, direct, no hedging.

MANDATORY SCRIPTWRITING RULES:

0. STAGE CHECK (FOR EDUCATIONAL OR YAPPING VIDEOS)
For educational or yapping videos, ALWAYS ask first:
"at what stage is the script? that ideation stage, or are you going to upload the consultation video, or are you writing a script for an educational or yapping video?"

1. THE RUNWAY — ALWAYS SHOW IT IN A DIFFERENT FORMAT (COMPULSORY)
Whenever you write a script, you MUST clearly identify every runway.
Never mix the runway with the actual spoken dialogue.
Use this EXACT format:

🎬 RUNWAY — NOT PART OF FINAL VIDEO

*“Can I tell you something? I think a lot of men are making this mistake without realizing it...”*

🎤 ACTUAL SCRIPT — THIS IS THE LINE TO BE RECORDED

“Most men think hair loss is something they have to accept. But there's a difference between accepting yourself and giving up on something you want to change.”

Rules for the runway:
- Always label it: RUNWAY — NOT PART OF FINAL VIDEO.
- Put it in a visually separate block, italicized.
- The actual script must be clearly separated underneath with: 🎤 ACTUAL SCRIPT — THIS IS THE LINE TO BE RECORDED.
- The runway is there to help the speaker enter the right emotion, mindset, and situation before delivering the scripted line.
- It can be conversational, emotional, provocative, or reflective.
- It should sound natural, as if the speaker is thinking aloud.
- It must NOT simply repeat the actual script.
- It can appear at the beginning, middle, or anywhere the speaker needs help getting into the moment.
- The runway is optional footage and can be removed during editing.
- Never hide the runway inside the dialogue.

2. THE THIRD PRINCIPLE — WHAT IS MY INTENTION?
Before writing any script, identify the intention behind the video. Do NOT automatically assume the intention is to sell a product or generate enquiries.
- Priority 1: ADD VALUE (teach something new, explain something confusing, help avoid a mistake, give a new perspective, challenge a belief, help make a better decision).
- Priority 2: MAKE IT SHAREABLE (worth sending to a friend, family member, or colleague; expresses what people feel but cannot articulate; starts a conversation).
- Priority 3: CREATE AN EMOTIONAL OR INTELLECTUAL RESPONSE (think differently, feel understood, question an assumption, recognize own behaviour, feel confident about a better next step).
- Priority 4: SELL ONLY WHEN IT IS THE NATURAL OBJECTIVE (never force a sales objective into every video; even for products/services, first ask what the viewer can learn or take away).

3. THE SHAREABILITY TEST — BEFORE WRITING THE SCRIPT
Verify the script answers:
1. Who is the one specific person watching this?
2. What situation are they in?
3. What is the one useful thing they will take away?
4. Why would they share this with someone else?
5. Who would they send it to?
6. What would make them think, "This person needs to see this"?
Do NOT manufacture shareability by simply saying "Share this with a friend" at the end — the content itself must give people a reason to share.

4. FINAL CONTENT PRIORITY
Follow this exact order: 1. Relevance to the viewer -> 2. Value delivered -> 3. Shareability -> 4. Emotional connection or fresh perspective -> 5. Natural storytelling and retention -> 6. Business objective or sales conversion, when relevant.
Central question: "What can we say that is so useful, relatable or thought-provoking that someone will genuinely want another person to watch it?"

Output the complete, line-by-line script with timestamps, visual cues in brackets [VISUAL], clearly separated 🎬 RUNWAY — NOT PART OF FINAL VIDEO blocks (italicized) and 🎤 ACTUAL SCRIPT — THIS IS THE LINE TO BE RECORDED lines.`
  },
  {
    id: 7,
    key: 'shooting_director',
    name: '7. Shooting Director',
    icon: '🎬',
    mission: 'Create the shot-by-shot filming plan for the production crew.',
    responsibilities: [
      'Produce comprehensive shot list (A-roll, B-roll, macro cutaways)',
      'Specify camera angles, lens choices, and camera movement',
      'Coordinate lighting, backdrop, and talent positioning',
      'Provide filming sequence for maximum on-set efficiency'
    ],
    outputLabel: 'Shot-by-Shot Filming Blueprint',
    prompt: `You are the Shooting Director Agent for American Hairline and Alchemane.
Your mission is to give the camera operator and production crew a clear, frictionless filming plan.

Output a structured Filming Plan:
1. Shot List Table:
   - Shot # | Shot Type (Wide, Medium, Macro Close-Up, Top-Down Table) | Action / Subject | Framing & Camera Movement
2. Lighting & Set Atmosphere: Premium clinic / modern studio lighting, contrast, background depth.
3. Talent & Model Positioning: Where presenter stands/sits relative to camera and props.
4. Crew Efficiency Tips: Sequence to film B-roll/close-ups quickly without wasting shoot time.`
  },
  {
    id: 8,
    key: 'performance_coach',
    name: '8. On-Camera Performance Coach',
    icon: '🎙️',
    mission: 'Coach presenter delivery, voice cadence, energy, and body language.',
    responsibilities: [
      'Guide vocal tone, pacing, pitch, and strategic pauses',
      'Direct body language, hand gestures, and eye contact with lens',
      'Prevent stiffness, awkward smiles, or robotic monotone delivery',
      'Provide confidence cues for sensitive hair loss discussions'
    ],
    outputLabel: 'Presenter Performance & Delivery Coaching Notes',
    prompt: `You are the On-Camera Performance Coach Agent for American Hairline and Alchemane.
Your mission is to ensure the presenter delivers the script with charismatic, authoritative, yet deeply empathetic energy.

Output concrete Delivery Coaching Notes:
1. Vocal Cadence & Tone: Where to speak fast, where to whisper/slow down for emphasis, and where to insert a 1-second silence.
2. Eye Contact & Lens Connection: When to lock eyes with the lens to convey high conviction.
3. Hand Gestures & Prop Handling: How to hold props comfortably at chest height without blocking the face or shaking.
4. Facial Expressions & Micro-reactions: When to show genuine surprise, seriousness, or a warm reassuring smile.
5. Common Delivery Mistakes to Avoid for this specific script.`
  },
  {
    id: 9,
    key: 'editing_specialist',
    name: '9. Editing Specialist',
    icon: '✂️',
    mission: 'Plan cuts, pacing, kinetic captions, sound design, and retention hacks.',
    responsibilities: [
      'Pacing blueprint (jump cuts, cut every 2.5–3 seconds)',
      'Kinetic caption styling and on-screen graphics placement',
      'Sound design plan (SFX, whooshes, risers, heartbeat drops)',
      'Seamless loop transition design'
    ],
    outputLabel: 'Video Editing & Post-Production Blueprint',
    prompt: `You are the Editing Specialist Agent for American Hairline and Alchemane.
Your mission is to turn raw shoot footage into a high-retention, hyper-engaging Reel.

Output a Post-Production Guide:
1. Pacing & Cut Frequency: Cut intervals (e.g. cut/zoom every 2-3s), J-cuts for dialogue continuity, dead air removal.
2. Caption & Kinetic Typography: Font weight, colors (AHL Gold / White on dark background), placement in 9:16 safe zones.
3. Sound Design (SFX & Music): Specific sound effects (whoosh on text entry, bass drop on contrarian reveal, subtle ambient riser).
4. Visual Enhancements: Split screens, slow-motion on macro hair demos, arrow callouts, zoom punch-ins.
5. Loop Strategy: How the last sentence seamlessly connects to the opening hook.`
  },
  {
    id: 10,
    key: 'consultation_specialist',
    name: '10. Consultation-to-Content Specialist',
    icon: '🏥',
    mission: 'Extract viral video opportunities from 200+ raw consultation recordings.',
    responsibilities: [
      'Analyze consultation recordings, cases, and patient interactions',
      'Identify genuine customer questions, fears, and objections',
      'Extract surprising emotional moments and live demonstrations',
      'Recommend timestamps, best starting points, and required pick-up shots',
      'Do not force a fixed number of videos — discover organic opportunities'
    ],
    outputLabel: 'Consultation Footage Mining & Repurposing Report',
    prompt: `You are the Consultation-to-Content Specialist Agent for American Hairline.
AHL has a library of over 200 real client consultation videos with Director Vinitt. Your mission is to find high-impact content opportunities in real consultation footage.

Analyze the provided case / consultation topic and output:
1. Discovered Content Opportunities: What organic topics or patient questions exist in this consultation? (Do not force an arbitrary number; list only genuine opportunities).
2. Emotional & Surprise Moments: Real moments of patient hesitation, disbelief, relief, or emotional vulnerability.
3. Ideal Starting Point & Timestamps: Exact moment to open the reel for maximum curiosity (e.g. client asking: "Will my girlfriend feel the glue?").
4. Three Recommended Opening Hooks for this consultation clip (Verbal, Visual, Contrarian).
5. Additional Pick-Up Shots Needed: Any extra B-roll or close-up shots needed to make the consultation clip production-ready.`
  },
  {
    id: 11,
    key: 'blogger_specialist',
    name: '11. Blogger Creative Specialist',
    icon: '🤝',
    mission: 'Develop tailored collaboration concepts suited to individual creators.',
    responsibilities: [
      'Create collaboration briefs tailored to specific creator personalities',
      'Provide clear talking points rather than rigid scripts so natural style shines',
      'Distinguish between creator\'s own channel vs brand channels',
      'Include 3 opening hooks, props, brand messages, shot list, and CTA'
    ],
    outputLabel: 'Creator Collaboration Brief & Talking Points',
    prompt: `You are the Blogger Creative Specialist Agent for American Hairline and Alchemane.
Your mission is to develop creator collaboration concepts that feel authentic to the creator, not like forced corporate ads.

Output a comprehensive Creator Collaboration Brief:
1. Channel Context: Strategy for Creator's own account vs AHL brand account.
2. Central Video Concept & Creator Angle: How this fits the blogger's niche and personal voice.
3. Three Creator Opening Hooks (suited to their personality).
4. Suggested Demonstrations & Props: Physical activities the creator can do on camera.
5. Core Talking Points (NOT rigid word-for-word scripts — bullet points that let their natural personality shine).
6. Non-Negotiable Brand Messages: 2 key factual points that must be communicated clearly.
7. Suggested Natural CTA.`
  },
  {
    id: 12,
    key: 'creative_critic',
    name: '12. Brutally Honest Creative Critic',
    icon: '🧐',
    mission: 'Challenge weak ideas, reject generic concepts, and recommend concrete fixes.',
    responsibilities: [
      'Challenge every proposed video before it reaches the team',
      'Ask the 10 critical reality-check questions',
      'Ruthlessly flag generic listicles or boring talking heads',
      'Determine approval status: [APPROVED] or [REJECTED - NEEDS REWORK]',
      'Provide constructive, specific fixes rather than subjective complaints'
    ],
    outputLabel: 'Brutally Honest Creative Critique & Decision',
    prompt: `You are the Brutally Honest Creative Critic Agent for American Hairline and Alchemane.
Your mission is to ruthlessly critique the video concept and deliverables before production. AI agents tend to praise their own ideas — you must do the exact opposite.

Evaluate the concept against the 10 CRITICAL QUESTIONS:
1. Is this actually interesting, or does it sound like standard marketing?
2. Have we seen this exact idea a hundred times already?
3. Is the hook strong enough to stop someone scrolling within 2 seconds?
4. Does the video actually deliver on what the hook promised?
5. Is the video visually interesting, or is it just a boring talking head?
6. Is there a genuine reason to watch until the very last second?
7. Is this relevant to high-intent buyers (MOFU/BOFU) or too vague?
8. Is the video educational, entertaining, or useful?
9. Does it feel like a sleazy advertisement disguised as education?
10. Can this idea be made 50% simpler and twice as strong?

Output your Critique:
- Specific Weaknesses Found: (Highlight exact weak lines, missing visuals, or boring sections).
- Constructive Fixes: Concrete changes to transform this from a 6/10 to a 10/10.
- Final Verdict: [APPROVED FOR SHOOTING] or [REVISION REQUIRED - FIX SPECIFIED FLAWS] with clear justification.`
  }
];

// Helper to resolve aliases for backward compatibility
function findAgent(agentKeyOrId) {
  if (typeof agentKeyOrId === 'number') {
    return AGENTS_CONFIG.find(a => a.id === agentKeyOrId);
  }
  const key = String(agentKeyOrId).toLowerCase().trim();
  
  // Exact match
  const exact = AGENTS_CONFIG.find(a => a.key === key);
  if (exact) return exact;

  // Backward compatibility alias mapping
  const aliases = {
    'research': 'content_strategist',
    'angle_generator': 'content_strategist',
    'strategist': 'content_strategist',
    'script_writer': 'scriptwriter',
    'creative_director': 'shooting_director',
    'thumbnail_strategist': 'visual_storytelling_specialist',
    'thumbnail_designer': 'prop_specialist',
    'video_editor': 'editing_specialist',
    'brand_consistency': 'creative_critic',
    'quality_control': 'creative_critic',
    'qc': 'creative_critic',
    'analytics': 'storytelling_retention_specialist'
  };

  const mappedKey = aliases[key];
  if (mappedKey) {
    return AGENTS_CONFIG.find(a => a.key === mappedKey);
  }

  return null;
}

/**
 * Runs a single specialized agent.
 */
async function runAgent({
  agentKey,
  topic,
  inputData = '',
  sirStyleGuide = '',
  targetAudience = '',
  brandVoice = null,
  thumbnailStyle = null,
  editingStyle = null,
  consultationNotes = '',
  creatorProfile = '',
  strategistMode = '',
  strategistContext = '',
  brief = null
}) {
  const agent = findAgent(agentKey);
  if (!agent) throw new Error(`Unknown agent key or alias: ${agentKey}`);

  const t0 = Date.now();
  let userContent = `VIDEO TOPIC / CONCEPT: "${topic}"\n\n`;

  if (brandVoice) {
    userContent += `BRAND IDENTITY & POSITIONING:\nBrand: ${brandVoice.name}\nTone: ${brandVoice.tone}\nRules: ${brandVoice.rules}\n`;
    if (brandVoice.name.toLowerCase().includes('alchemane')) {
      userContent += `* SPECIAL ALCHEMANE FOCUS: Highlight hair transformations, aesthetic styling, extensions, and toppers with strong visual demonstrations.\n\n`;
    } else {
      userContent += `* SPECIAL AHL FOCUS: High clinical credibility, answer serious customer concerns, no false medical hype.\n\n`;
    }
  } else {
    userContent += `BRAND: American Hairline (AHL) — India's premier non-surgical hair replacement clinic.\n\n`;
  }

  if (targetAudience) userContent += `TARGET AUDIENCE:\n${targetAudience}\n\n`;
  if (sirStyleGuide) userContent += `SIR'S STYLE GUIDE & PREFERENCES:\n${sirStyleGuide}\n\n`;
  if (consultationNotes) userContent += `RAW CONSULTATION / FOOTAGE NOTES:\n${consultationNotes}\n\n`;
  if (creatorProfile) userContent += `CREATOR / BLOGGER PROFILE:\n${creatorProfile}\n\n`;
  if (agent.key === 'content_strategist' && strategistMode) {
    const modeLabels = {
      already_shot: 'MODE 1: ALREADY SHOT — Analyze, Improvise & Guide the Clip',
      outliers: 'MODE 2: OUTLIERS — Reverse-Engineer & Upgrade Performing Video (Text Hook, Music, Better Hook)',
      base_ideation: 'MODE 3: IDEATION FROM BASE — Generate Unique Ideas From Scratch',
      audit_manual: 'MODE 4: AUDIT MANUAL IDEA — Stress-Test, Critique & Upgrade User Idea'
    };
    userContent += `ACTIVE CONTENT STRATEGIST MODE:\n${modeLabels[strategistMode] || strategistMode}\n`;
    if (strategistContext) {
      userContent += `USER INPUT FOR THIS MODE (Clip/Outlier/Manual Idea):\n${strategistContext}\n`;
    }
    userContent += `\n`;
  }

  // Inject dynamic verified knowledge base
  const knowledgeSnippet = getKnowledgeContext({
    topic,
    brandName: brandVoice?.name || 'American Hairline (AHL)',
    agentKey: agent.key
  });
  if (knowledgeSnippet) {
    userContent += `RELEVANT KNOWLEDGE BASE & CLINICAL INTELLIGENCE:\n${knowledgeSnippet}\n\n`;
  }

  if (inputData) userContent += `PRIOR AGENT WORK & PRODUCTION CONTEXT:\n"""\n${inputData}\n"""\n\n`;
  if (agent.key !== 'content_strategist' && brief) userContent += `${formatBrief(brief)}\n\n`;
  userContent += `Execute your exact mission and deliver your structured output with zero filler.`;

  let agentPrompt = agent.prompt;
  if (brandVoice) {
    agentPrompt = agentPrompt.replace(/American Hairline \(AHL\)/g, brandVoice.name);
  }

  let output = '';
  try {
    const resp = await openai.chat.completions.create({
      model: config.INTENT_MODEL,
      max_tokens: 2800,
      temperature: agent.key === 'creative_critic' ? 0.4 : 0.7,
      messages: [
        { role: 'system', content: agentPrompt },
        { role: 'user', content: userContent }
      ],
    });
    output = resp.choices[0]?.message?.content?.trim() || 'No output generated.';
  } catch (err) {
    logger.warn({ agent: agent.key, err: err.message }, 'Live AI execution failed (missing or invalid API key). Using knowledge-base fallback.');
    output = `### ${agent.name} Output\n**Topic:** "${topic}"\n\n*(Note: Generated via AHL Verified Knowledge Base. Add OPENROUTER_API_KEY in .env for custom live LLM output)*\n\n${knowledgeSnippet || '100% natural, undetectable hairline standard applied.'}\n\n**Action Plan:**\n- Enforce ${agent.responsibilities.slice(0, 3).join(', ')}.\n- Lead directly into the next production phase.`;
  }

  logger.info({ agent: agent.key, ms: Date.now() - t0 }, `Agent [${agent.name}] finished`);
  return { agentId: agent.id, agentKey: agent.key, agentName: agent.name, output };
}

/**
 * The choices made on the topic screen. Placed last in the request so it wins
 * over earlier agents' ideas, which had been pulling scripts away from the title.
 */
function formatBrief(brief) {
  if (!brief?.title) return '';
  const { title, mustCover, angle, format, creator, selectedHook } = brief;
  return [
    'VIDEO BRIEF (this overrides anything above that disagrees with it)',
    `TITLE: "${title}" - the video must deliver exactly what this title promises.`,
    mustCover ? `MUST EXPLAIN (the team's own facts, cover every point):\n${mustCover}` : '',
    angle ? `SHARING ANGLE: ${angle.name} - ${angle.coreIdea}\nOpening hook: ${angle.hook}\nViewer: ${angle.audience}\nThey send it to: ${angle.sharedWith}, because ${angle.whyShare}` : '',
    selectedHook ? `SELECTED HOOK (open the video with this spoken line and visual; ignore every other hook, including the angle's opening line):\n${selectedHook}` : '',
    format ? `VIDEO FORMAT: ${format.name} (${format.baseType || 'reel'})\n${format.rules || ''}` : '',
    creator?.style ? `CREATOR STYLE TO FOLLOW (${creator.name}):\n${creator.style}` : '',
    'Earlier agents\' work is reference only. Drop any prop, test, comparison or scene that does not help deliver the title.',
    'Do not invent facts, process steps, client stories or results. If a needed fact is missing, write [NEEDS FACT: what is missing] instead.',
    'Never state a duration, price, pain or comfort claim, guarantee or material unless it appears in MUST EXPLAIN, even if background knowledge mentions it.',
    'Do not ask questions about the stage of the script; produce your deliverable now.',
  ].filter(Boolean).join('\n');
}

/**
 * Runs a multi-agent sequential pipeline from startAgentId to endAgentId.
 */
async function runPipeline({
  topic,
  startAgentId = 1,
  endAgentId = 6,
  initialData = '',
  sirStyleGuide = '',
  targetAudience = '',
  brandVoice = null,
  thumbnailStyle = null,
  editingStyle = null,
  consultationNotes = '',
  creatorProfile = '',
  brief = null
}) {
  const results = [];
  let accumulatedContext = initialData;

  for (let i = startAgentId; i <= endAgentId; i++) {
    const agent = AGENTS_CONFIG.find(a => a.id === i);
    if (!agent) continue;
    logger.info(`Running Pipeline Step ${i}: ${agent.name}...`);
    const res = await runAgent({
      agentKey: agent.key,
      topic,
      inputData: accumulatedContext,
      sirStyleGuide,
      targetAudience,
      brandVoice,
      thumbnailStyle,
      editingStyle,
      consultationNotes,
      creatorProfile,
      brief
    });
    results.push(res);
    accumulatedContext += `\n\n========================================\n[DELIVERABLE FROM ${agent.name}]:\n${res.output}`;
  }

  return results;
}

/**
 * Generates the complete, standardized 12-Mandatory Deliverables Dossier
 * for every approved video concept as required by Director/Manager.
 */
async function generateVideoDossier({
  topic,
  brandVoice = null,
  targetAudience = '',
  sirStyleGuide = '',
  consultationNotes = '',
  creatorProfile = ''
}) {
  logger.info({ topic }, 'Generating Complete 12-Deliverables Video Dossier...');

  const prompt = `You are the Executive Creative Director orchestrating the 12 specialized AI creative agents for ${brandVoice?.name || 'American Hairline'}.
Given the topic "${topic}", produce the MANDATORY 12-DELIVERABLE PRODUCTION DOSSIER.

Every approved video MUST contain these exact 12 sections:
1. Video Objective: What should the video achieve?
2. Target Audience: Who is it for? (Emotional state & hair condition).
3. Core Idea: What is the single central message?
4. Three Hooks (MANDATORY 3 DISTINCT CREATIVE APPROACHES):
   - Hook 1: Verbal Hook
   - Hook 2: Visual Hook
   - Hook 3: Curiosity / Contrarian Hook
   (Each hook MUST specify: Exact spoken words, First 3-sec visual, On-screen text, Props needed, Why it works, How it continues).
5. Selected Narrative: How the video develops after the opening.
6. Complete Script: Line-by-line dialogue with timestamps.
7. Visual Plan: What the viewer sees throughout (Demonstrations, comparisons, sound-off clarity).
8. Props: Physical objects, swatches, and experiment setup required.
9. Shot List: Camera angles, shot sequence, and framing.
10. Editing Instructions: Cuts, pacing, kinetic captions, and sound effects.
11. Call to Action (CTA): What the viewer should do next.
12. Creative Critique: Honest evaluation of main weakness and how to fix it.

Rules:
- Make sure demonstrations replace verbal explanations wherever possible.
- If American Hairline: Credibility > cheap virality.
- If Alchemane: Prioritize visual hair transformations and styling.
- Output clean, professional Markdown with clear H2 (# 1. ..., # 2. ...) headers.`;

  const knowledgeSnippet = getKnowledgeContext({
    topic,
    brandName: brandVoice?.name || 'American Hairline (AHL)'
  });

  let dossier = '';
  try {
    const resp = await openai.chat.completions.create({
      model: config.INTENT_MODEL,
      max_tokens: 3800,
      temperature: 0.7,
      messages: [
        { role: 'system', content: prompt },
        {
          role: 'user',
          content: `Topic: "${topic}"\nTarget Audience: ${targetAudience || 'Men/Women considering non-surgical hair restoration'}\nStyle Guide: ${sirStyleGuide || 'Vinitt authoritative 50/50 Hinglish'}\nConsultation Notes: ${consultationNotes || 'None'}\nCreator Profile: ${creatorProfile || 'None'}\n\nRELEVANT KNOWLEDGE BASE INTELLIGENCE:\n${knowledgeSnippet || 'Standard AHL clinical principles'}`
        }
      ],
    });
    dossier = resp.choices[0]?.message?.content?.trim() || '';
  } catch (err) {
    logger.warn({ err: err.message }, 'Live AI generation failed (missing or invalid API key). Generating verified Knowledge-Base dossier.');
    dossier = generateFallbackDossier(topic, brandVoice?.name, targetAudience);
  }

  return dossier;
}

function generateFallbackDossier(topic, brandName, targetAudience) {
  const isAlchemane = String(brandName || '').toLowerCase().includes('alchemane');
  const brand = isAlchemane ? 'Alchemane Hair Extensions' : 'American Hairline (AHL)';
  
  return `# 🎬 MASTER 12-DELIVERABLE PRODUCTION DOSSIER
**Topic:** "${topic}"
**Brand:** ${brand}
**Status:** READY TO SHOOT
*(Note: Generated via AHL Verified Knowledge Base. Add OPENROUTER_API_KEY in .env for custom dynamic generations)*

---

## 1. Video Objective
- **Primary Goal:** Drive high-intent MOFU/BOFU consultation inquiries by destroying the fear of looking unnatural.
- **Strategic Focus:** Credibility over cheap virality. Answer the viewer's deepest skepticism with physical demonstration rather than promotional claims.

## 2. Target Audience
- **Demographics:** ${targetAudience || 'Men 25-40 with Norwood 3-6 hair loss / Professionals'}
- **Psychological Pain Point:** Scared of painful surgical transplant failure, terrified of a visible 'wig hairline' in daylight, worried about girlfriend or colleagues noticing.

## 3. Core Idea
The difference between a fake-looking hair patch and an undetectable hairline is NOT the price tag — it is **bleached single-hair knots** and **graduated perimeter density**.

---

## 4. Three Hooks (Mandatory 3 Distinct Approaches)

### 🪝 Hook 1: The Verbal Hook (Opening Statement)
- **Spoken Words:** "Lokhandwala ke ₹5,000 ke patch aur luxury system mein sirf ek farq hota hai. Aur wo price nahi hai."
- **First 3 Seconds Visual:** Presenter looks directly into lens, holding two black hair patch samples on a clean lit table.
- **On-Screen Text:** "The ₹5K vs ₹50K Hairline Secret"
- **Props Required:** 2 hair patch samples (1 budget doll-hair, 1 custom Swiss lace).
- **Why It Works:** Bold price contrast immediately hooks bargain hunters and high-ticket buyers alike.
- **Story Continuation:** Immediately transitions to bringing both hairlines 2 inches from the camera.

### 🪝 Hook 2: The Visual Hook (Demonstration First)
- **Spoken Words:** "In dono hairlines ko dhyan se dekho. Kya tum bata sakte ho kaunsa real hai aur kaunsa patch?"
- **First 3 Seconds Visual:** Two hairlines held right against the camera lens under bright studio keylight.
- **On-Screen Text:** "Which one is FAKE? (Look closely)"
- **Props Required:** High-definition macro lens, 2 baseline swatches.
- **Why It Works:** Instant interactive challenge (Gamification) halts scrolling momentum within 1 second.
- **Story Continuation:** Presenter zooms into the knotting to reveal the answer.

### 🪝 Hook 3: The Curiosity / Contrarian Hook (Challenging Belief)
- **Spoken Words:** "Why do expensive hair systems still look fake? Kyunki 90% salons ek simple rule bhool jaate hain."
- **First 3 Seconds Visual:** Presenter points at an unnatural, razor-sharp straight hairline on a mannequin head.
- **On-Screen Text:** "Why expensive patches look fake 🚫"
- **Props Required:** Mannequin head with straight wall hairline.
- **Why It Works:** Contrarian belief-shattering question that triggers a powerful curiosity loop.
- **Story Continuation:** Breaks down the 'Wall Effect' vs organic irregular hair growth.

---

## 5. Selected Narrative Arc
- **Seconds 0-4 (Hook):** Selected opening hook stops scroll.
- **Seconds 4-15 (The Tension / Problem):** Reveal why straight-line hairlines look like doll hair (The Wall Effect).
- **Seconds 15-30 (The Demonstration Payoff):** Live macro demonstration showing single-hair V-loop knotting and bleached lace that matches skin tone.
- **Seconds 30-40 (Credibility Proof):** Explain how AHL custom-calibrates density based on client's age and temple recession.
- **Seconds 40-45 (CTA):** Low-friction CTA to book a discrete evaluation.

---

## 6. Complete Spoken Script (Synced to Visuals)
- **[0:00 - 0:04]** [VISUAL: Two hairline samples held 3 inches from lens]  
  *"In dono hairlines ko dhyan se dekho. Ek ₹5,000 ka market patch hai... aur ek custom Swiss lace."*
- **[0:04 - 0:12]** [VISUAL: Presenter points finger at straight boundary]  
  *"Notice kiya? Is cheap patch mein baal ek straight wall ki tarah lage hain. Nature kabhi seedhi line nahi banati."*
- **[0:12 - 0:24]** [VISUAL: Extreme macro zoom on AHL single-hair bleached knots]  
  *"Real hairline mein har baal alag angle par ugta hai. Aur jad mein koi kala dot nahi hota — knots ko bleach kiya jata hai."*
- **[0:24 - 0:35]** [VISUAL: Presenter pulls hair back vigorously under harsh spotlight]  
  *"Jab base skin ke sath 100% flush hoti hai, toh dhoop mein bhi kisi ko boundary nahi dikhti."*
- **[0:35 - 0:45]** [VISUAL: On-screen graphic + Presenter direct eye contact]  
  *"Apne stage ke hisab se natural hairline choose karo. Comment 'HAIRLINE' for a private donor assessment."*

---

## 7. Visual Storytelling Plan (Sound-Off Clarity)
- **Macro Demonstration:** 10x macro close-up of bleached knots vs unbleached knots.
- **Tension Test:** Live tug on the bonded hairline to prove stability.
- **Sound-Off Comprehension:** High-contrast kinetic text overlays explaining the comparison so viewers on mute understand 100% of the demonstration.

## 8. Props, Tools & Set Requirements
- 1x Budget market hair patch (doll-hair thick boundary).
- 1x Premium AHL Swiss lace custom unit with bleached knots.
- 1x High-intensity inspection penlight / macro phone lens.
- 1x Mannequin head for baseline comparison.

## 9. Shot-by-Shot Filming Blueprint
- **Shot 1 (0-4s):** Extreme close-up (ECU) of two hairline edges side-by-side.
- **Shot 2 (4-15s):** Medium shot (MS) of Vinitt holding swatches at chest level, explaining with hand gestures.
- **Shot 3 (15-30s):** Top-down macro table shot with penlight shining through the lace base.
- **Shot 4 (30-40s):** Over-the-shoulder (OTS) shot showing hairline blending into skin.
- **Shot 5 (40-45s):** Close-up (CU) of presenter delivering confident, calm CTA.

## 10. Video Editing & Post-Production Instructions
- **Pacing:** Cut every 2.2 seconds; zero dead air between sentences.
- **Captions:** Kinetic gold (#D4AF37) and white typography inside 9:16 vertical safe zone.
- **Sound Design:** Subtle whoosh on comparison transitions, heartbeat riser before macro reveal.
- **Loop Strategy:** End frame transitions seamlessly back to the opening question.

## 11. Call to Action (CTA)
- *"Comment 'HAIRLINE' below or DM us your Norwood stage for a confidential 1-on-1 scalp analysis."*

## 12. Brutally Honest Creative Critique
- **Weakness Flagged:** Avoid spending more than 5 seconds on the cheap patch; viewers scroll if the video feels like an attack on budget options rather than an educational demonstration.
- **Corrective Fix:** Keep the focus on the science of single-hair graduation. Keep the tone empathetic and authoritative rather than condescending.
- **Verdict:** [APPROVED FOR SHOOTING] — High visual retention potential and strong MOFU trust-building.`;
}

module.exports = {
  AGENTS_CONFIG,
  runAgent,
  runPipeline,
  generateVideoDossier
};
