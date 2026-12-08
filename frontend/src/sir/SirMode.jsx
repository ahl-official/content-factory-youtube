import { useState, useRef, useEffect } from 'react';

/**
 * Simple markdown-lite formatter for Sir Mode chat bubbles
 * (handles **bold** and line breaks cleanly without heavy dependencies).
 */
function FormatReply({ text }) {
  if (!text) return null;
  const lines = text.split('\n');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', lineHeight: 1.55 }}>
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} style={{ height: '0.25rem' }} />;
        const parts = line.split(/(\*\*.*?\*\*)/g);
        return (
          <div key={i}>
            {parts.map((part, j) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={j} style={{ color: '#f8fafc', fontWeight: 700 }}>
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <span key={j}>{part}</span>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function SirMode({
  apiUrl,
  topics,
  onSyncTopic,
  sirStyleGuide,
  activeBrandVoice,
  activeAudience,
  onExitSirMode,
}) {
  const [activeTopicId, setActiveTopicId] = useState(null);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        "**Hey Sir 👋 Ready when you are.**\n\nTap the mic or type any raw idea while you're on the move. I'll suggest how we can **upgrade it**, give you **2–3 angles**, and save everything straight to the Content Factory board for your team.",
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [error, setError] = useState('');
  const [showRecent, setShowRecent] = useState(false);
  const [strategistMode, setStrategistMode] = useState('auto');

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const chatEndRef = useRef(null);

  const activeTopic = topics.find((t) => t.id === activeTopicId) || null;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending, isGeneratingScript]);

  // Clean up speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = (text) => {
    if (!window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/\*\*/g, '').replace(/[#*_`]/g, '');
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  const startNewIdea = () => {
    stopSpeaking();
    setActiveTopicId(null);
    setMessages([
      {
        role: 'assistant',
        content:
          "**Fresh slate, Sir 🎯**\n\nDrop your next idea — voice or text. What are we thinking?",
      },
    ]);
    setError('');
  };

  const loadExistingTopic = (topic) => {
    stopSpeaking();
    setActiveTopicId(topic.id);
    const history =
      topic.chatHistory && topic.chatHistory.length > 0
        ? topic.chatHistory
        : [
            {
              role: 'assistant',
              content: `**Loaded "${topic.title}"**${topic.sirFeedback ? `\n\nYour last note: _"${topic.sirFeedback}"_` : ''}\n\nWant to upgrade this angle or write the script?`,
            },
          ];
    setMessages(history);
    setShowRecent(false);
    setError('');
  };

  const sendMessage = async (textOverride) => {
    const text = (textOverride !== undefined ? textOverride : inputText).trim();
    if (!text || isSending) return;

    setError('');
    if (textOverride === undefined) setInputText('');

    const userMsg = { role: 'user', content: text };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setIsSending(true);

    try {
      // Send only real conversation turns (skip the initial static greeting if it's the very first message)
      const apiMessages = nextMessages
        .filter((m, idx) => !(idx === 0 && m.role === 'assistant'))
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch(`${apiUrl}/sir/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          sirStyleGuide,
          brandVoice: activeBrandVoice,
          targetAudience: activeAudience
            ? `${activeAudience.name}: ${activeAudience.notes || ''}`
            : undefined,
          strategistMode: strategistMode === 'auto' ? undefined : strategistMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);

      const replyText = data.reply || 'Got it, Sir. Let us refine that angle.';
      const updatedMessages = [...nextMessages, { role: 'assistant', content: replyText }];
      setMessages(updatedMessages);

      if (autoSpeak) {
        speakText(replyText);
      }

      // Sync to shared Content Factory database (topics)
      const fallbackTitle =
        text.length > 48 ? text.slice(0, 48).trim() + '...' : text;
      const syncedId = onSyncTopic({
        topicId: activeTopicId,
        title: data.topicTitle || activeTopic?.title || fallbackTitle,
        chatHistory: updatedMessages,
        sirFeedback: activeTopic?.sirFeedback
          ? `${activeTopic.sirFeedback}\n${text}`
          : text,
        status: activeTopic?.scriptVersions?.length ? activeTopic.status : 'sir_responded',
      });

      if (!activeTopicId && syncedId) {
        setActiveTopicId(syncedId);
      }
    } catch (err) {
      setError(err.message || 'Could not reach Content Factory server');
    } finally {
      setIsSending(false);
    }
  };

  const handleLockAndWriteScript = async () => {
    if (isGeneratingScript || isSending) return;
    setError('');
    setIsGeneratingScript(true);

    try {
      const userNotes = messages
        .filter((m) => m.role === 'user')
        .map((m) => m.content)
        .join('\n');

      const discussionContext = messages
        .filter((m, idx) => !(idx === 0 && m.role === 'assistant'))
        .map((m) => `${m.role === 'user' ? 'Sir' : 'Agents'}: ${m.content}`)
        .join('\n\n');

      const topicTitle =
        activeTopic?.title ||
        (userNotes ? userNotes.slice(0, 50).trim() : 'Sir Walk & Talk Idea');

      const res = await fetch(`${apiUrl}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topicTitle,
          context: discussionContext,
          transcript: userNotes,
          sirStyleGuide,
          targetAudience: activeAudience
            ? `${activeAudience.name}: ${activeAudience.notes || ''}`
            : undefined,
          brandVoice: activeBrandVoice,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);

      const newScript = data.script;
      const scriptMsg = {
        role: 'assistant',
        content: `**✅ 10/10 Script Locked & Saved to Board!**\n\n${newScript}`,
        isScript: true,
      };
      const updatedMessages = [...messages, scriptMsg];
      setMessages(updatedMessages);

      const syncedId = onSyncTopic({
        topicId: activeTopicId,
        title: topicTitle,
        chatHistory: updatedMessages,
        sirFeedback: userNotes,
        newScript,
        status: 'script_ready',
      });
      if (!activeTopicId && syncedId) {
        setActiveTopicId(syncedId);
      }
    } catch (err) {
      setError('Script generation failed: ' + err.message);
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const toggleRecording = async () => {
    setError('');
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    stopSpeaking();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (blob.size < 500) return;

        setIsTranscribing(true);
        try {
          const formData = new FormData();
          formData.append('audio', blob, 'sir-voice.webm');
          const res = await fetch(`${apiUrl}/transcribe`, {
            method: 'POST',
            body: formData,
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Transcription failed');
          if (data.text) {
            await sendMessage(data.text);
          }
        } catch (err) {
          setError('Voice transcription failed: ' + err.message);
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (err) {
      setError('Microphone access denied or unavailable. You can type your idea below.');
    }
  };

  const hasUserMessages = messages.some((m) => m.role === 'user');

  return (
    <div
      style={{
        maxWidth: '720px',
        margin: '0 auto',
        minHeight: 'calc(100vh - 2rem)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        paddingBottom: '1rem',
      }}
    >
      {/* ── Top Bar ── */}
      <div
        className="glass-panel"
        style={{
          padding: '0.85rem 1.1rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ fontSize: '1.4rem' }}>🎙️</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#f8fafc' }}>
              Sir's Walk &amp; Talk
            </div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              {activeTopic
                ? `Synced to Board: "${activeTopic.title}"`
                : 'Auto-syncs to Content Factory Board'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className={`btn ${autoSpeak ? '' : 'btn-secondary'}`}
            style={{ padding: '0.4rem 0.7rem', fontSize: '0.8rem' }}
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) stopSpeaking();
            }}
            title="Auto-read agent replies aloud"
          >
            {autoSpeak ? '🔊 Voice ON' : '🔇 Voice OFF'}
          </button>

          {topics.length > 0 && (
            <button
              className="btn btn-secondary"
              style={{ padding: '0.4rem 0.7rem', fontSize: '0.8rem' }}
              onClick={() => setShowRecent((v) => !v)}
            >
              📂 Ideas ({topics.length})
            </button>
          )}

          <button
            className="btn btn-secondary"
            style={{ padding: '0.4rem 0.7rem', fontSize: '0.8rem' }}
            onClick={startNewIdea}
          >
            + New
          </button>

          <button
            className="btn btn-secondary"
            style={{ padding: '0.4rem 0.7rem', fontSize: '0.8rem', opacity: 0.8 }}
            onClick={onExitSirMode}
          >
            Full Studio
          </button>
        </div>
      </div>

      {/* ── Optional Recent Ideas Picker ── */}
      {showRecent && (
        <div
          className="glass-panel"
          style={{
            padding: '0.75rem 1rem',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.45rem',
            maxHeight: '160px',
            overflowY: 'auto',
          }}
        >
          {topics
            .slice()
            .reverse()
            .slice(0, 12)
            .map((t) => (
              <button
                key={t.id}
                className={`btn ${t.id === activeTopicId ? '' : 'btn-secondary'}`}
                style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
                onClick={() => loadExistingTopic(t)}
              >
                {t.title}
              </button>
            ))}
        </div>
      )}

      {/* ── Conversational Feed ── */}
      <div
        className="glass-panel"
        style={{
          flex: 1,
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
          overflowY: 'auto',
          minHeight: '380px',
          maxHeight: 'calc(100vh - 280px)',
        }}
      >
        {messages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={idx}
              style={{
                alignSelf: isUser ? 'flex-end' : 'flex-start',
                maxWidth: isUser ? '85%' : '92%',
                background: isUser
                  ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                  : msg.isScript
                  ? 'rgba(16, 185, 129, 0.12)'
                  : 'rgba(255, 255, 255, 0.06)',
                border: msg.isScript
                  ? '1px solid rgba(16, 185, 129, 0.35)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                padding: '0.85rem 1rem',
                color: '#e2e8f0',
                fontSize: '0.95rem',
              }}
            >
              {!isUser && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.35rem',
                    fontSize: '0.75rem',
                    color: '#94a3b8',
                  }}
                >
                  <span>🤖 Content Factory Team</span>
                  <button
                    onClick={() => speakText(msg.content)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#a5b4fc',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      padding: 0,
                    }}
                  >
                    🔊 Listen
                  </button>
                </div>
              )}
              <FormatReply text={msg.content} />
            </div>
          );
        })}

        {(isSending || isTranscribing || isGeneratingScript) && (
          <div
            style={{
              alignSelf: 'flex-start',
              background: 'rgba(255,255,255,0.05)',
              borderRadius: '14px',
              padding: '0.7rem 1rem',
              color: '#a5b4fc',
              fontSize: '0.9rem',
            }}
          >
            {isTranscribing
              ? '🎙️ Listening & transcribing...'
              : isGeneratingScript
              ? '✨ Writing & auditing your 10/10 script...'
              : '💭 Team is brainstorming angles...'}
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* ── Quick-Tap Chips ── */}
      {hasUserMessages && !isSending && !isGeneratingScript && (
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            className="btn btn-secondary"
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem', borderRadius: '999px' }}
            onClick={() => sendMessage('Upgrade this idea and make it 10x sharper.')}
          >
            🔥 Upgrade this idea
          </button>
          <button
            className="btn btn-secondary"
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem', borderRadius: '999px' }}
            onClick={() => sendMessage('Give me 3 completely different hooks for this.')}
          >
            🪝 3 different hooks
          </button>
          <button
            className="btn btn-secondary"
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem', borderRadius: '999px' }}
            onClick={() => sendMessage('What visual prop or live demo can we show on camera?')}
          >
            🧪 Add prop / demo
          </button>
          <button
            className="btn"
            style={{
              padding: '0.45rem 0.95rem',
              fontSize: '0.82rem',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, #10b981, #059669)',
            }}
            onClick={handleLockAndWriteScript}
          >
            ✨ Lock &amp; Write 10/10 Script
          </button>
        </div>
      )}

      {error && (
        <div
          style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#fca5a5',
            padding: '0.6rem 0.9rem',
            borderRadius: '10px',
            fontSize: '0.85rem',
            textAlign: 'center',
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {/* ── Strategist Mode Pills for Sir ── */}
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        {[
          { id: 'auto', label: '✨ Auto' },
          { id: 'already_shot', label: '🎥 Already Shot' },
          { id: 'outliers', label: '📈 Outliers' },
          { id: 'base_ideation', label: '💡 Base Ideas' },
          { id: 'audit_manual', label: '🔍 Audit Idea' },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            className={`btn ${strategistMode === m.id ? '' : 'btn-secondary'}`}
            onClick={() => setStrategistMode(m.id)}
            style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem', borderRadius: '999px' }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* ── Bottom Voice + Text Input Bar ── */}
      <div
        className="glass-panel"
        style={{
          padding: '0.75rem',
          display: 'flex',
          gap: '0.6rem',
          alignItems: 'center',
        }}
      >
        <button
          onClick={toggleRecording}
          disabled={isSending || isTranscribing}
          title={isRecording ? 'Tap to stop & send' : 'Tap to speak your idea'}
          style={{
            width: '54px',
            height: '54px',
            borderRadius: '50%',
            border: 'none',
            cursor: 'pointer',
            flexShrink: 0,
            fontSize: '1.4rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: isRecording
              ? 'linear-gradient(135deg, #ef4444, #dc2626)'
              : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            color: '#fff',
            boxShadow: isRecording
              ? '0 0 0 6px rgba(239, 68, 68, 0.25)'
              : '0 4px 14px rgba(99, 102, 241, 0.35)',
            transition: 'all 0.2s ease',
          }}
        >
          {isRecording ? '⏹️' : '🎙️'}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder={
            isRecording
              ? 'Listening... tap stop when done'
              : 'Speak or type your idea here, Sir...'
          }
          disabled={isRecording || isSending}
          style={{
            flex: 1,
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '12px',
            padding: '0.85rem 1rem',
            color: '#f8fafc',
            fontSize: '0.95rem',
            outline: 'none',
          }}
        />

        <button
          className="btn"
          onClick={() => sendMessage()}
          disabled={!inputText.trim() || isSending || isRecording}
          style={{
            padding: '0.85rem 1.2rem',
            borderRadius: '12px',
            fontWeight: 600,
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}
