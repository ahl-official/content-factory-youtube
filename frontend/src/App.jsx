import { useState, useRef, useEffect, Fragment } from 'react';
import YoutubeFactory from './youtube/YoutubeFactory';
import MetaAdsFactory from './metaads/MetaAdsFactory';
import AdsScriptFactory from './adsscript/AdsScriptFactory';
import { ShareAngles, ShareScore } from './shareability/SharePanels';
import { chosenAngleText } from './shareability/chosenAngle';
import SirMode from './sir/SirMode';
import ViralScriptBankView from './viralbank/ViralScriptBankView';

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:3000/api');

const STATUS_LABELS = {
  idea: { label: 'Idea', color: '#94a3b8', bg: 'rgba(148,163,184,0.15)' },
  draft: { label: 'In Progress', color: '#818cf8', bg: 'rgba(99,102,241,0.15)' },
  sent_to_sir: { label: 'Waiting for Sir', color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
  sir_responded: { label: "Sir's Opinion In", color: '#10b981', bg: 'rgba(16,185,129,0.15)' },
  script_ready: { label: 'Script Ready ✓', color: '#a78bfa', bg: 'rgba(167,139,250,0.15)' },
  script_approved: { label: 'Script Approved', color: '#34d399', bg: 'rgba(52,211,153,0.15)' },
  hooks_ready: { label: 'Hooks Ready 🪝', color: '#f472b6', bg: 'rgba(244,114,182,0.15)' },
  ready_to_shoot: { label: 'Ready to Shoot 🎬', color: '#fbbf24', bg: 'rgba(251,191,36,0.15)' },
};

const AGENTS_LIST = [
  { id: 1, key: 'content_strategist', name: '1. Content Strategist', icon: '🎯', mission: 'Decide what videos to create and define strategic objectives.', responsibilities: ['Prioritize video ideas', 'Select core angle & format', 'Define target audience', 'Balance credibility vs virality', 'Brand alignment (AHL vs Alchemane)'] },
  { id: 2, key: 'hook_specialist', name: '2. Hook Specialist', icon: '🪝', mission: 'Generate three genuinely different creative hooks (Verbal, Visual, Contrarian).', responsibilities: ['3 distinct approaches (never variations of 1 sentence)', 'Spoken words, 0-3s visual, text-on-screen, props, why it works, continuation', 'Ensure lead-in to same core video'] },
  { id: 3, key: 'storytelling_retention_specialist', name: '3. Storytelling & Retention', icon: '⏳', mission: 'Structure the video narrative and maintain relentless momentum.', responsibilities: ['Structure narrative arc after hook', 'Eliminate dead drop-off zones', 'Build open loops & tension', 'Engineer the payoff moment', 'Non-pushy CTA'] },
  { id: 4, key: 'prop_specialist', name: '4. Prop Specialist', icon: '📦', mission: 'Suggest physical props, experiments, and tangible demonstrations.', responsibilities: ['Recommend physical objects to make hair concepts tangible', 'Live experiments (water test, breathability, pull test)', 'Swatches & base samples', 'Setup instructions for shoot team'] },
  { id: 5, key: 'visual_storytelling_specialist', name: '5. Visual Storytelling', icon: '👁️', mission: 'Make concept visually interesting (Demonstration > Explanation).', responsibilities: ['Demonstrate instead of verbal explaining', 'Side-by-side comparisons & macro close-ups', 'Gradual reveals & experiment arcs', 'Sound-off comprehension (100% clear on mute)'] },
  { id: 6, key: 'scriptwriter', name: '6. Scriptwriter', icon: '📝', mission: 'Write natural, authoritative dialogue that syncs with visuals.', responsibilities: ['Conversational Hinglish/English tone', 'Hemingway Rule (no medical jargon)', 'Staccato 5-7 word sentences', 'Synced with visual plan'] },
  { id: 7, key: 'shooting_director', name: '7. Shooting Director', icon: '🎬', mission: 'Create the shot-by-shot filming plan for the production crew.', responsibilities: ['Shot list (Wide, Medium, Macro Close-Up)', 'Camera angles, movement & lens choice', 'Lighting & set atmosphere', 'On-set filming sequence'] },
  { id: 8, key: 'performance_coach', name: '8. Performance Coach', icon: '🎙️', mission: 'Coach presenter delivery, voice cadence, energy, and body language.', responsibilities: ['Vocal cadence, pitch & strategic pauses', 'Eye contact & conviction cues', 'Hand gestures & holding props at chest level', 'Prevent stiffness & robotic delivery'] },
  { id: 9, key: 'editing_specialist', name: '9. Editing Specialist', icon: '✂️', mission: 'Plan cuts, pacing, kinetic captions, sound design, and retention hacks.', responsibilities: ['Pacing blueprint (cuts every 2-3s)', 'Kinetic caption styling & 9:16 safe zones', 'Sound design (SFX whooshes, risers, drops)', 'Seamless loop transition'] },
  { id: 10, key: 'consultation_specialist', name: '10. Consultation Miner', icon: '🏥', mission: 'Extract viral video opportunities from 200+ raw consultation recordings.', responsibilities: ['Mine patient fears, objections & raw questions', 'Identify surprising emotional moments', 'Exact timestamps for starting hooks', 'Additional pick-up shots needed'] },
  { id: 11, key: 'blogger_specialist', name: '11. Blogger Specialist', icon: '🤝', mission: 'Develop creator collaboration concepts suited to individual creators.', responsibilities: ['Channel context (creator account vs brand account)', 'Natural talking points (no rigid scripts)', '3 creator-tailored opening hooks', 'Demonstrations & brand messages'] },
  { id: 12, key: 'creative_critic', name: '12. Brutally Honest Critic', icon: '🧐', mission: 'Challenge weak ideas, reject generic concepts, and recommend concrete fixes.', responsibilities: ['10 critical reality-check questions', 'Reject generic listicles & talking heads', 'Decision: [APPROVED] or [REVISION REQUIRED]', 'Actionable fixes to turn 6/10 to 10/10'] }
];

// Topic ids must be unique across every browser, because saves match sheet rows
// by id. The old counter started at 1 in each browser and reused ids.
// Text, not a number: Sheets rounds and reformats long numbers (1.79363E+15).
function newTopicId() {
  return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function createTopic(title, targetAudienceId = null, brandVoiceId = null) {
  return {
    id: newTopicId(),
    title,
    chatHistory: [], // Empty initially until angle is chosen
    suggestedAngles: [], // Populated by AI
    sirFeedback: '',
    audioFile: null,
    scriptVersions: [],
    agentOutputs: {}, // Populated by the 12 specialized agents
    status: 'draft',
    creatorId: null,
    targetAudienceId: targetAudienceId,
    brandVoiceId: brandVoiceId,
    hooks: [], // Generated hooks
    selectedHook: null, // Final approved hook
  };
}

// Dropdowns hand back ids as text, while ids loaded from the sheet can be numbers
// (1) or text ('story-about-me'), so lookups compare them as text.
const sameId = (a, b) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);

// Reel DB sync: the app keeps a snapshot of what the sheet holds and sends only
// the difference to /api/db/patch. Sending everything no longer fits in
// Vercel's 4.5 MB request limit.
const DB_ARRAY_KEYS = ['topics', 'creatorReferences', 'targetAudiences', 'hookLibrary', 'brandVoices', 'thumbnailStyles', 'editingStyles', 'videoFormats', 'viralScripts'];
const DB_SETTING_KEYS = ['sirStyleGuide', 'activeCreatorId', 'activeAudienceId', 'activeBrandVoiceId', 'activeThumbnailStyleId', 'activeEditingStyleId'];

function snapshotDb(db) {
  const snap = {};
  DB_ARRAY_KEYS.forEach(k => { snap[k] = new Map((db[k] || []).map(item => [String(item.id), JSON.stringify(item)])); });
  DB_SETTING_KEYS.forEach(k => { snap[k] = JSON.stringify(db[k] || ''); });
  return snap;
}

// Returns null when nothing changed.
function diffDb(saved, db) {
  const upserts = {}, deletes = {}, settings = {};
  DB_ARRAY_KEYS.forEach(k => {
    const list = db[k] || [];
    const before = saved[k];
    const changed = list.filter(item => before.get(String(item.id)) !== JSON.stringify(item));
    if (changed.length > 0) upserts[k] = changed;
    // Anti-wipe, as in /api/db/save: an empty list never deletes the whole sheet.
    if (list.length === 0) return;
    const ids = new Set(list.map(item => String(item.id)));
    const removed = [...before.keys()].filter(id => !ids.has(id));
    if (removed.length > 0) deletes[k] = removed;
  });
  DB_SETTING_KEYS.forEach(k => {
    if (saved[k] !== JSON.stringify(db[k] || '')) settings[k] = db[k] || '';
  });
  const empty = [upserts, deletes, settings].every(o => Object.keys(o).length === 0);
  return empty ? null : { upserts, deletes, settings };
}

// Default audience segments the Ads Script Writer engine expects to exist in the
// shared targetAudiences list. Seeded once, by name, if missing — never duplicated.
//
// IDs are fixed slugs, not generated (e.g. Date.now()), on purpose: the Reel Factory
// autosave to Google Sheets only fires while engineMode === 'reels' (see the DB-sync
// effect below), so a user who opens the app straight into the Ads Script Writer may
// never actually persist this seed. If the ID were regenerated per session, every
// reload would silently orphan the audienceId already saved on Mongo ad script
// projects. A fixed slug means re-seeding is idempotent even when the write never
// makes it to Sheets.
const ADS_SCRIPT_DEFAULT_AUDIENCES = [
  {
    id: 'ads-default-clip-on',
    name: 'Clip-on',
    notes: 'Wants instant density with zero commitment — no surgery, no shaving, removable same day. Skeptical it will look fake or slip. Cares about tactile realism and how quickly it can be put on/taken off.'
  },
  {
    id: 'ads-default-customised-hair-system',
    name: 'Customised hair system',
    notes: 'Wants a solution built for their exact face shape, hair texture, and density needs, not an off-the-shelf product. Has likely tried a generic system before and been burned by a bad match. Responds to craftsmanship and precision, not price.'
  },
  {
    id: 'ads-default-toppers',
    name: 'Toppers',
    notes: 'Dealing with crown/top thinning specifically, not full baldness. Wants to blend a topper seamlessly into their own remaining hair. Fears visible edges, mismatched color, or an "obvious wig" look at the hairline.'
  },
  {
    id: 'ads-default-permanent-extensions',
    name: 'Permanent Extensions',
    notes: 'Ready for a high-commitment, low-maintenance solution — wants to forget it is even there. Values durability and realism over cost. Concerned about upkeep, attachment method, and how it holds up to daily life (gym, swimming, sleep).'
  }
];

const ADS_SCRIPT_SEED_FLAG = 'ahl_ads_script_defaults_seeded';

function seedAdsScriptAudiences(existingAudiences) {
  const existing = Array.isArray(existingAudiences) ? existingAudiences : [];

  // Seed at most once per browser, ever — not on every load. Checking "is this name
  // missing" on every load can't distinguish "never created" from "user deliberately
  // deleted it," so re-seeding unconditionally would silently undo a deletion forever
  // and re-fire the Sheets autosave write this Mongo-backed engine exists to reduce.
  // Once any client successfully seeds a name into Sheets, every other client finds it
  // already present and just marks itself seeded without writing anything.
  try {
    if (localStorage.getItem(ADS_SCRIPT_SEED_FLAG) === 'true') return existing;
  } catch (e) { /* localStorage unavailable — fall through and seed this session only */ }

  const existingNames = new Set(existing.map(a => (a.name || '').trim().toLowerCase()));
  const missing = ADS_SCRIPT_DEFAULT_AUDIENCES.filter(a => !existingNames.has(a.name.toLowerCase()));

  try { localStorage.setItem(ADS_SCRIPT_SEED_FLAG, 'true'); } catch (e) { /* best effort */ }

  return missing.length > 0 ? [...existing, ...missing] : existing;
}

/* ═══════════════════════════════════════════════
   MAIN APP
═══════════════════════════════════════════════ */
function App() {
  const [engineMode, setEngineMode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('mode') === 'sir' ? 'sir' : 'reels';
    } catch {
      return 'reels';
    }
  });
  const [view, setView] = useState('board');
  const [isLoadingDB, setIsLoadingDB] = useState(true);
  const [dbLoadSuccess, setDbLoadSuccess] = useState(false);
  const [dbError, setDbError] = useState('');

  // State initialization (defaults)
  const [topics, setTopics] = useState([]);
  const [activeTopic, setActiveTopic] = useState(null);
  const [ideas, setIdeas] = useState([]);
  const [isGeneratingIdeas, setIsGeneratingIdeas] = useState(false);
  const [customTopic, setCustomTopic] = useState('');
  const [error, setError] = useState('');

  const [sirStyleGuide, setSirStyleGuide] = useState('');
  const [learnNotification, setLearnNotification] = useState(null);

  const [creatorReferences, setCreatorReferences] = useState([]);
  const [targetAudiences, setTargetAudiences] = useState([]);
  const [hookLibrary, setHookLibrary] = useState([]);
  const [viralScripts, setViralScripts] = useState([]);
  const [brandVoices, setBrandVoices] = useState([]);
  const [thumbnailStyles, setThumbnailStyles] = useState([]);
  const [editingStyles, setEditingStyles] = useState([]);
  const [videoFormats, setVideoFormats] = useState([]);

  const [activeCreatorId, setActiveCreatorId] = useState(null);
  const [activeAudienceId, setActiveAudienceId] = useState(null);
  const [activeBrandVoiceId, setActiveBrandVoiceId] = useState(null);
  const [activeThumbnailStyleId, setActiveThumbnailStyleId] = useState(null);
  const [activeEditingStyleId, setActiveEditingStyleId] = useState(null);

  const lastSavedDbRef = useRef(null); // snapshot of what the sheet holds
  const latestDbRef = useRef(null);
  const saveQueueRef = useRef(Promise.resolve());
  const saveRetryRef = useRef(null);

  // 0. OAuth Callback Intercept
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const returnEngine = localStorage.getItem('oauth_return_engine');

    if (code) {
      if (returnEngine === 'youtube') setEngineMode('youtube'); // Ensure we stay in YouTube mode natively

      fetch(`${API_URL}/yt/oauth/exchange`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code, redirectUri: window.location.origin })
      }).then(res => res.json()).then(data => {
        if (data.success) {
          alert('Successfully connected YouTube Analytics. You can now use Agent 15.');
          const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
          window.history.replaceState({ path: newUrl }, '', newUrl); // Wipe code securely
          window.dispatchEvent(new Event('youtube_oauth_success')); // Notify children
          localStorage.removeItem('oauth_return_engine');
        } else {
          alert('Failed to connect YouTube Analytics: ' + data.error);
        }
      }).catch(e => console.error("OAuth Exchange Error", e));
    }
  }, []);

  // 1. Initial Load from Google Sheets DB
  useEffect(() => {
    fetch(`${API_URL}/db/load`)
      .then(res => {
        if (!res.ok) throw new Error("DB response not ok");
        return res.json();
      })
      .then(data => {
        lastSavedDbRef.current = snapshotDb(data);
        if (data.topics) setTopics(data.topics);
        if (data.sirStyleGuide) setSirStyleGuide(data.sirStyleGuide);
        if (data.creatorReferences) setCreatorReferences(data.creatorReferences);
        setTargetAudiences(seedAdsScriptAudiences(data.targetAudiences || []));
        if (data.hookLibrary) setHookLibrary(data.hookLibrary);
        if (data.viralScripts) setViralScripts(data.viralScripts);

        if (data.brandVoices && data.brandVoices.length > 0) {
          setBrandVoices(data.brandVoices);
        } else {
          // Pre-fill American Hairline if empty
          setBrandVoices([{
            id: 1, name: 'American Hairline (AHL)', tone: 'Premium clinical positioning',
            rules: 'Must be empathetic, authoritative, and non-salesy. Do not make false medical promises. Focus on world-class non-surgical hair restoration.'
          }]);
        }
        if (data.thumbnailStyles && data.thumbnailStyles.length > 0) {
          setThumbnailStyles(data.thumbnailStyles);
        } else {
          setThumbnailStyles([{
            id: 1, name: 'AHL Default Thumbnail',
            rules: '1. Visual Concept & Frame Selection (what exact moment from the video is frozen)\n2. Emotion to Trigger (curiosity, shock, relief, empathy)\n3. Big Bold Text Overlay (3-4 words max, contrasting with the spoken hook)\n4. A/B Testing rationale'
          }]);
        }

        if (data.editingStyles && data.editingStyles.length > 0) {
          setEditingStyles(data.editingStyles);
        } else {
          setEditingStyles([{
            id: 1, name: 'AHL Fast Paced Retention',
            rules: '1. Pacing & Cut Rules (remove all dead air, J-cuts and L-cuts, jump cuts every 2.5-3 seconds)\n2. Visual Graphics & Zooms (subtle punch-ins on key words, kinetic typography for captions)\n3. SFX & Sound Design (subtle whooshes, risers, heartbeat audio during reveals)\n4. Platform Optimization (9:16 vertical safe zones, loop transition at the end)'
          }]);
        }

        if (data.videoFormats && data.videoFormats.length > 0) {
          setVideoFormats(data.videoFormats);
        } else {
          setVideoFormats([{
            id: 1, name: 'Educational Reels', baseType: 'reel', rules: 'Focus heavily on teaching the audience something new. Break down complex medical/hair replacement concepts into simple, easily understandable analogies. Never sound like a textbook; sound like a trusted expert explaining it to a friend.'
          }]);
        }

        if (data.activeCreatorId !== undefined) setActiveCreatorId(data.activeCreatorId);
        if (data.activeAudienceId !== undefined) setActiveAudienceId(data.activeAudienceId);
        if (data.activeBrandVoiceId !== undefined) setActiveBrandVoiceId(data.activeBrandVoiceId || 1);
        if (data.activeThumbnailStyleId !== undefined) setActiveThumbnailStyleId(data.activeThumbnailStyleId || 1);
        if (data.activeEditingStyleId !== undefined) setActiveEditingStyleId(data.activeEditingStyleId || 1);

        setDbLoadSuccess(true);
      })
      .catch(e => {
        console.error("DB Load Error:", e);
        setDbError("Failed to connect to Google Sheets Database. Your data will not be saved to prevent overwriting.");
      })
      .finally(() => setIsLoadingDB(false));
  }, []);

  // Saves run one at a time and always diff the latest state, so a retry can
  // never send older values over newer ones.
  const queueDbSave = () => {
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      const db = latestDbRef.current;
      const patch = db && lastSavedDbRef.current && diffDb(lastSavedDbRef.current, db);
      if (!patch) return;
      clearTimeout(saveRetryRef.current);
      try {
        const res = await fetch(`${API_URL}/db/patch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch)
        });
        if (!res.ok) throw new Error(`Save failed (${res.status})`);
        lastSavedDbRef.current = snapshotDb(db);
      } catch (e) {
        console.error("DB Sync Error:", e);
        saveRetryRef.current = setTimeout(queueDbSave, 10000);
      }
    });
  };

  // 2. Sync to DB whenever core state changes
  useEffect(() => {
    if (isLoadingDB || !dbLoadSuccess || engineMode !== 'reels') return; // Don't overwrite DB during initial load, failure, or if we are actively operating locally inside the youtube engine

    latestDbRef.current = {
      topics,
      sirStyleGuide,
      creatorReferences,
      targetAudiences,
      hookLibrary,
      brandVoices,
      thumbnailStyles,
      editingStyles,
      videoFormats,
      viralScripts,
      activeCreatorId,
      activeAudienceId,
      activeBrandVoiceId,
      activeThumbnailStyleId,
      activeEditingStyleId
    };

    const saveTimeout = setTimeout(queueDbSave, 1500); // Debounce to prevent race condition row-duplication on G-Sheets

    return () => clearTimeout(saveTimeout);
  }, [topics, sirStyleGuide, creatorReferences, targetAudiences, hookLibrary, brandVoices, thumbnailStyles, editingStyles, videoFormats, viralScripts, activeCreatorId, activeAudienceId, activeBrandVoiceId, activeThumbnailStyleId, activeEditingStyleId, isLoadingDB]);

  // Called every time Sir gives feedback on anything
  const learnFromFeedback = async ({ sirFeedback, scriptBefore, topic }) => {
    if (!sirFeedback?.trim()) return;
    try {
      const res = await fetch(`${API_URL}/learn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentStyleGuide: sirStyleGuide, sirFeedback, scriptBefore, topic }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.isNewRule && data.updatedGuide) {
        setSirStyleGuide(data.updatedGuide);
        // Show notification briefly
        setLearnNotification(data.newPoint);
        setTimeout(() => setLearnNotification(null), 5000);
      }
    } catch { /* silent — learning is background, never block the user */ }
  };

  const updateTopic = (id, patch) =>
    setTopics(prev => prev.map(t => (t.id === id ? { ...t, ...patch } : t)));

  const openTopic = (id) => { setActiveTopic(id); setView('topic'); };

  const addTopic = (title, targetAudienceId = null) => {
    const t = createTopic(title, targetAudienceId, activeBrandVoiceId);
    setTopics(prev => [...prev, t]);
    setActiveTopic(t.id);
    setView('topic');
  };

  const generateIdeas = async () => {
    setIsGeneratingIdeas(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/ideas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      setIdeas(Array.isArray(data.ideas) ? data.ideas : []);
    } catch (e) {
      setError('Failed to generate ideas: ' + e.message);
    } finally {
      setIsGeneratingIdeas(false);
    }
  };

  const currentTopic = topics.find(t => sameId(t.id, activeTopic));

  if (isLoadingDB) {
    return (
      <div className="app-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <div className="loader" style={{ width: '40px', height: '40px', marginBottom: '1rem' }} />
        <h2>Syncing with Database...</h2>
      </div>
    );
  }

  if (dbError) {
    return (
      <div className="app-container" style={{ textAlign: 'center', paddingTop: '10vh' }}>
        <h2>⚠️ {dbError}</h2>
        <p>Please check your backend logs for Google Sheets connection issues.</p>
        <button className="btn" onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  const handleSirSyncTopic = ({ topicId, title, chatHistory, sirFeedback, newScript, status }) => {
    if (topicId) {
      setTopics(prev => prev.map(t => {
        if (t.id !== topicId) return t;
        const nextVersions = newScript
          ? [...(t.scriptVersions || []), { version: (t.scriptVersions?.length || 0) + 1, script: newScript, note: 'Generated in Sir Mode', timestamp: new Date().toISOString() }]
          : t.scriptVersions;
        return {
          ...t,
          title: title || t.title,
          chatHistory: chatHistory || t.chatHistory,
          sirFeedback: sirFeedback !== undefined ? sirFeedback : t.sirFeedback,
          scriptVersions: nextVersions,
          status: status || t.status,
        };
      }));
      return topicId;
    }

    const newTopic = createTopic(title || 'Sir Idea', activeAudienceId, activeBrandVoiceId);
    newTopic.chatHistory = chatHistory || [];
    newTopic.sirFeedback = sirFeedback || '';
    newTopic.status = status || 'sir_responded';
    if (newScript) {
      newTopic.scriptVersions = [{ version: 1, script: newScript, note: 'Generated in Sir Mode', timestamp: new Date().toISOString() }];
    }
    setTopics(prev => [...prev, newTopic]);
    return newTopic.id;
  };

  if (engineMode === 'sir') {
    const activeBV = brandVoices.find(b => b.id === activeBrandVoiceId) || brandVoices[0];
    const activeAud = targetAudiences.find(a => a.id === activeAudienceId) || null;
    return (
      <div className="app-container" style={{ paddingTop: '1rem' }}>
        <SirMode
          apiUrl={API_URL}
          topics={topics}
          onSyncTopic={handleSirSyncTopic}
          sirStyleGuide={sirStyleGuide}
          activeBrandVoice={activeBV}
          activeAudience={activeAud}
          onExitSirMode={() => setEngineMode('reels')}
        />
      </div>
    );
  }

  return (
    <div className="app-container">
      <header className="header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="title">Viral Script Engine</h1>
          <p className="subtitle">American Hairline · Multi-Topic Pipeline</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', background: 'rgba(255,255,255,0.05)', padding: '0.3rem', borderRadius: '12px', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 1rem', background: 'linear-gradient(135deg, rgba(99,102,241,0.25), rgba(139,92,246,0.25))', borderColor: 'rgba(139,92,246,0.5)' }} onClick={() => setEngineMode('sir')}>🎙️ Sir Mode</button>
          <button className={`btn ${engineMode === 'reels' ? '' : 'btn-secondary'}`} style={{ padding: '0.5rem 1rem' }} onClick={() => setEngineMode('reels')}>🎬 Reel Engine</button>
          <button className={`btn ${engineMode === 'youtube' ? '' : 'btn-secondary'}`} style={{ padding: '0.5rem 1rem' }} onClick={() => setEngineMode('youtube')}>📺 YouTube Engine</button>
          <button className={`btn ${engineMode === 'adsscript' ? '' : 'btn-secondary'}`} style={{ padding: '0.5rem 1rem' }} onClick={() => setEngineMode('adsscript')}>📢 Ads Script Writer</button>
          <button className={`btn ${engineMode === 'metaads' ? '' : 'btn-secondary'}`} style={{ padding: '0.5rem 1rem' }} onClick={() => setEngineMode('metaads')}>🎯 Meta Ads Agent</button>
        </div>
      </header>

      {engineMode === 'reels' ? (
        <>
          {/* ── Global Nav ── */}
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginBottom: '2rem', flexWrap: 'wrap' }}>
            <button className={`btn ${view === 'board' ? '' : 'btn-secondary'}`} onClick={() => setView('board')}>
              📋 Board {topics.length > 0 && `(${topics.length})`}
            </button>
            <button className={`btn ${view === 'ideas' ? '' : 'btn-secondary'}`} onClick={() => setView('ideas')}>
              ⚡ New Ideas
            </button>
            <button className={`btn ${view === 'guide' ? '' : 'btn-secondary'}`} onClick={() => setView('guide')}
              style={{ position: 'relative' }}>
              🧠 Sir's Style Guide {sirStyleGuide ? '●' : ''}
            </button>
            <button className={`btn ${view === 'creators' ? '' : 'btn-secondary'}`} onClick={() => setView('creators')}>
              🎬 Creator Playbook {activeCreatorId ? '●' : ''}
            </button>
            <button className={`btn ${view === 'audiences' ? '' : 'btn-secondary'}`} onClick={() => setView('audiences')}>
              🎯 Target Audience {activeAudienceId ? '●' : ''}
            </button>
            <button className={`btn ${view === 'brands' ? '' : 'btn-secondary'}`} onClick={() => setView('brands')}>
              👑 Brand Voices {activeBrandVoiceId ? '●' : ''}
            </button>
            <button className={`btn ${view === 'thumbnails' ? '' : 'btn-secondary'}`} onClick={() => setView('thumbnails')}>
              🖼️ Thumbnail Styles {activeThumbnailStyleId ? '●' : ''}
            </button>
            <button className={`btn ${view === 'editing' ? '' : 'btn-secondary'}`} onClick={() => setView('editing')}>
              ✂️ Editing Styles {activeEditingStyleId ? '●' : ''}
            </button>
            <button className={`btn ${view === 'formats' ? '' : 'btn-secondary'}`} onClick={() => setView('formats')}>
              🎬 Video Formats
            </button>
            <button className={`btn ${view === 'hooks' ? '' : 'btn-secondary'}`} onClick={() => setView('hooks')}>
              🪝 Hook Library
            </button>
            <button className={`btn ${view === 'viralbank' ? '' : 'btn-secondary'}`} onClick={() => setView('viralbank')}>
              📚 Viral Script Bank {viralScripts.length > 0 && `(${viralScripts.length})`}
            </button>
            <button className={`btn ${view === 'strategist' ? '' : 'btn-secondary'}`} onClick={() => setView('strategist')}>
              🎯 Content Strategist
            </button>
            {currentTopic && (
              <button className={`btn ${view === 'topic' ? '' : 'btn-secondary'}`} onClick={() => setView('topic')}>
                ✏️ {currentTopic.title.slice(0, 28)}{currentTopic.title.length > 28 ? '…' : ''}
              </button>
            )}
          </div>

          {/* ── Learn Notification Toast ── */}
          {learnNotification && (
            <div style={{
              background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.4)',
              borderRadius: '12px', padding: '0.9rem 1.2rem', marginBottom: '1.5rem',
              color: '#6ee7b7', display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
              animation: 'fadeInDown 0.4s ease-out',
            }}>
              <span style={{ fontSize: '1.2rem' }}>🧠</span>
              <div>
                <strong>Style Guide Updated!</strong><br />
                <span style={{ fontSize: '0.9rem' }}>New rule learned: {learnNotification}</span>
              </div>
            </div>
          )}

          {/* ── Error Banner ── */}
          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.4)',
              borderRadius: '12px', padding: '0.9rem 1.2rem', marginBottom: '1.5rem',
              color: '#fca5a5', display: 'flex', justifyContent: 'space-between',
            }}>
              <span>⚠️ {error}</span>
              <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer', fontSize: '1.2rem' }}>×</button>
            </div>
          )}

          {view === 'board' && <BoardView topics={topics} setTopics={setTopics} onOpen={openTopic} onNew={() => setView('ideas')} updateTopic={updateTopic} setError={setError} />}
          {view === 'ideas' && <IdeasView ideas={ideas} isGenerating={isGeneratingIdeas} onGenerate={generateIdeas} onSelect={addTopic} customTopic={customTopic} setCustomTopic={setCustomTopic} targetAudiences={targetAudiences} brandVoices={brandVoices} setIdeas={setIdeas} />}
          {view === 'guide' && <StyleGuideView guide={sirStyleGuide} onUpdate={setSirStyleGuide} />}
          {view === 'creators' && <CreatorPlaybookView creatorReferences={creatorReferences} setCreatorReferences={setCreatorReferences} activeCreatorId={activeCreatorId} setActiveCreatorId={setActiveCreatorId} />}
          {view === 'audiences' && <TargetAudienceView targetAudiences={targetAudiences} setTargetAudiences={setTargetAudiences} activeAudienceId={activeAudienceId} setActiveAudienceId={setActiveAudienceId} />}
          {view === 'brands' && <BrandVoicesView brandVoices={brandVoices} setBrandVoices={setBrandVoices} activeBrandVoiceId={activeBrandVoiceId} setActiveBrandVoiceId={setActiveBrandVoiceId} />}
          {view === 'thumbnails' && <ThumbnailStylesView thumbnailStyles={thumbnailStyles} setThumbnailStyles={setThumbnailStyles} activeThumbnailStyleId={activeThumbnailStyleId} setActiveThumbnailStyleId={setActiveThumbnailStyleId} />}
          {view === 'editing' && <EditingStylesView editingStyles={editingStyles} setEditingStyles={setEditingStyles} activeEditingStyleId={activeEditingStyleId} setActiveEditingStyleId={setActiveEditingStyleId} />}
          {view === 'formats' && <VideoFormatsView videoFormats={videoFormats} setVideoFormats={setVideoFormats} />}
          {view === 'hooks' && <HookLibraryView hookLibrary={hookLibrary} setHookLibrary={setHookLibrary} />}
          {view === 'viralbank' && <ViralScriptBankView viralScripts={viralScripts} setViralScripts={setViralScripts} />}
          {view === 'strategist' && <ContentStrategistView setError={setError} />}
          {view === 'topic' && currentTopic && <TopicDetail topic={currentTopic} updateTopic={updateTopic} onBack={() => setView('board')} setError={setError} sirStyleGuide={sirStyleGuide} learnFromFeedback={learnFromFeedback} creatorReferences={creatorReferences} targetAudiences={targetAudiences} brandVoices={brandVoices} thumbnailStyles={thumbnailStyles} editingStyles={editingStyles} hookLibrary={hookLibrary} videoFormats={videoFormats} activeCreatorId={activeCreatorId} activeAudienceId={activeAudienceId} />}
        </>
      ) : engineMode === 'youtube' ? (
        <YoutubeFactory
          activeAudience={targetAudiences.find(a => sameId(a.id, activeAudienceId))}
          activeBrandVoice={brandVoices.find(b => sameId(b.id, activeBrandVoiceId))}
          activeEditingStyle={editingStyles.find(e => sameId(e.id, activeEditingStyleId))}
          activeThumbnailStyle={thumbnailStyles.find(t => sameId(t.id, activeThumbnailStyleId))}
          activeCreator={creatorReferences.find(c => sameId(c.id, activeCreatorId))}
          sirStyleGuide={sirStyleGuide}
        />
      ) : engineMode === 'adsscript' ? (
        <AdsScriptFactory
          activeAudience={targetAudiences.find(a => sameId(a.id, activeAudienceId))}
          targetAudiences={targetAudiences}
          sirStyleGuide={sirStyleGuide}
        />
      ) : (
        <MetaAdsFactory />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   CONTENT STRATEGIST KNOWLEDGE VIEW
═══════════════════════════════════════════════ */
function ContentStrategistView({ setError }) {
  const [items, setItems] = useState([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/knowledge/steps?agentKey=content_strategist`)
      .then(r => r.json())
      .then(d => {
        if (d && Array.isArray(d.knowledge)) setItems(d.knowledge);
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!content.trim()) return;
    setIsSaving(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/knowledge/steps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentKey: 'content_strategist',
          id: editingId,
          title: title.trim() || 'Strategy Rule',
          content: content.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save Content Strategist knowledge');
      if (Array.isArray(data.items)) setItems(data.items);
      setIsAdding(false);
      setEditingId(null);
      setTitle('');
      setContent('');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (item) => {
    setTitle(item.title || '');
    setContent(item.content || '');
    setEditingId(item.id);
    setIsAdding(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this Content Strategist knowledge?')) return;
    setError('');
    try {
      const res = await fetch(`${API_URL}/knowledge/steps/content_strategist/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete Content Strategist knowledge');
      if (Array.isArray(data.items)) setItems(data.items);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>🎯 Content Strategist Knowledge</h2>
          <p className="subtitle">Add strategic rules, positioning guidelines, intention frameworks, and brand-specific principles for the Content Strategist agent.</p>
        </div>
        <button className="btn" onClick={() => { setIsAdding(!isAdding); if (isAdding) { setEditingId(null); setTitle(''); setContent(''); } }}>
          {isAdding ? 'Cancel' : '+ Add Strategy Knowledge'}
        </button>
      </div>

      <div style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#c7d2fe', lineHeight: 1.6 }}>
        <strong>How to use this:</strong> Any knowledge you add here is saved to the backend and automatically injected into the <strong>1. Content Strategist</strong> agent whenever you run it or run the 12-Agent Pipeline.
      </div>

      {isAdding && (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Strategy Knowledge' : 'Add New Strategy Knowledge'}</h3>
          <input
            type="text"
            className="input-field"
            placeholder="Title / Rule Name (e.g. Credibility > Cheap Virality)"
            value={title}
            onChange={e => setTitle(e.target.value)}
            style={{ marginBottom: '1rem' }}
          />
          <textarea
            className="input-field"
            placeholder="Write the Content Strategist rule, framework, or guideline..."
            value={content}
            onChange={e => setContent(e.target.value)}
            style={{ minHeight: '140px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={isSaving || !content.trim()}>
            {isSaving ? 'Saving...' : (editingId ? 'Update Strategy Knowledge' : 'Save Strategy Knowledge')}
          </button>
        </div>
      )}

      {items.length === 0 && !isAdding ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No Content Strategist knowledge added yet. Click "+ Add Strategy Knowledge" to start.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {items.map(item => (
            <div key={item.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '0.6rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#e2e8f0' }}>{item.title || 'Strategy Rule'}</h3>
                <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                  <button className="btn btn-secondary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }} onClick={() => handleEdit(item)}>✏️ Edit</button>
                  <button className="btn btn-secondary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem', color: '#f87171' }} onClick={() => handleDelete(item.id)}>🗑️ Delete</button>
                </div>
              </div>
              <p style={{ margin: 0, color: '#cbd5e1', whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: '0.9rem' }}>{item.content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   BOARD VIEW
═══════════════════════════════════════════════ */
function BoardView({ topics, setTopics, onOpen, onNew, updateTopic, setError }) {
  if (topics.length === 0) {
    return (
      <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
        <p style={{ fontSize: '3rem', marginBottom: '1rem' }}>📭</p>
        <h2 style={{ marginBottom: '0.5rem' }}>No topics yet</h2>
        <p className="subtitle" style={{ marginBottom: '2rem' }}>Generate ideas or add a custom topic.</p>
        <button className="btn" onClick={onNew}>⚡ Generate Ideas</button>
      </div>
    );
  }
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2>Topic Pipeline</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={() => {
            if (window.confirm('Clear ALL topics and scripts? This cannot be undone.')) {
              setTopics([]);
            }
          }} style={{ padding: '0.6rem 1.2rem', fontSize: '0.9rem', color: '#f87171', borderColor: 'rgba(248,113,113,0.3)' }}>
            🗑 Clear All
          </button>
          <button className="btn" onClick={onNew} style={{ padding: '0.6rem 1.2rem', fontSize: '0.9rem' }}>+ New Topic</button>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '1.2rem' }}>
        {topics.map(topic => (
          <TopicCard
            key={topic.id}
            topic={topic}
            onOpen={() => onOpen(topic.id)}
            updateTopic={updateTopic}
            setError={setError}
            onDelete={() => {
              if (window.confirm('Delete this topic? This cannot be undone.')) {
                setTopics(topics.filter(t => t.id !== topic.id));
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   TOPIC CARD  (board)
═══════════════════════════════════════════════ */
function TopicCard({ topic, onOpen, updateTopic, setError, onDelete }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const s = STATUS_LABELS[topic.status] || STATUS_LABELS['idea'];
  const latestScript = topic.scriptVersions.at(-1)?.script || '';
  const versionCount = topic.scriptVersions.length;

  const markSentToSir = () => {
    const discussion = topic.chatHistory.map(m => `${m.role === 'user' ? 'WRITER' : 'AI'}: ${m.content}`).join('\n\n');
    const brief = `📌 TOPIC: ${topic.title}\n\n💬 DISCUSSION:\n${discussion}\n\n---\nSir, please share your thoughts on this angle.`;
    navigator.clipboard.writeText(brief).then(() => {
      updateTopic(topic.id, { status: 'sent_to_sir' });
      alert('Brief copied! Paste it in WhatsApp for Sir.');
    });
  };

  const generateScript = async () => {
    setIsGenerating(true);
    setError('');
    try {
      const context = topic.chatHistory.map(m => `${m.role === 'user' ? 'WRITER' : 'AI'}: ${m.content}`).join('\n');
      const res = await fetch(`${API_URL}/generate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.title, context, transcript: topic.sirFeedback }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.script) {
        updateTopic(topic.id, {
          scriptVersions: [{ version: 1, script: data.script, feedback: topic.sirFeedback }],
          status: 'script_ready',
        });
        onOpen();
      }
    } catch (e) { setError('Script generation failed: ' + e.message); }
    finally { setIsGenerating(false); }
  };

  return (
    <div className="glass-panel" style={{ padding: '1.5rem', margin: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
        <span style={{ background: s.bg, color: s.color, border: `1px solid ${s.color}40`, borderRadius: '20px', padding: '0.2rem 0.7rem', fontSize: '0.75rem', fontWeight: 600 }}>
          {s.label}
        </span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={onDelete} style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem', color: '#f87171', borderColor: 'rgba(248,113,113,0.3)', background: 'transparent' }} title="Delete Topic">🗑️</button>
          <button className="btn btn-secondary" onClick={onOpen} style={{ padding: '0.3rem 0.8rem', fontSize: '0.8rem' }}>Open</button>
        </div>
      </div>
      <h3 style={{ fontSize: '1rem', lineHeight: 1.4, marginBottom: '1rem', fontFamily: 'Inter, sans-serif' }}>{topic.title}</h3>

      {topic.sirFeedback && typeof topic.sirFeedback === 'string' && (
        <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: '8px', padding: '0.6rem 0.9rem', marginBottom: '1rem', fontSize: '0.82rem', color: '#6ee7b7', lineHeight: 1.4 }}>
          🎙️ Sir: "{topic.sirFeedback.slice(0, 100)}{topic.sirFeedback.length > 100 ? '…' : ''}"
        </div>
      )}

      {latestScript && (
        <div style={{ background: 'rgba(167,139,250,0.08)', border: '1px solid rgba(167,139,250,0.2)', borderRadius: '8px', padding: '0.6rem 0.9rem', marginBottom: '1rem', fontSize: '0.82rem', color: '#c4b5fd', lineHeight: 1.4 }}>
          📝 v{versionCount}: {latestScript.slice(0, 90)}…
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {topic.status === 'draft' && (
          <button className="btn" onClick={markSentToSir} style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', flex: 1 }}>📋 Copy & Send to Sir</button>
        )}
        {topic.status === 'sir_responded' && (
          <button className="btn" onClick={generateScript} disabled={isGenerating} style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', flex: 1 }}>
            {isGenerating ? 'Generating…' : '✨ Generate Script'}
          </button>
        )}
        {topic.status === 'script_ready' && (
          <>
            <button className="btn btn-secondary" onClick={() => navigator.clipboard.writeText(latestScript)} style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', flex: 1 }}>📋 Copy Script</button>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', alignSelf: 'center' }}>v{versionCount}</span>
          </>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   IDEAS VIEW
═══════════════════════════════════════════════ */
function IdeasView({ ideas, isGenerating, onGenerate, onSelect, customTopic, setCustomTopic, targetAudiences, setIdeas }) {
  const [selectedAudienceId, setSelectedAudienceId] = useState('');
  const [isTranscribingRef, setIsTranscribingRef] = useState(false);
  const [referenceTranscript, setReferenceTranscript] = useState('');
  const [isGeneratingFromRef, setIsGeneratingFromRef] = useState(false);
  const [refError, setRefError] = useState('');

  const handleRefUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsTranscribingRef(true);
    setRefError('');
    const formData = new FormData();
    formData.append('audio', file);
    try {
      const res = await fetch(`${API_URL}/transcribe`, { method: 'POST', body: formData });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      setReferenceTranscript(data.text || '');
    } catch (err) { setRefError('Transcription failed: ' + err.message); }
    finally { setIsTranscribingRef(false); }
  };

  const handleGenerateFromRef = async () => {
    if (!referenceTranscript.trim()) return;
    setIsGeneratingFromRef(true);
    setRefError('');
    try {
      const res = await fetch(`${API_URL}/ideas/from-video`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: referenceTranscript })
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.ideas && Array.isArray(data.ideas)) {
        setIdeas(prev => [...data.ideas, ...prev]);
        setReferenceTranscript(''); // Clear on success
      }
    } catch (err) { setRefError('Idea generation failed: ' + err.message); }
    finally { setIsGeneratingFromRef(false); }
  };

  return (
    <div className="glass-panel">
      <h2>Generate Today's Ideas</h2>
      <p className="subtitle" style={{ marginBottom: '1.5rem' }}>Pick as many as you want — each becomes its own independent topic card.</p>

      {targetAudiences.length > 0 && (
        <div style={{ marginBottom: '1.5rem', background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--panel-border)' }}>
          <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            🎯 Target Audience for these topics (Optional)
          </label>
          <select className="input-field" value={selectedAudienceId} onChange={e => setSelectedAudienceId(e.target.value)}>
            <option value="">None (General Audience)</option>
            {targetAudiences.map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
      )}

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <button className="btn" onClick={onGenerate} disabled={isGenerating}>
          {isGenerating ? <><div className="loader" style={{ width: 18, height: 18, borderWidth: 2 }} /> Generating...</> : '⚡ Generate New Ideas'}
        </button>
      </div>

      <div style={{ background: 'rgba(236,72,153,0.05)', border: '1px solid rgba(236,72,153,0.2)', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem' }}>
        <h3 style={{ marginBottom: '0.5rem', color: '#fbcfe8' }}>Extract Ideas from Reference Video</h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>Upload a viral reel (audio or video) to extract its structure and generate tailored ideas.</p>

        {refError && <div style={{ color: '#fca5a5', fontSize: '0.85rem', marginBottom: '1rem' }}>⚠️ {refError}</div>}

        {!referenceTranscript ? (
          <div>
            <label className="btn btn-secondary" style={{ display: 'inline-flex', cursor: 'pointer' }}>
              {isTranscribingRef ? 'Transcribing...' : '📤 Upload Reference Video/Audio'}
              <input type="file" accept="audio/*,video/*" style={{ display: 'none' }} onChange={handleRefUpload} disabled={isTranscribingRef} />
            </label>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <textarea
              className="input-field"
              value={referenceTranscript}
              onChange={e => setReferenceTranscript(e.target.value)}
              rows={4}
              style={{ resize: 'vertical' }}
            />
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button className="btn" onClick={handleGenerateFromRef} disabled={isGeneratingFromRef}>
                {isGeneratingFromRef ? 'Analyzing & Generating...' : '✨ Generate Ideas from this Structure'}
              </button>
              <button className="btn btn-secondary" onClick={() => setReferenceTranscript('')} disabled={isGeneratingFromRef}>Cancel</button>
            </div>
          </div>
        )}
      </div>

      {ideas.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {ideas.map((idea, idx) => (
            <div key={idx} style={{ padding: '1rem 1.2rem', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--panel-border)', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(99,102,241,0.1)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}>
              <span style={{ lineHeight: 1.5, flex: 1 }}><span style={{ color: 'var(--text-muted)', marginRight: '0.5rem', fontWeight: 600 }}>{idx + 1}.</span>{idea}</span>
              <button className="btn" onClick={() => onSelect(idea, selectedAudienceId || null)} style={{ padding: '0.4rem 0.9rem', fontSize: '0.85rem', whiteSpace: 'nowrap', flexShrink: 0 }}>Add →</button>
            </div>
          ))}
        </div>
      )}
      <div style={{ marginTop: '2rem', borderTop: '1px solid var(--panel-border)', paddingTop: '1.5rem' }}>
        <p className="subtitle" style={{ marginBottom: '0.75rem' }}>Or add a custom topic:</p>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <input type="text" className="input-field" placeholder="Type your topic here..." value={customTopic} onChange={e => setCustomTopic(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && customTopic.trim()) { onSelect(customTopic.trim(), selectedAudienceId || null); setCustomTopic(''); } }} />
          <button className="btn" disabled={!customTopic.trim()} style={{ whiteSpace: 'nowrap' }} onClick={() => { onSelect(customTopic.trim(), selectedAudienceId || null); setCustomTopic(''); }}>Add Topic</button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   TOPIC DETAIL
═══════════════════════════════════════════════ */
function TopicDetail({ topic, updateTopic, onBack, setError, sirStyleGuide, learnFromFeedback, creatorReferences, targetAudiences, brandVoices, activeCreatorId, activeAudienceId, hookLibrary, thumbnailStyles, editingStyles, videoFormats }) {
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRevising, setIsRevising] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [briefCopied, setBriefCopied] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);
  const [detailTab, setDetailTab] = useState('content_strategist');
  const [revisionFeedback, setRevisionFeedback] = useState('');
  const [isTranscribingRevision, setIsTranscribingRevision] = useState(false);
  const [viewingVersion, setViewingVersion] = useState(null); // null = latest
  const [activeAgentIndex, setActiveAgentIndex] = useState(0); // 0 to 11
  const [isRunningAgent, setIsRunningAgent] = useState(false);
  const [isRunningPipeline, setIsRunningPipeline] = useState(false);
  const [isGeneratingDossier, setIsGeneratingDossier] = useState(false);
  const [customHookText, setCustomHookText] = useState('');
  const [hookFeedback, setHookFeedback] = useState('');
  const [strategistMode, setStrategistMode] = useState('base_ideation');
  const [strategistContext, setStrategistContext] = useState('');
  const chatEndRef = useRef(null);

  const runSingleAgent = async (agentKey) => {
    setIsRunningAgent(true);
    setError('');
    try {
      const audienceRef = targetAudiences.find(a => sameId(a.id, topic.targetAudienceId));
      const targetAudience = audienceRef ? audienceRef.notes : null;
      const brandRef = brandVoices.find(b => sameId(b.id, topic.brandVoiceId));
      const brandVoice = brandRef ? { name: brandRef.name, tone: brandRef.tone, rules: brandRef.rules } : null;
      const thumbRef = thumbnailStyles?.find(t => sameId(t.id, topic.thumbnailStyleId));
      const thumbnailStyle = thumbRef ? { name: thumbRef.name, rules: thumbRef.rules } : null;
      const editRef = editingStyles?.find(e => sameId(e.id, topic.editingStyleId));
      const editingStyle = editRef ? { name: editRef.name, rules: editRef.rules } : null;
      const prevAgentIdx = AGENTS_LIST.findIndex(a => a.key === agentKey) - 1;
      let prevOutput = prevAgentIdx >= 0 && topic.agentOutputs ? (topic.agentOutputs[AGENTS_LIST[prevAgentIdx].key] || '') : '';

      let inputDataToPass = prevOutput || topic.suggestedAngles?.join('\n') || '';
      const agentId = AGENTS_LIST.find(a => a.key === agentKey)?.id;

      if (agentKey === 'scriptwriter' || agentKey === 'script_writer') {
        const h = topic.agentOutputs?.hook_specialist || '';
        const p = topic.agentOutputs?.prop_specialist || '';
        const v = topic.agentOutputs?.visual_storytelling_specialist || '';
        const s = topic.agentOutputs?.storytelling_retention_specialist || '';
        const sf = topic.sirFeedback ? `\n\n[Sir's Revision Feedback & Opinion]:\n${topic.sirFeedback}` : '';
        inputDataToPass = `[Hook Specialist (3 Approaches)]:\n${h}\n\n[Storytelling & Retention Arc]:\n${s}\n\n[Prop Specialist (Demonstrations)]:\n${p}\n\n[Visual Storytelling Plan]:\n${v}${sf}`;
      } else if (agentId && agentId >= 7) {
        const sw = topic.agentOutputs?.scriptwriter || topic.agentOutputs?.script_writer || '';
        const h = topic.agentOutputs?.hook_specialist || '';
        const p = topic.agentOutputs?.prop_specialist || '';
        const sf = topic.sirFeedback ? `\n\n[Sir's Approved Notes & Direction]:\n${topic.sirFeedback}` : '';
        inputDataToPass = `[Approved Script]:\n${sw}\n\n[Hooks & Visual Plan]:\n${h}\n\n${p}${sf}\n\n`;
        if (agentId >= 8) inputDataToPass += `[Shooting Director]:\n${topic.agentOutputs?.shooting_director || ''}\n\n`;
        if (agentId >= 9) inputDataToPass += `[Performance Coach]:\n${topic.agentOutputs?.performance_coach || ''}\n\n`;
        if (agentId >= 10) inputDataToPass += `[Editing Specialist]:\n${topic.agentOutputs?.editing_specialist || ''}\n\n`;
        if (agentId >= 11) inputDataToPass += `[Consultation Miner]:\n${topic.agentOutputs?.consultation_specialist || ''}\n\n`;
        if (agentId >= 12) inputDataToPass += `[Blogger Specialist]:\n${topic.agentOutputs?.blogger_specialist || ''}\n\n`;
      }

      if (agentId >= 2) inputDataToPass += chosenAngleText(topic);

      const res = await fetch(`${API_URL}/agents/run`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentKey,
          topic: topic.title,
          inputData: inputDataToPass,
          sirStyleGuide,
          targetAudience,
          brandVoice,
          thumbnailStyle,
          editingStyle,
          strategistMode: agentKey === 'content_strategist' ? strategistMode : undefined,
          strategistContext: agentKey === 'content_strategist' ? strategistContext : undefined
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.output) {
        const currentOutputs = topic.agentOutputs || {};
        updateTopic(topic.id, {
          agentOutputs: { ...currentOutputs, [agentKey]: data.output }
        });
      }
    } catch (e) {
      setError(`Agent execution failed: ${e.message}`);
    } finally {
      setIsRunningAgent(false);
    }
  };

  const runSequentialPipeline = async (startId = 1, endId = 12) => {
    setIsRunningPipeline(true);
    setError('');
    try {
      const audienceRef = targetAudiences.find(a => sameId(a.id, topic.targetAudienceId));
      const targetAudience = audienceRef ? audienceRef.notes : null;
      const brandRef = brandVoices.find(b => sameId(b.id, topic.brandVoiceId));
      const brandVoice = brandRef ? { name: brandRef.name, tone: brandRef.tone, rules: brandRef.rules } : null;
      const thumbRef = thumbnailStyles?.find(t => sameId(t.id, topic.thumbnailStyleId));
      const thumbnailStyle = thumbRef ? { name: thumbRef.name, rules: thumbRef.rules } : null;
      const editRef = editingStyles?.find(e => sameId(e.id, topic.editingStyleId));
      const editingStyle = editRef ? { name: editRef.name, rules: editRef.rules } : null;

      const res = await fetch(`${API_URL}/agents/pipeline`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.title,
          startAgentId: startId,
          endAgentId: endId,
          initialData: (startId === 1 ? '' : (topic.agentOutputs[AGENTS_LIST[startId - 2]?.key] || '')) + chosenAngleText(topic),
          sirStyleGuide,
          targetAudience,
          brandVoice,
          thumbnailStyle,
          editingStyle
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.results) {
        const newOutputs = { ...(topic.agentOutputs || {}) };
        data.results.forEach(r => {
          newOutputs[r.agentKey] = r.output;
        });
        updateTopic(topic.id, { agentOutputs: newOutputs });
      }
    } catch (e) {
      setError(`Pipeline execution failed: ${e.message}`);
    } finally {
      setIsRunningPipeline(false);
    }
  };

  const generateDossier = async () => {
    setIsGeneratingDossier(true);
    setError('');
    try {
      const audienceRef = targetAudiences.find(a => a.id === topic.targetAudienceId);
      const targetAudience = audienceRef ? audienceRef.notes : null;
      const brandRef = brandVoices.find(b => b.id === topic.brandVoiceId);
      const brandVoice = brandRef ? { name: brandRef.name, tone: brandRef.tone, rules: brandRef.rules } : null;

      const res = await fetch(`${API_URL}/agents/dossier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.title,
          brandVoice,
          targetAudience,
          sirStyleGuide,
          consultationNotes: topic.sirFeedback || '',
          creatorProfile: ''
        })
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.dossier) {
        updateTopic(topic.id, { dossier: data.dossier });
      }
    } catch (e) {
      setError(`Dossier generation failed: ${e.message}`);
    } finally {
      setIsGeneratingDossier(false);
    }
  };

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [topic.chatHistory, topic.suggestedAngles]);

  // Fetch angles if this is a brand new topic
  useEffect(() => {
    if (topic.chatHistory.length === 0 && (!topic.suggestedAngles || topic.suggestedAngles.length === 0) && !isGenerating) {
      const fetchAngles = async () => {
        setIsGenerating(true);
        try {
          const audienceRef = targetAudiences.find(a => sameId(a.id, topic.targetAudienceId));
          const targetAudience = audienceRef ? audienceRef.notes : null;
          const res = await fetch(`${API_URL}/angles`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic: topic.title, targetAudience }),
          });
          if (!res.ok) throw new Error();
          const data = await res.json();
          if (data.angles) updateTopic(topic.id, { suggestedAngles: data.angles });
        } catch (e) {
          setError('Failed to generate angles. Please type your own below.');
        } finally {
          setIsGenerating(false);
        }
      };
      fetchAngles();
    }
  }, [topic.chatHistory, topic.suggestedAngles, topic.id, topic.title, topic.targetAudienceId, targetAudiences, updateTopic]);

  // Derived
  const scriptVersions = Array.isArray(topic.scriptVersions) ? topic.scriptVersions : [];
  const latestScript = scriptVersions.at(-1)?.script || '';
  const versionCount = scriptVersions.length;
  const displayScript = viewingVersion !== null ? scriptVersions[viewingVersion]?.script : latestScript;
  const displayVersion = viewingVersion !== null ? viewingVersion + 1 : versionCount;

  const handleChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatting) return;
    const userMsg = { role: 'user', content: chatInput };
    const updatedHistory = [...topic.chatHistory, userMsg];
    updateTopic(topic.id, { chatHistory: updatedHistory });
    setChatInput('');
    setIsChatting(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: updatedHistory }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      updateTopic(topic.id, { chatHistory: [...updatedHistory, { role: 'assistant', content: data.reply || 'No reply.' }] });
    } catch (e) {
      setError('Chat failed: ' + e.message);
    } finally { setIsChatting(false); }
  };

  const copyBrief = () => {
    const discussion = topic.chatHistory.map(m => `${m.role === 'user' ? 'WRITER' : 'AI'}: ${m.content}`).join('\n\n');
    const brief = `📌 TOPIC: ${topic.title}\n\n💬 DISCUSSION:\n${discussion}\n\n---\nSir, please share your thoughts on this angle.`;
    navigator.clipboard.writeText(brief).then(() => {
      updateTopic(topic.id, { status: 'sent_to_sir' });
      setBriefCopied(true);
      setTimeout(() => setBriefCopied(false), 2500);
    });
  };

  const handleAudioUpload = async (e, isRevisionAudio = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isRevisionAudio) setIsTranscribingRevision(true); else setIsTranscribing(true);
    setError('');
    const formData = new FormData();
    formData.append('audio', file);
    try {
      const res = await fetch(`${API_URL}/transcribe`, { method: 'POST', body: formData });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (isRevisionAudio) {
        setRevisionFeedback(data.text || '');
      } else {
        updateTopic(topic.id, { sirFeedback: data.text || '', status: 'sir_responded' });
      }
    } catch (e) { setError('Transcription failed: ' + e.message); }
    finally {
      if (isRevisionAudio) setIsTranscribingRevision(false); else setIsTranscribing(false);
    }
  };

  const generateScript = async () => {
    setIsGenerating(true);
    setError('');
    try {
      const creatorRef = creatorReferences.find(c => sameId(c.id, activeCreatorId));
      const creatorInspiration = creatorRef ? (creatorRef.styleNotes || creatorRef.notes) : null;
      const audienceRef = targetAudiences.find(a => sameId(a.id, topic.targetAudienceId));
      const targetAudience = audienceRef ? audienceRef.notes : null;
      const brandRef = brandVoices.find(b => sameId(b.id, topic.brandVoiceId));
      const brandVoice = brandRef ? { name: brandRef.name, tone: brandRef.tone, rules: brandRef.rules } : null;

      const videoFormatRef = videoFormats.find(f => sameId(f.id, topic.videoFormatId));
      const videoFormat = videoFormatRef ? { name: videoFormatRef.name, baseType: videoFormatRef.baseType, rules: videoFormatRef.rules } : null;

      const context = topic.chatHistory.map(m => `${m.role === 'user' ? 'WRITER' : 'AI'}: ${m.content}`).join('\n');
      const res = await fetch(`${API_URL}/generate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.title, context, transcript: topic.sirFeedback, sirStyleGuide, creatorInspiration, targetAudience, brandVoice, videoFormat }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.script) {
        updateTopic(topic.id, {
          scriptVersions: [{ version: 1, script: data.script, feedback: topic.sirFeedback }],
          status: 'script_ready',
        });
        setViewingVersion(null);
        setDetailTab('script');
      }
    } catch (e) { setError('Script generation failed: ' + e.message); }
    finally {
      setIsGenerating(false);
      // Trigger learning in background — silent, never blocks
      learnFromFeedback({ sirFeedback: topic.sirFeedback, scriptBefore: '', topic: topic.title });
    }
  };

  // ── REVISION: Sir gives feedback on a script, generate a new version ──
  const reviseScript = async () => {
    if (!revisionFeedback.trim()) return;
    setIsRevising(true);
    setError('');
    try {
      const currentScript = latestScript;
      // Pass all previous versions so the model knows the full history
      const previousRevisions = topic.scriptVersions.slice(0, -1).map(v => ({
        script: v.script,
        feedback: v.feedback,
      }));

      const creatorRef = creatorReferences.find(c => sameId(c.id, activeCreatorId));
      const creatorInspiration = creatorRef ? (creatorRef.styleNotes || creatorRef.notes) : null;
      const audienceRef = targetAudiences.find(a => sameId(a.id, topic.targetAudienceId));
      const targetAudience = audienceRef ? audienceRef.notes : null;

      const brandRef = brandVoices.find(b => sameId(b.id, topic.brandVoiceId));
      const brandVoice = brandRef ? { name: brandRef.name, tone: brandRef.tone, rules: brandRef.rules } : null;

      const videoFormatRef = videoFormats.find(f => sameId(f.id, topic.videoFormatId));
      const videoFormat = videoFormatRef ? { name: videoFormatRef.name, baseType: videoFormatRef.baseType, rules: videoFormatRef.rules } : null;

      const res = await fetch(`${API_URL}/revise`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentScript, sirFeedback: revisionFeedback, previousRevisions, sirStyleGuide, creatorInspiration, targetAudience, brandVoice, videoFormat }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.script) {
        const newVersions = [
          ...topic.scriptVersions,
          { version: topic.scriptVersions.length + 1, script: data.script, feedback: revisionFeedback },
        ];
        updateTopic(topic.id, { scriptVersions: newVersions });
        setRevisionFeedback('');
        setViewingVersion(null); // show latest
        // Learn from this revision in the background
        learnFromFeedback({ sirFeedback: revisionFeedback, scriptBefore: currentScript, topic: topic.title });
      }
    } catch (e) { setError('Revision failed: ' + e.message); }
    finally { setIsRevising(false); }
  };

  const generateHooks = async (customFeedback = '') => {
    setIsGenerating(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/hooks`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: latestScript, hookLibrary, feedback: typeof customFeedback === 'string' ? customFeedback : hookFeedback }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.hooks) {
        updateTopic(topic.id, {
          hooks: data.hooks,
          status: 'hooks_ready',
        });
        setHookFeedback('');
        setDetailTab('hooks');
      }
    } catch (e) { setError('Hook generation failed: ' + e.message); }
    finally { setIsGenerating(false); }
  };

  const generateConsultationHooks = async (customFeedback = '') => {
    setIsGenerating(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/consultation-hooks`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: latestScript, topic: topic.title, feedback: typeof customFeedback === 'string' ? customFeedback : hookFeedback }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      const data = await res.json();
      if (data.hooks) {
        updateTopic(topic.id, {
          hooks: data.hooks,
          status: 'hooks_ready',
        });
        setHookFeedback('');
        setDetailTab('hooks');
      }
    } catch (e) { setError('Consultation hook generation failed: ' + e.message); }
    finally { setIsGenerating(false); }
  };

  const s = STATUS_LABELS[topic.status] || STATUS_LABELS['idea'];

  const audienceSelector = (
    <div style={{ marginBottom: '1rem', background: 'rgba(255,255,255,0.03)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--panel-border)' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
        Target Audience (Optional)
      </label>
      <select className="input-field" style={{ padding: '0.5rem' }} value={topic.targetAudienceId || ''} onChange={e => updateTopic(topic.id, { targetAudienceId: e.target.value || null })}>
        <option value="">None (General Audience)</option>
        {targetAudiences.map(a => (
          <option key={a.id} value={a.id}>{a.name}</option>
        ))}
      </select>
    </div>
  );

  const formatSelector = (
    <div style={{ marginBottom: '1rem', background: 'rgba(139,92,246,0.08)', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(139,92,246,0.3)' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: '#ddd6fe', fontWeight: 600 }}>
        🎬 Video Script & Hook Mode
      </label>
      <select className="input-field" style={{ padding: '0.5rem', borderColor: 'rgba(139,92,246,0.4)', background: 'rgba(0,0,0,0.4)', color: '#fff' }} value={topic.videoFormatId || ''} onChange={e => updateTopic(topic.id, { videoFormatId: e.target.value })}>
        <option value="" disabled>Select Format...</option>
        {videoFormats.map(f => (
          <option key={f.id} value={f.id}>{f.baseType === 'consultation' ? '🎥' : '✨'} {f.name}</option>
        ))}
      </select>
    </div>
  );

  const brandSelector = (
    <div style={{ marginBottom: '1rem', background: 'rgba(251,191,36,0.05)', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(251,191,36,0.3)' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: '#fde68a' }}>
        👑 Brand Voice
      </label>
      <select className="input-field" style={{ padding: '0.5rem' }} value={topic.brandVoiceId || ''} onChange={e => updateTopic(topic.id, { brandVoiceId: e.target.value || null })}>
        <option value="">Default Backend Settings</option>
        {brandVoices?.map(b => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </select>
    </div>
  );

  const thumbnailSelector = (
    <div style={{ marginBottom: '1rem', background: 'rgba(236,72,153,0.05)', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(236,72,153,0.3)' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: '#fbcfe8' }}>
        🖼️ Thumbnail Style
      </label>
      <select className="input-field" style={{ padding: '0.5rem' }} value={topic.thumbnailStyleId || ''} onChange={e => updateTopic(topic.id, { thumbnailStyleId: e.target.value || null })}>
        <option value="">Default Backend Settings</option>
        {thumbnailStyles?.map(s => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
    </div>
  );

  const editingSelector = (
    <div style={{ marginBottom: '1rem', background: 'rgba(14,165,233,0.05)', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(14,165,233,0.3)' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: '#bae6fd' }}>
        ✂️ Editing Style
      </label>
      <select className="input-field" style={{ padding: '0.5rem' }} value={topic.editingStyleId || ''} onChange={e => updateTopic(topic.id, { editingStyleId: e.target.value || null })}>
        <option value="">Default Backend Settings</option>
        {editingStyles?.map(s => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="glass-panel">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <button className="btn btn-secondary" onClick={onBack} style={{ padding: '0.3rem 0.8rem', fontSize: '0.8rem', marginBottom: '0.5rem' }}>← Board</button>
          <h2 style={{ fontSize: '1.2rem', lineHeight: 1.4 }}>{topic.title}</h2>
        </div>
        <span style={{ background: s.bg, color: s.color, border: `1px solid ${s.color}40`, borderRadius: '20px', padding: '0.3rem 1rem', fontSize: '0.8rem', fontWeight: 600, alignSelf: 'flex-start' }}>
          {s.label}
        </span>
      </div>

      {/* Sub-tabs matching previous UI layout */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        {[
          { key: 'content_strategist', label: '🎯 1. Strategist' },
          { key: 'hook_specialist', label: '🪝 2. Hooks' },
          { key: 'storytelling_retention_specialist', label: '⏳ 3. Retention' },
          { key: 'prop_specialist', label: '📦 4. Props' },
          { key: 'visual_storytelling_specialist', label: '👁️ 5. Visual Story' },
          { key: 'scriptwriter', label: '📝 6. Script' },
          { key: 'sirs_opinion', label: `🎙️ Sir's Opinion ${topic.status === 'ready_to_shoot' ? '✅' : (topic.sirFeedback || '').trim() ? '✓' : ''}`, isSir: true },
          { key: 'shooting_director', label: '🎬 7. Shooting' },
          { key: 'performance_coach', label: '🎙️ 8. Coach' },
          { key: 'editing_specialist', label: '✂️ 9. Editor' },
          { key: 'consultation_specialist', label: '🏥 10. Consult' },
          { key: 'blogger_specialist', label: '🤝 11. Blogger' },
          { key: 'creative_critic', label: '🧐 12. Critic' },
          { key: 'agents', label: '🤖 12-Agent Inspector', isInspector: true },
        ].map(tab => {
          const hasOutput = topic.agentOutputs && topic.agentOutputs[tab.key];
          const isActive = detailTab === tab.key;
          return (
            <button
              key={tab.key}
              className={`btn ${!isActive ? 'btn-secondary' : ''}`}
              onClick={() => setDetailTab(tab.key)}
              style={{
                padding: '0.45rem 0.85rem',
                fontSize: '0.82rem',
                fontWeight: isActive ? 700 : 500,
                background: tab.isInspector
                  ? (isActive ? 'linear-gradient(135deg, #8b5cf6, #6366f1)' : 'rgba(139,92,246,0.18)')
                  : tab.isSir
                  ? (isActive ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'rgba(245,158,11,0.15)')
                  : undefined,
                borderColor: tab.isInspector ? '#8b5cf6' : tab.isSir ? '#f59e0b' : undefined,
                color: tab.isInspector ? '#fff' : tab.isSir ? (isActive ? '#fff' : '#fbbf24') : undefined,
                position: 'relative'
              }}>
              {tab.label}
              {hasOutput && <span style={{ marginLeft: '0.35rem', fontSize: '0.7rem' }}>✅</span>}
            </button>
          );
        })}
      </div>

      {/* ── INDIVIDUAL AGENT TABS (1 to 12) ── */}
      {(() => {
        const currentAgent = AGENTS_LIST.find(a => a.key === detailTab);
        if (!currentAgent) return null;
        const output = topic.agentOutputs ? (topic.agentOutputs[currentAgent.key] || (currentAgent.key === 'scriptwriter' ? topic.agentOutputs?.script_writer : '')) : '';
        const currentIdx = AGENTS_LIST.findIndex(a => a.key === currentAgent.key);
        const nextAgent = currentIdx < AGENTS_LIST.length - 1 ? AGENTS_LIST[currentIdx + 1] : null;

        return (
          <div style={{ marginTop: '0.5rem' }}>
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.3rem', margin: '0 0 0.4rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span>{currentAgent.icon}</span> {currentAgent.name}
                  </h3>
                  <p style={{ color: '#a5b4fc', margin: 0, fontWeight: 500, fontSize: '0.95rem' }}>
                    🎯 Mission: {currentAgent.mission}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn" onClick={() => runSingleAgent(currentAgent.key)} disabled={isRunningAgent || isRunningPipeline}
                    style={{ padding: '0.5rem 1.25rem', fontSize: '0.9rem' }}>
                    {isRunningAgent ? <><div className="loader" style={{ width: 16, height: 16, borderWidth: 2 }} /> Running Agent...</> : `▶️ Run ${currentAgent.name.split('. ')[1]}`}
                  </button>
                </div>
              </div>

              {currentAgent.key === 'content_strategist' && (
                <div style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.28)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.25rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#a5b4fc', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    🎯 Content Strategist Mode
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                    {[
                      { id: 'already_shot', label: '🎥 1. Already Shot (Analyze & Improvise)' },
                      { id: 'outliers', label: '📈 2. Outliers (Upgrade Winner)' },
                      { id: 'base_ideation', label: '💡 3. Ideation From Base' },
                      { id: 'audit_manual', label: '🔍 4. Audit Manual Idea' },
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        className={`btn ${strategistMode === m.id ? '' : 'btn-secondary'}`}
                        onClick={() => setStrategistMode(m.id)}
                        style={{ padding: '0.4rem 0.85rem', fontSize: '0.82rem' }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="input-field"
                    rows={3}
                    value={strategistContext}
                    onChange={e => setStrategistContext(e.target.value)}
                    placeholder={
                      strategistMode === 'already_shot'
                        ? 'Paste shot clip notes, consultation transcript, or what was filmed so Strategist can analyze & improvise...'
                        : strategistMode === 'outliers'
                        ? 'Describe the performing outlier video (hook, visuals, why it worked) to upgrade with better text hook, music & hook...'
                        : strategistMode === 'audit_manual'
                        ? 'Paste your manual idea here to audit, stress-test, and get concrete improvements...'
                        : 'Optional context, target angle, or constraints for generating unique ideas from the base...'
                    }
                    style={{ fontSize: '0.85rem', resize: 'vertical' }}
                  />
                </div>
              )}

              {currentAgent.key === 'content_strategist' && (
                <ShareAngles key={topic.id} topic={topic} updateTopic={updateTopic} apiUrl={API_URL} setError={setError}
                  brandVoices={brandVoices} targetAudiences={targetAudiences} sirStyleGuide={sirStyleGuide} notes={strategistContext} />
              )}
              {currentAgent.key === 'scriptwriter' && (
                <ShareScore key={topic.id} topic={topic} updateTopic={updateTopic} apiUrl={API_URL} setError={setError}
                  brandVoices={brandVoices} targetAudiences={targetAudiences} sirStyleGuide={sirStyleGuide} script={output} />
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 1fr) 2fr', gap: '1.5rem' }}>
                {/* Responsibilities list */}
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    📋 Responsibilities
                  </h4>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', color: '#e2e8f0', fontSize: '0.85rem', lineHeight: 1.7 }}>
                    {currentAgent.responsibilities.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                </div>

                {/* Agent Output Box */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h4 style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      📄 Agent Output & Handoff Data
                    </h4>
                    {output && (
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <button className="btn btn-secondary" style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem' }}
                          onClick={() => {
                            navigator.clipboard.writeText(output);
                            alert(`${currentAgent.name} output copied to clipboard!`);
                          }}>
                          📋 Copy
                        </button>
                        <span style={{ color: '#22c55e', fontSize: '0.8rem' }}>✨ Ready for Handoff</span>
                      </div>
                    )}
                  </div>

                  {output ? (
                    <div style={{ background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: '8px', padding: '1.25rem', maxHeight: '500px', overflowY: 'auto', whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: '0.85rem', lineHeight: 1.6, color: '#f8fafc' }}>
                      {output}
                    </div>
                  ) : (
                    <div style={{ background: 'rgba(0,0,0,0.2)', border: '1px dashed var(--panel-border)', borderRadius: '8px', padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                      <p style={{ fontSize: '2rem', margin: '0 0 0.5rem 0' }}>{currentAgent.icon}</p>
                      <p style={{ margin: 0 }}>This agent hasn't run on this topic yet.</p>
                      <p style={{ fontSize: '0.8rem', marginTop: '0.5rem', color: '#888' }}>Click the "▶️ Run {currentAgent.name.split('. ')[1]}" button above to execute!</p>
                    </div>
                  )}

                  {/* Navigation Callouts */}
                  {currentAgent.id === 6 && (
                    <div style={{ marginTop: '1.25rem', padding: '1rem 1.25rem', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                      <div>
                        <h4 style={{ margin: 0, color: '#fbbf24', fontSize: '0.95rem' }}>
                          🎙️ Next Step: Sir's Creative Review & Approval Gate
                        </h4>
                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.82rem', color: '#fde68a' }}>
                          Send this script to Sir for voice/text feedback before camera filming.
                        </p>
                      </div>
                      <button className="btn" style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', border: 'none', fontWeight: 600, fontSize: '0.85rem', padding: '0.5rem 1rem' }}
                        onClick={() => setDetailTab('sirs_opinion')}>
                        Open Sir's Opinion Tab →
                      </button>
                    </div>
                  )}

                  {nextAgent && currentAgent.id !== 6 && (
                    <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end' }}>
                      <button className="btn btn-secondary" style={{ fontSize: '0.85rem', padding: '0.4rem 0.9rem' }}
                        onClick={() => setDetailTab(nextAgent.key)}>
                        Proceed to {nextAgent.name} →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── SIR'S OPINION TAB (KEPT FOR APPROVAL & FEEDBACK AFTER STEP 6) ── */}
      {detailTab === 'sirs_opinion' && (
        <div style={{ marginTop: '0.5rem' }}>
          <div style={{
            background: 'linear-gradient(135deg, rgba(245,158,11,0.12), rgba(139,92,246,0.12))',
            border: '1px solid rgba(245,158,11,0.35)',
            borderRadius: '12px',
            padding: '1.25rem 1.5rem',
            marginBottom: '1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem'
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                <span style={{
                  background: 'rgba(245,158,11,0.25)',
                  color: '#fbbf24',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '20px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: '0.5px'
                }}>
                  APPROVAL GATEWAY · STEP 6 → STEP 7
                </span>
                {topic.status === 'ready_to_shoot' && (
                  <span style={{ background: 'rgba(16,185,129,0.25)', color: '#34d399', padding: '0.2rem 0.6rem', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700 }}>
                    ✅ APPROVED FOR SHOOTING
                  </span>
                )}
              </div>
              <h3 style={{ margin: 0, color: '#fff', fontSize: '1.2rem' }}>
                🎙️ Sir's Opinion, Feedback & Approval
              </h3>
              <p style={{ margin: '0.35rem 0 0 0', color: '#e2e8f0', fontSize: '0.88rem', lineHeight: 1.5 }}>
                Review and approve the creative work from Steps 1–6 (Hooks, Props & Script) before the filming crew executes camera angles and coaching.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button className="btn"
                style={{
                  background: topic.status === 'ready_to_shoot'
                    ? 'rgba(16,185,129,0.2)'
                    : 'linear-gradient(135deg, #10b981, #059669)',
                  border: topic.status === 'ready_to_shoot' ? '1px solid #10b981' : 'none',
                  color: '#fff',
                  fontWeight: 600,
                  padding: '0.6rem 1.2rem',
                  fontSize: '0.9rem'
                }}
                onClick={() => {
                  updateTopic(topic.id, { status: 'ready_to_shoot' });
                  setDetailTab('shooting_director');
                }}>
                {topic.status === 'ready_to_shoot' ? '✓ Approved (Go to Step 7: Shooting)' : '✅ Approve & Proceed to Step 7 (Shoot) →'}
              </button>
            </div>
          </div>

          {/* Quick Review Dossier of Steps 1-6 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
            <div style={{ background: 'rgba(244,114,182,0.06)', border: '1px solid rgba(244,114,182,0.25)', borderRadius: '10px', padding: '1rem' }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#f472b6', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.95rem' }}>
                <span>🪝</span> Step 2: 3 Mandatory Distinct Hooks
              </h4>
              <div style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '0.83rem', color: '#cbd5e1', lineHeight: 1.5, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                {topic.agentOutputs?.hook_specialist || 'Hooks not yet generated in Step 2.'}
              </div>
            </div>

            <div style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.25)', borderRadius: '10px', padding: '1rem' }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#93c5fd', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.95rem' }}>
                <span>📦</span> Steps 4 & 5: Prop Demo & Visual Plan
              </h4>
              <div style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '0.83rem', color: '#cbd5e1', lineHeight: 1.5, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                {topic.agentOutputs?.prop_specialist || topic.agentOutputs?.visual_storytelling_specialist || 'Visual & prop plan not yet generated in Step 4/5.'}
              </div>
            </div>

            <div style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.25)', borderRadius: '10px', padding: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <h4 style={{ margin: 0, color: '#34d399', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.95rem' }}>
                  <span>📝</span> Step 6: Full Spoken Dialogue
                </h4>
                {(topic.agentOutputs?.scriptwriter || topic.agentOutputs?.script_writer) && (
                  <button className="btn btn-secondary" style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                    onClick={() => {
                      navigator.clipboard.writeText(topic.agentOutputs?.scriptwriter || topic.agentOutputs?.script_writer);
                      alert('Script copied to clipboard for Sir!');
                    }}>
                    📋 Copy
                  </button>
                )}
              </div>
              <div style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '0.83rem', color: '#cbd5e1', lineHeight: 1.5, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                {topic.agentOutputs?.scriptwriter || topic.agentOutputs?.script_writer || 'Script not yet generated in Step 6.'}
              </div>
            </div>
          </div>

          {/* Voice Note & Text Feedback Section */}
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>🎙️</span> Record / Upload Sir's Voice Note or Feedback
            </h3>

            <label className="dropzone" style={{ display: 'block', cursor: 'pointer', marginBottom: '1.25rem', padding: '1.5rem' }}>
              <input type="file" accept="audio/*" style={{ display: 'none' }} onChange={e => handleAudioUpload(e, false)} disabled={isTranscribing} />
              {isTranscribing ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="loader" />
                  <span style={{ color: '#a5b4fc', fontSize: '0.9rem' }}>Transcribing with Whisper AI (Hindi / English)…</span>
                </div>
              ) : (
                <div style={{ textAlign: 'center' }}>
                  <p style={{ fontSize: '2.2rem', margin: '0 0 0.5rem 0' }}>🎙️</p>
                  <h4 style={{ margin: '0 0 0.25rem 0' }}>Drop Sir's Voice Note Here</h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>MP3, M4A, WAV, WEBM · Automatically transcribed into text</p>
                </div>
              )}
            </label>

            <h4 style={{ marginBottom: '0.5rem', fontSize: '0.95rem' }}>Sir's Direct Feedback & Instructions:</h4>
            <textarea
              className="input-field"
              style={{ minHeight: '120px', resize: 'vertical', fontSize: '0.9rem', marginBottom: '1rem' }}
              value={topic.sirFeedback || ''}
              onChange={e => updateTopic(topic.id, { sirFeedback: e.target.value, status: (e.target.value || '').trim() ? 'sir_responded' : topic.status })}
              placeholder="Paste Sir's text feedback or notes here (e.g., 'Make Hook 2 more punchy, show the lace tear experiment first, change the CTA to comment-based')..."
            />

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button className="btn"
                style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', border: 'none', padding: '0.6rem 1.25rem', fontWeight: 600, fontSize: '0.88rem' }}
                onClick={() => {
                  runSingleAgent('scriptwriter');
                  setDetailTab('scriptwriter');
                }}
                disabled={isRunningAgent || !(topic.sirFeedback || '').trim()}>
                {isRunningAgent ? 'Updating Script...' : "🔄 Rerun Scriptwriter with Sir's Feedback"}
              </button>

              <button className="btn"
                style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', padding: '0.6rem 1.25rem', fontWeight: 600, fontSize: '0.88rem' }}
                onClick={() => {
                  updateTopic(topic.id, { status: 'ready_to_shoot' });
                  setDetailTab('shooting_director');
                }}>
                ✅ Sir Approves! Unlock Step 7 (Shooting Director) →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── PREVIOUS 12-AGENT INSPECTOR TAB (BUTTON SITUATED IN THE LAST) ── */}
      {detailTab === 'agents' && (
        <div style={{ marginTop: '0.5rem' }}>
          <div style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h3 style={{ margin: 0, color: '#fff', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
                ⚡ End-to-End Automated Pipeline (12 Specialized Agents)
              </h3>
              <p style={{ margin: '0.25rem 0 0 0', color: '#ddd6fe', fontSize: '0.85rem' }}>
                Click below to automate all 12 agents sequentially in one continuous pipeline.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button className="btn" style={{ background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', padding: '0.6rem 1.25rem', fontWeight: 600, fontSize: '0.85rem' }}
                onClick={generateDossier} disabled={isGeneratingDossier || isRunningPipeline || isRunningAgent}>
                {isGeneratingDossier ? <><div className="loader" style={{ width: 14, height: 14, borderWidth: 2 }} /> Generating Dossier...</> : '📋 Generate 12-Deliverables Dossier'}
              </button>
              <button className="btn" style={{ background: 'linear-gradient(135deg, #8b5cf6, #6366f1)', border: 'none', padding: '0.6rem 1.25rem', fontWeight: 600, fontSize: '0.85rem' }}
                onClick={() => runSequentialPipeline(1, 12)} disabled={isRunningPipeline || isRunningAgent || isGeneratingDossier}>
                {isRunningPipeline ? <><div className="loader" style={{ width: 14, height: 14, borderWidth: 2 }} /> Running 12 Agents (1→12)...</> : '⚡ Run All 12 Agents (1→12)'}
              </button>
            </div>
          </div>

          {/* Quick Grid of all 12 Agents */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            {AGENTS_LIST.map((ag) => {
              const hasOutput = topic.agentOutputs && topic.agentOutputs[ag.key];
              return (
                <div key={ag.key}
                  onClick={() => setDetailTab(ag.key)}
                  style={{
                    background: hasOutput ? 'rgba(34,197,94,0.06)' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${hasOutput ? 'rgba(34,197,94,0.3)' : 'var(--panel-border)'}`,
                    borderRadius: '10px',
                    padding: '1rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <span style={{ fontSize: '1.3rem' }}>{ag.icon}</span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: hasOutput ? '#34d399' : 'var(--text-muted)' }}>
                      {hasOutput ? '✅ Generated' : '⏳ Pending'}
                    </span>
                  </div>
                  <h4 style={{ margin: '0 0 0.3rem 0', fontSize: '0.9rem', color: '#fff' }}>{ag.name}</h4>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8', lineHeight: 1.4 }}>{ag.mission}</p>
                </div>
              );
            })}
          </div>

          {/* 12-Deliverables Dossier Preview */}
          {topic.dossier && (
            <div style={{ background: 'rgba(0,0,0,0.4)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h4 style={{ margin: 0, color: '#34d399', fontSize: '1rem' }}>
                  📋 Master 12-Deliverables Production Package
                </h4>
                <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                  onClick={() => {
                    navigator.clipboard.writeText(topic.dossier);
                    alert('12-Deliverables Dossier copied to clipboard!');
                  }}>
                  Copy Dossier 📋
                </button>
              </div>
              <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', color: '#f1f5f9', fontSize: '0.88rem', maxHeight: '400px', overflowY: 'auto', background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '8px', lineHeight: 1.5 }}>
                {topic.dossier}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   STYLE GUIDE VIEW
═══════════════════════════════════════════════ */
export function StyleGuideView({ guide, onUpdate }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(guide);

  if (!guide) {
    return (
      <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
        <p style={{ fontSize: '3rem', marginBottom: '1rem' }}>🧠</p>
        <h2 style={{ marginBottom: '0.5rem' }}>Sir's Style Guide</h2>
        <p className="subtitle" style={{ marginBottom: '1.5rem' }}>
          This guide is empty right now. It will automatically grow every time Sir gives feedback on a script.
          <br /><br />
          The AI analyzes each piece of feedback, checks if the insight is new, and adds it here with context.
        </p>
        <div style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '12px', padding: '1.2rem', textAlign: 'left', maxWidth: '480px', margin: '0 auto' }}>
          <p style={{ fontSize: '0.9rem', color: '#a5b4fc', lineHeight: 1.7 }}>
            <strong>How it works:</strong><br />
            1. Generate a script for a topic<br />
            2. Sir gives feedback (“make the hook more aggressive” etc.)<br />
            3. The AI checks: is this a NEW rule or already known?<br />
            4. If new → it's added here automatically with context<br />
            5. All future scripts are automatically written using this guide
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>🧠 Sir's Style Guide</h2>
          <p className="subtitle">Auto-learned from Sir's feedback. Applied to every script automatically.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {isEditing ? (
            <>
              <button className="btn btn-secondary" onClick={() => { setIsEditing(false); setDraft(guide); }}>Cancel</button>
              <button className="btn" onClick={() => { onUpdate(draft); setIsEditing(false); }}>Save</button>
            </>
          ) : (
            <>
              <button className="btn btn-secondary" onClick={() => {
                if (window.confirm('Clear the entire Style Guide? Sir will have to re-teach all preferences.')) {
                  onUpdate('');
                }
              }} style={{ color: '#f87171', borderColor: 'rgba(248,113,113,0.3)' }}>🗑 Clear</button>
              <button className="btn btn-secondary" onClick={() => { setDraft(guide); setIsEditing(true); }}>✏️ Edit</button>
              <button className="btn btn-secondary" onClick={() => navigator.clipboard.writeText(guide)}>📋 Copy</button>
            </>
          )}
        </div>
      </div>

      {isEditing ? (
        <textarea
          className="input-field"
          style={{ minHeight: '400px', fontFamily: 'monospace', fontSize: '0.9rem', resize: 'vertical' }}
          value={draft}
          onChange={e => setDraft(e.target.value)}
        />
      ) : (
        <div style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid var(--panel-border)',
          borderRadius: '12px',
          padding: '1.5rem',
          whiteSpace: 'pre-wrap',
          lineHeight: 1.8,
          fontFamily: 'Inter, sans-serif',
          fontSize: '0.95rem',
          minHeight: '200px',
        }}>
          {guide}
        </div>
      )}

      <div style={{ marginTop: '1.5rem', padding: '1rem', background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '10px', fontSize: '0.85rem', color: '#a5b4fc' }}>
        💡 This guide updates automatically in the background whenever Sir gives feedback. You can also manually edit or add rules by clicking "Edit".
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   CREATOR PLAYBOOK VIEW
═══════════════════════════════════════════════ */
export function CreatorPlaybookView({ creatorReferences, setCreatorReferences, activeCreatorId, setActiveCreatorId }) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newCreatorName, setNewCreatorName] = useState('');
  const [newCreatorNotes, setNewCreatorNotes] = useState('');

  const handleSave = () => {
    if (!newCreatorName.trim() || !newCreatorNotes.trim()) return;
    if (editingId) {
      setCreatorReferences(creatorReferences.map(c =>
        c.id === editingId ? { ...c, name: newCreatorName.trim(), styleNotes: newCreatorNotes.trim() } : c
      ));
      setEditingId(null);
    } else {
      setCreatorReferences([
        ...creatorReferences,
        { id: Date.now().toString(), name: newCreatorName.trim(), styleNotes: newCreatorNotes.trim() }
      ]);
    }
    setIsAdding(false);
    setNewCreatorName('');
    setNewCreatorNotes('');
  };

  const handleEdit = (creator) => {
    setNewCreatorName(creator.name || '');
    setNewCreatorNotes(creator.styleNotes || creator.notes || '');
    setEditingId(creator.id);
    setIsAdding(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this creator reference?")) {
      setCreatorReferences(creatorReferences.filter(c => c.id !== id));
      if (activeCreatorId === id) setActiveCreatorId(null);
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>🎬 Creator Playbook</h2>
          <p className="subtitle">Save techniques and pacing styles from other creators for inspiration.</p>
        </div>
        <button className="btn" onClick={() => { setIsAdding(!isAdding); if (isAdding) setEditingId(null); }}>
          {isAdding ? 'Cancel' : '+ Add Creator'}
        </button>
      </div>

      <div style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#a5b4fc', lineHeight: 1.6 }}>
        <strong>How to use this:</strong> Break down a creator's technique (hook structure, pacing, transitions) and save it. Turn a creator <strong>ON</strong> to automatically instruct the AI to mimic their pacing style for ALL new script generations. The AI is strictly instructed to apply these techniques ONLY if they don't break Sir's learned Style Guide or AHL brand rules.
      </div>

      {isAdding && (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Creator Technique' : 'Add New Creator Technique'}</h3>
          <input
            type="text"
            className="input-field"
            placeholder="Creator Name or Handle (e.g. Ali Abdaal)"
            value={newCreatorName}
            onChange={e => setNewCreatorName(e.target.value)}
            style={{ marginBottom: '1rem' }}
          />
          <textarea
            className="input-field"
            placeholder="Breakdown of their style. E.g. 'Hooks always start with a fast paced 2-beat sentence, followed by a 1-second pause. They use list-style structures heavily...'"
            value={newCreatorNotes}
            onChange={e => setNewCreatorNotes(e.target.value)}
            style={{ minHeight: '120px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={!newCreatorName || !newCreatorNotes || !newCreatorName.trim() || !newCreatorNotes.trim()}>
            Save Creator Reference
          </button>
        </div>
      )}

      {creatorReferences.length === 0 && !isAdding ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No creator references added yet. Click "+ Add Creator" to start building the playbook.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.2rem' }}>
          {creatorReferences.map(creator => {
            const isActive = activeCreatorId === creator.id;
            return (
              <div key={creator.id} style={{
                background: isActive ? 'rgba(99,102,241,0.1)' : 'rgba(255,255,255,0.04)',
                border: isActive ? '1px solid #6366f1' : '1px solid var(--panel-border)',
                borderRadius: '10px', padding: '1.2rem',
                boxShadow: isActive ? '0 0 15px rgba(99,102,241,0.2)' : 'none',
                display: 'flex', flexDirection: 'column'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{creator.name}</h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => handleEdit(creator)} style={{ background: 'none', border: 'none', color: '#a5b4fc', cursor: 'pointer', opacity: 0.7 }}>✏️</button>
                    <button onClick={() => handleDelete(creator.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', opacity: 0.7 }}>🗑</button>
                  </div>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', whiteSpace: 'pre-wrap', lineHeight: 1.5, margin: 0, marginBottom: '1rem' }}>
                  {creator.styleNotes || creator.notes}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
                  {isActive ? (
                    <button className="btn" style={{ flex: 1, background: 'rgba(99,102,241,0.2)', border: '1px solid #6366f1', color: '#a5b4fc' }} onClick={() => setActiveCreatorId(null)}>
                      🟢 ON (Turn Off)
                    </button>
                  ) : (
                    <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setActiveCreatorId(creator.id)}>
                      ⚪ Turn ON
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   TARGET AUDIENCE VIEW
═══════════════════════════════════════════════ */
export function TargetAudienceView({ targetAudiences, setTargetAudiences, activeAudienceId, setActiveAudienceId }) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newName, setNewName] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const handleSave = () => {
    if (!newName.trim() || !newNotes.trim()) return;
    if (editingId) {
      setTargetAudiences(targetAudiences.map(a =>
        a.id === editingId ? { ...a, name: newName.trim(), notes: newNotes.trim() } : a
      ));
      setEditingId(null);
    } else {
      setTargetAudiences([
        ...targetAudiences,
        { id: Date.now().toString(), name: newName.trim(), notes: newNotes.trim() }
      ]);
    }
    setIsAdding(false);
    setNewName('');
    setNewNotes('');
  };

  const handleEdit = (audience) => {
    setNewName(audience.name);
    setNewNotes(audience.notes);
    setEditingId(audience.id);
    setIsAdding(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this target audience?")) {
      setTargetAudiences(targetAudiences.filter(a => a.id !== id));
      if (activeAudienceId === id) setActiveAudienceId(null);
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>🎯 Target Audience Groups</h2>
          <p className="subtitle">Define specific buyer personas to instruct the AI's tone and terminology.</p>
        </div>
        <button className="btn" onClick={() => { setIsAdding(!isAdding); if (isAdding) setEditingId(null); }}>
          {isAdding ? 'Cancel' : '+ Add Audience'}
        </button>
      </div>

      <div style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#a5b4fc', lineHeight: 1.6 }}>
        <strong>How to use this:</strong> Create deep psychological profiles for different demographics (e.g. 'Men 20-30 worried about early recession', 'Women considering extensions'). The AI will adjust its empathy, vocabulary, and pain-points when an audience is active.
      </div>

      {isAdding && (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Target Audience' : 'Add New Target Audience'}</h3>
          <input
            type="text"
            className="input-field"
            placeholder="Audience Profile Name (e.g. Young professionals in tech)"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            style={{ marginBottom: '1rem' }}
          />
          <textarea
            className="input-field"
            placeholder="Psychological Profile & Pain Points. E.g. 'They are highly analytical, worried about the cost and social stigma at work. They want to know the science behind the system and need logical reassurance...'"
            value={newNotes}
            onChange={e => setNewNotes(e.target.value)}
            style={{ minHeight: '120px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={!newName.trim() || !newNotes.trim()}>
            Save Target Audience
          </button>
        </div>
      )}

      {targetAudiences.length === 0 && !isAdding ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No target audiences added yet. Click "+ Add Audience" to start building.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.2rem' }}>
          {targetAudiences.map(audience => {
            const isActive = activeAudienceId === audience.id;
            return (
              <div key={audience.id} style={{
                background: isActive ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.04)',
                border: isActive ? '1px solid #10b981' : '1px solid var(--panel-border)',
                borderRadius: '10px', padding: '1.2rem',
                boxShadow: isActive ? '0 0 15px rgba(16,185,129,0.2)' : 'none',
                display: 'flex', flexDirection: 'column'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{audience.name}</h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => handleEdit(audience)} style={{ background: 'none', border: 'none', color: '#a5b4fc', cursor: 'pointer', opacity: 0.7 }}>✏️</button>
                    <button onClick={() => handleDelete(audience.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', opacity: 0.7 }}>🗑</button>
                  </div>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', whiteSpace: 'pre-wrap', lineHeight: 1.5, margin: 0, marginBottom: '1rem' }}>
                  {audience.notes}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
                  {isActive ? (
                    <button className="btn" style={{ flex: 1, background: 'rgba(16,185,129,0.2)', border: '1px solid #10b981', color: '#6ee7b7' }} onClick={() => setActiveAudienceId(null)}>
                      🟢 ON (Turn Off)
                    </button>
                  ) : (
                    <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setActiveAudienceId(audience.id)}>
                      ⚪ Turn ON
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   BRAND VOICES VIEW
═══════════════════════════════════════════════ */
export function BrandVoicesView({ brandVoices, setBrandVoices, activeBrandVoiceId, setActiveBrandVoiceId }) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newName, setNewName] = useState('');
  const [newTone, setNewTone] = useState('');
  const [newRules, setNewRules] = useState('');

  const handleSave = () => {
    if (!newName.trim() || !newTone.trim() || !newRules.trim()) return;
    if (editingId) {
      setBrandVoices(brandVoices.map(b =>
        b.id === editingId ? { ...b, name: newName.trim(), tone: newTone.trim(), rules: newRules.trim() } : b
      ));
      setEditingId(null);
    } else {
      setBrandVoices([
        ...brandVoices,
        { id: Date.now().toString(), name: newName.trim(), tone: newTone.trim(), rules: newRules.trim() }
      ]);
    }
    setIsAdding(false);
    setNewName('');
    setNewTone('');
    setNewRules('');
  };

  const handleEdit = (brand) => {
    setNewName(brand.name);
    setNewTone(brand.tone);
    setNewRules(brand.rules);
    setEditingId(brand.id);
    setIsAdding(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this brand voice?")) {
      setBrandVoices(brandVoices.filter(b => b.id !== id));
      if (activeBrandVoiceId === id) setActiveBrandVoiceId(null);
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>👑 Brand Voices & Guidelines</h2>
          <p className="subtitle">White-label the system by defining exact brand positioning and rules.</p>
        </div>
        <button className="btn" onClick={() => { setIsAdding(!isAdding); if (isAdding) setEditingId(null); }}>
          {isAdding ? 'Cancel' : '+ Add Brand'}
        </button>
      </div>

      <div style={{ background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#fde68a', lineHeight: 1.6 }}>
        <strong>How to use this:</strong> Replace hardcoded "American Hairline" logic with dynamic brands. The Script Writer, Brand Consistency Agent, and QC Agent will enforce the tone and rules of the <strong>active</strong> brand for all newly created topics.
      </div>

      {isAdding && (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Brand Voice' : 'Add New Brand Voice'}</h3>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Brand Name (e.g., American Hairline)"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              style={{ flex: 1, minWidth: '200px' }}
            />
            <input
              type="text"
              className="input-field"
              placeholder="Core Tone (e.g., Premium clinical positioning)"
              value={newTone}
              onChange={e => setNewTone(e.target.value)}
              style={{ flex: 2, minWidth: '300px' }}
            />
          </div>
          <textarea
            className="input-field"
            placeholder="Strict Brand Rules. E.g. 'Must be empathetic, authoritative, and non-salesy. Do not make false medical promises...'"
            value={newRules}
            onChange={e => setNewRules(e.target.value)}
            style={{ minHeight: '120px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={!newName.trim() || !newTone.trim() || !newRules.trim()}>
            Save Brand Voice
          </button>
        </div>
      )}

      {brandVoices.length === 0 && !isAdding ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No brand voices added yet. Click "+ Add Brand" to start building.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.2rem' }}>
          {brandVoices.map(brand => {
            const isActive = activeBrandVoiceId === brand.id;
            return (
              <div key={brand.id} style={{
                background: isActive ? 'rgba(251,191,36,0.1)' : 'rgba(255,255,255,0.04)',
                border: isActive ? '1px solid #fbbf24' : '1px solid var(--panel-border)',
                borderRadius: '10px', padding: '1.2rem',
                boxShadow: isActive ? '0 0 15px rgba(251,191,36,0.2)' : 'none',
                display: 'flex', flexDirection: 'column'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{brand.name}</h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => handleEdit(brand)} style={{ background: 'none', border: 'none', color: '#fde68a', cursor: 'pointer', opacity: 0.7 }}>✏️</button>
                    <button onClick={() => handleDelete(brand.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', opacity: 0.7 }}>🗑</button>
                  </div>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <span style={{ fontSize: '0.75rem', background: 'rgba(251,191,36,0.15)', color: '#fde68a', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(251,191,36,0.3)' }}>
                    Tone: {brand.tone}
                  </span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', whiteSpace: 'pre-wrap', lineHeight: 1.5, margin: 0, marginBottom: '1rem' }}>
                  {brand.rules}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
                  {isActive ? (
                    <button className="btn" style={{ flex: 1, background: 'rgba(251,191,36,0.2)', border: '1px solid #fbbf24', color: '#fde68a' }} onClick={() => setActiveBrandVoiceId(null)}>
                      👑 Default Brand (Click to unset)
                    </button>
                  ) : (
                    <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setActiveBrandVoiceId(brand.id)}>
                      Set as Default
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   HOOK LIBRARY VIEW
═══════════════════════════════════════════════ */
export function HookLibraryView({ hookLibrary, setHookLibrary }) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newType, setNewType] = useState('Visual');
  const [newName, setNewName] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const handleSave = () => {
    if (!newName.trim() || !newNotes.trim()) return;
    if (editingId) {
      setHookLibrary(hookLibrary.map(h =>
        h.id === editingId ? { ...h, type: newType, name: newName.trim(), notes: newNotes.trim() } : h
      ));
      setEditingId(null);
    } else {
      setHookLibrary([
        ...hookLibrary,
        { id: Date.now().toString(), type: newType, name: newName.trim(), notes: newNotes.trim() }
      ]);
    }
    setIsAdding(false);
    setNewName('');
    setNewNotes('');
  };

  const handleEdit = (hook) => {
    setNewType(hook.type);
    setNewName(hook.name);
    setNewNotes(hook.notes);
    setEditingId(hook.id);
    setIsAdding(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this hook template?")) {
      setHookLibrary(hookLibrary.filter(h => h.id !== id));
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>🪝 Hook Library</h2>
          <p className="subtitle">Build a knowledge base of proven visual, action, and text hooks.</p>
        </div>
        <button className="btn" onClick={() => { setIsAdding(!isAdding); if (isAdding) setEditingId(null); }}>
          {isAdding ? 'Cancel' : '+ Add Hook Template'}
        </button>
      </div>

      <div style={{ background: 'rgba(244,114,182,0.1)', border: '1px solid rgba(244,114,182,0.3)', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#fbcfe8', lineHeight: 1.6 }}>
        <strong>How to use this:</strong> Define specific hook formulas that work for American Hairline. When a script is approved, the AI will use this library as strict inspiration to generate varied hooks for the writer to film.
      </div>

      {isAdding && (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Hook Template' : 'Add New Hook Template'}</h3>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
            <select className="input-field" style={{ flex: '0 0 150px' }} value={newType} onChange={e => setNewType(e.target.value)}>
              <option value="Visual">Visual Hook</option>
              <option value="Action">Action Hook</option>
              <option value="Text">Text Hook</option>
              <option value="Verbal">Verbal Hook</option>
            </select>
            <input
              type="text"
              className="input-field"
              style={{ flex: 1 }}
              placeholder="Template Name (e.g. The Reveal Swipe)"
              value={newName}
              onChange={e => setNewName(e.target.value)}
            />
          </div>
          <textarea
            className="input-field"
            placeholder="Describe the formula. E.g. 'Camera starts close on the hairline. The person's hand swipes across the forehead revealing the natural parting before speaking...'"
            value={newNotes}
            onChange={e => setNewNotes(e.target.value)}
            style={{ minHeight: '120px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={!newName.trim() || !newNotes.trim()}>
            Save Hook Template
          </button>
        </div>
      )}

      {hookLibrary.length === 0 && !isAdding ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No hook templates added yet. Click "+ Add Hook Template" to start.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.2rem' }}>
          {hookLibrary.map(hook => (
            <div key={hook.id} style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--panel-border)',
              borderRadius: '10px', padding: '1.2rem',
              display: 'flex', flexDirection: 'column'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{hook.name}</h3>
                <span style={{ fontSize: '0.75rem', background: 'rgba(244,114,182,0.15)', color: '#fbcfe8', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(244,114,182,0.3)' }}>
                  {hook.type}
                </span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5, flex: 1, whiteSpace: 'pre-wrap' }}>
                {hook.notes}
              </p>
              <div style={{ marginTop: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button onClick={() => handleEdit(hook)} style={{ background: 'none', border: 'none', color: '#fbcfe8', cursor: 'pointer', fontSize: '0.85rem' }}>
                  Edit
                </button>
                <button onClick={() => handleDelete(hook.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '0.85rem' }}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   THUMBNAIL STYLES VIEW
═══════════════════════════════════════════════ */
export function ThumbnailStylesView({ thumbnailStyles, setThumbnailStyles, activeThumbnailStyleId, setActiveThumbnailStyleId }) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newName, setNewName] = useState('');
  const [newRules, setNewRules] = useState('');

  const handleSave = () => {
    if (!newName.trim() || !newRules.trim()) return;
    if (editingId) {
      setThumbnailStyles(thumbnailStyles.map(b =>
        b.id === editingId ? { ...b, name: newName.trim(), rules: newRules.trim() } : b
      ));
      setEditingId(null);
    } else {
      setThumbnailStyles([
        ...thumbnailStyles,
        { id: Date.now().toString(), name: newName.trim(), rules: newRules.trim() }
      ]);
    }
    setIsAdding(false);
    setNewName('');
    setNewRules('');
  };

  const handleEdit = (style) => {
    setNewName(style.name);
    setNewRules(style.rules);
    setEditingId(style.id);
    setIsAdding(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this thumbnail style?")) {
      setThumbnailStyles(thumbnailStyles.filter(b => b.id !== id));
      if (activeThumbnailStyleId === id) setActiveThumbnailStyleId(null);
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>🖼️ Thumbnail Styles</h2>
          <p className="subtitle">Define the exact rules and psychology for the Thumbnail Strategist & Designer agents.</p>
        </div>
        <button className="btn" onClick={() => { setIsAdding(!isAdding); if (isAdding) setEditingId(null); }}>
          {isAdding ? 'Cancel' : '+ Add Thumbnail Style'}
        </button>
      </div>

      <div style={{ background: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.3)', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#fbcfe8', lineHeight: 1.6 }}>
        <strong>How to use this:</strong> Provide exact rules for visual concept, face zooming, contrast, and text overlays. The active style is strictly enforced by Agent 7 & Agent 8.
      </div>

      {isAdding && (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Thumbnail Style' : 'Add New Thumbnail Style'}</h3>
          <input
            type="text"
            className="input-field"
            placeholder="Style Name (e.g., Aggressive Clickbait, Minimal Premium)"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            style={{ marginBottom: '1rem' }}
          />
          <textarea
            className="input-field"
            placeholder="Thumbnail Rules. E.g. '1. Big Bold Text Overlay (3-4 words max)\n2. Emotion to Trigger (curiosity, shock)\n3. Frame selection guidelines...'"
            value={newRules}
            onChange={e => setNewRules(e.target.value)}
            style={{ minHeight: '120px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={!newName.trim() || !newRules.trim()}>
            Save Thumbnail Style
          </button>
        </div>
      )}

      {thumbnailStyles.length === 0 && !isAdding ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No thumbnail styles added yet. Click "+ Add Thumbnail Style" to start building.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.2rem' }}>
          {thumbnailStyles.map(style => {
            const isActive = activeThumbnailStyleId === style.id;
            return (
              <div key={style.id} style={{
                background: isActive ? 'rgba(236,72,153,0.1)' : 'rgba(255,255,255,0.04)',
                border: isActive ? '1px solid #ec4899' : '1px solid var(--panel-border)',
                borderRadius: '10px', padding: '1.2rem',
                boxShadow: isActive ? '0 0 15px rgba(236,72,153,0.2)' : 'none',
                display: 'flex', flexDirection: 'column'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{style.name}</h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => handleEdit(style)} style={{ background: 'none', border: 'none', color: '#fbcfe8', cursor: 'pointer', opacity: 0.7 }}>✏️</button>
                    <button onClick={() => handleDelete(style.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', opacity: 0.7 }}>🗑</button>
                  </div>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', whiteSpace: 'pre-wrap', lineHeight: 1.5, margin: 0, marginBottom: '1rem' }}>
                  {style.rules}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
                  {isActive ? (
                    <button className="btn" style={{ flex: 1, background: 'rgba(236,72,153,0.2)', border: '1px solid #ec4899', color: '#fbcfe8' }} onClick={() => setActiveThumbnailStyleId(null)}>
                      🖼️ Default Style (Click to unset)
                    </button>
                  ) : (
                    <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setActiveThumbnailStyleId(style.id)}>
                      Set as Default
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   EDITING STYLES VIEW
═══════════════════════════════════════════════ */
export function EditingStylesView({ editingStyles, setEditingStyles, activeEditingStyleId, setActiveEditingStyleId }) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newName, setNewName] = useState('');
  const [newRules, setNewRules] = useState('');

  const handleSave = () => {
    if (!newName.trim() || !newRules.trim()) return;
    if (editingId) {
      setEditingStyles(editingStyles.map(b =>
        b.id === editingId ? { ...b, name: newName.trim(), rules: newRules.trim() } : b
      ));
      setEditingId(null);
    } else {
      setEditingStyles([
        ...editingStyles,
        { id: Date.now().toString(), name: newName.trim(), rules: newRules.trim() }
      ]);
    }
    setIsAdding(false);
    setNewName('');
    setNewRules('');
  };

  const handleEdit = (style) => {
    setNewName(style.name);
    setNewRules(style.rules);
    setEditingId(style.id);
    setIsAdding(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this editing style?")) {
      setEditingStyles(editingStyles.filter(b => b.id !== id));
      if (activeEditingStyleId === id) setActiveEditingStyleId(null);
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>✂️ Editing Styles</h2>
          <p className="subtitle">Control the pacing, cuts, and retention strategies for the Video Editor Agent.</p>
        </div>
        <button className="btn" onClick={() => { setIsAdding(!isAdding); if (isAdding) setEditingId(null); }}>
          {isAdding ? 'Cancel' : '+ Add Editing Style'}
        </button>
      </div>

      <div style={{ background: 'rgba(14,165,233,0.1)', border: '1px solid rgba(14,165,233,0.3)', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#bae6fd', lineHeight: 1.6 }}>
        <strong>How to use this:</strong> Define pacing, sound effects, B-roll rules, and caption styles. The active style is strictly enforced by Agent 9 (Video Editor).
      </div>

      {isAdding && (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Editing Style' : 'Add New Editing Style'}</h3>
          <input
            type="text"
            className="input-field"
            placeholder="Style Name (e.g., High-Retention Short, Cinematic Doc)"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            style={{ marginBottom: '1rem' }}
          />
          <textarea
            className="input-field"
            placeholder="Editing Rules. E.g. '1. Pacing & Cut Rules (remove all dead air, jump cuts every 2.5-3s)\n2. SFX (subtle whooshes)\n3. Zoom on keywords...'"
            value={newRules}
            onChange={e => setNewRules(e.target.value)}
            style={{ minHeight: '120px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={!newName.trim() || !newRules.trim()}>
            Save Editing Style
          </button>
        </div>
      )}

      {editingStyles.length === 0 && !isAdding ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No editing styles added yet. Click "+ Add Editing Style" to start building.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.2rem' }}>
          {editingStyles.map(style => {
            const isActive = activeEditingStyleId === style.id;
            return (
              <div key={style.id} style={{
                background: isActive ? 'rgba(14,165,233,0.1)' : 'rgba(255,255,255,0.04)',
                border: isActive ? '1px solid #0ea5e9' : '1px solid var(--panel-border)',
                borderRadius: '10px', padding: '1.2rem',
                boxShadow: isActive ? '0 0 15px rgba(14,165,233,0.2)' : 'none',
                display: 'flex', flexDirection: 'column'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{style.name}</h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => handleEdit(style)} style={{ background: 'none', border: 'none', color: '#bae6fd', cursor: 'pointer', opacity: 0.7 }}>✏️</button>
                    <button onClick={() => handleDelete(style.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', opacity: 0.7 }}>🗑</button>
                  </div>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', whiteSpace: 'pre-wrap', lineHeight: 1.5, margin: 0, marginBottom: '1rem' }}>
                  {style.rules}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
                  {isActive ? (
                    <button className="btn" style={{ flex: 1, background: 'rgba(14,165,233,0.2)', border: '1px solid #0ea5e9', color: '#bae6fd' }} onClick={() => setActiveEditingStyleId(null)}>
                      ✂️ Default Style (Click to unset)
                    </button>
                  ) : (
                    <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setActiveEditingStyleId(style.id)}>
                      Set as Default
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   VIDEO FORMATS VIEW
═══════════════════════════════════════════════ */
export function VideoFormatsView({ videoFormats, setVideoFormats }) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newName, setNewName] = useState('');
  const [newBaseType, setNewBaseType] = useState('reel');
  const [newRules, setNewRules] = useState('');

  const handleSave = () => {
    if (!newName.trim() || !newBaseType.trim() || !newRules.trim()) return;
    if (editingId) {
      setVideoFormats(videoFormats.map(f =>
        f.id === editingId ? { ...f, name: newName.trim(), baseType: newBaseType.trim(), rules: newRules.trim() } : f
      ));
      setEditingId(null);
    } else {
      setVideoFormats([
        ...videoFormats,
        { id: Date.now().toString(), name: newName.trim(), baseType: newBaseType.trim(), rules: newRules.trim() }
      ]);
    }
    setIsAdding(false);
    setNewName('');
    setNewBaseType('reel');
    setNewRules('');
  };

  const handleEdit = (format) => {
    setNewName(format.name);
    setNewBaseType(format.baseType || 'reel');
    setNewRules(format.rules);
    setEditingId(format.id);
    setIsAdding(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this video format?")) {
      setVideoFormats(videoFormats.filter(f => f.id !== id));
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>🎬 Video Formats</h2>
          <p className="subtitle">Define different types of video structures (e.g. Educational, Relatable, Trend, BTS).</p>
        </div>
        <button className="btn" onClick={() => { setIsAdding(!isAdding); if (isAdding) setEditingId(null); }}>
          {isAdding ? 'Cancel' : '+ Add Format'}
        </button>
      </div>

      {isAdding && (
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Format' : 'Add New Format'}</h3>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Format Name (e.g., Educational Reels)"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              style={{ flex: 1, minWidth: '200px' }}
            />
            <select
              className="input-field"
              value={newBaseType}
              onChange={e => setNewBaseType(e.target.value)}
              style={{ flex: 1, minWidth: '200px', padding: '0.5rem' }}
            >
              <option value="reel">Standard Reel (Monologue)</option>
              <option value="consultation">Consultation (Reality Interaction)</option>
            </select>
          </div>
          <textarea
            className="input-field"
            placeholder="Specific Rules for this format. E.g. 'Focus heavily on teaching...'"
            value={newRules}
            onChange={e => setNewRules(e.target.value)}
            style={{ minHeight: '120px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={!newName.trim() || !newBaseType.trim() || !newRules.trim()}>
            Save Format
          </button>
        </div>
      )}

      {videoFormats.length === 0 && !isAdding ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No formats added yet. Click "+ Add Format" to start building.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.2rem' }}>
          {videoFormats.map(format => (
            <div key={format.id} style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--panel-border)',
              borderRadius: '10px', padding: '1.2rem',
              display: 'flex', flexDirection: 'column'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{format.baseType === 'consultation' ? '🎥' : '✨'} {format.name}</h3>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => handleEdit(format)} style={{ background: 'none', border: 'none', color: '#fde68a', cursor: 'pointer', opacity: 0.7 }}>✏️</button>
                  <button onClick={() => handleDelete(format.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', opacity: 0.7 }}>🗑</button>
                </div>
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <span style={{ fontSize: '0.75rem', background: 'rgba(139,92,246,0.15)', color: '#ddd6fe', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(139,92,246,0.3)' }}>
                  Base: {format.baseType === 'consultation' ? 'Consultation Docs' : 'Standard Reel'}
                </span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', whiteSpace: 'pre-wrap', lineHeight: 1.5, margin: 0 }}>
                {format.rules}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
