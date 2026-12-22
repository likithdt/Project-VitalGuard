import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API, { displayDate, getApiBaseUrl } from '../services/api';

function getSuggestedPrompts(role) {
  const r = (role || '').toUpperCase();
  if (r === 'FAMILY_MEMBER') {
    return [
      'Summarize linked patient vitals',
      'Warning signs to watch for',
      'When should I trigger SOS?',
    ];
  }
  if (r === 'DOCTOR' || r === 'HOSPITAL_ADMIN') {
    return [
      'Summarize active SOS queue',
      'Critical triage stabilization tips',
      'SpO2 < 90% protocol',
    ];
  }
  if (r === 'AMBULANCE_DRIVER') {
    return [
      'Active dispatch status check',
      'Pre-arrival patient prep steps',
      'Severe chest pain transit care',
    ];
  }
  if (r === 'SYSTEM_ADMIN' || r === 'ADMIN') {
    return [
      'Active emergency queue overview',
      'What triggers automatic SOS?',
      'Explain VitalGuard triage scoring',
    ];
  }
  return [
    '💓 I feel racing heart palpitations',
    'Explain my SpO2 level',
    'When should I trigger SOS?',
  ];
}

function parseSseBuffer(buffer, onEvent) {
  const blocks = buffer.split(/\r?\n\r?\n/);
  const remainder = blocks.pop() ?? '';
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataLines = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length > 0) {
      const rawData = dataLines.join('\n');
      try {
        onEvent(eventName, JSON.parse(rawData));
      } catch {
        onEvent(eventName, { text: rawData });
      }
    }
  }
  return remainder;
}

function renderInlineBold(line, keyPrefix) {
  const parts = String(line).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-t-${idx}`}>{part}</span>;
  });
}

function renderFormattedText(text) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={`sp-${idx}`} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={`li-${idx}`} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1 h-1 rounded-full bg-current opacity-60 shrink-0" />
              <span>{renderInlineBold(trimmed.slice(2), `li-${idx}`)}</span>
            </div>
          );
        }
        return <p key={`p-${idx}`}>{renderInlineBold(line, `p-${idx}`)}</p>;
      })}
    </div>
  );
}

export const GeminiChatbotPanel = ({
  patientUid,
  latestVital = null,
  persistedMessages = null,
  onHistoryUpdated,
  onClose,
  compact = false,
  title = 'Med-AI Assistant',
  subtitle = 'Primary Assistant • Powered by Gemini',
  onTriggerSos,
  fallbackEvaluator,
  variant = 'default',
}) => {
  const isGlass = variant === 'glass';
  const auth = useAuth() || {};
  const user = auth.user;
  const targetUid = patientUid || user?.uid || '';
  const [messages, setMessages] = useState(() =>
    Array.isArray(persistedMessages) ? persistedMessages : []
  );
  const [input, setInput] = useState('');
  const [streamingReply, setStreamingReply] = useState('');
  const [pendingUserMsg, setPendingUserMsg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const scrollRef = useRef(null);

  const suggestedPrompts = useMemo(() => getSuggestedPrompts(user?.role), [user?.role]);

  useEffect(() => {
    if (Array.isArray(persistedMessages)) {
      setMessages(persistedMessages);
    }
  }, [persistedMessages]);

  useEffect(() => {
    if (Array.isArray(persistedMessages) || !targetUid) return;
    let active = true;
    API.get(`/ai/chat/history?patientUid=${encodeURIComponent(targetUid)}`)
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setMessages(res.data);
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [persistedMessages, targetUid]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, pendingUserMsg, streamingReply, loading]);

  const sendMessage = async (textOverride) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || loading) return;

    setErrorMsg('');
    setPendingUserMsg({
      id: -Date.now(),
      sender: 'USER',
      message: trimmed,
      createdAt: new Date().toISOString(),
    });
    setStreamingReply('');
    if (textOverride === undefined) setInput('');
    setLoading(true);

    try {
      const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
      const baseUrl = getApiBaseUrl().replace(/\/$/, '');
      const res = await fetch(`${baseUrl}/ai/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: trimmed,
          vitals: latestVital || undefined,
          patientUid: targetUid || undefined,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('text/event-stream')) {
        let errText = 'Unable to reach Med-AI by Gemini.';
        try {
          const errJson = await res.json();
          if (errJson?.error) errText = errJson.error;
        } catch {
          // ignore json parse failure
        }
        throw new Error(errText);
      }

      if (!res.body) {
        throw new Error('Streaming response unavailable.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamError = '';
      let donePayload = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        buffer = parseSseBuffer(buffer, (eventName, payload) => {
          if (eventName === 'delta' && payload?.text) {
            setStreamingReply((prev) => prev + payload.text);
          } else if (eventName === 'done') {
            donePayload = payload;
          } else if (eventName === 'error') {
            streamError = payload?.error || 'Gemini chat request failed.';
          }
        });
      }

      if (buffer.trim()) {
        parseSseBuffer(`${buffer}\n\n`, (eventName, payload) => {
          if (eventName === 'done') donePayload = payload;
          else if (eventName === 'error') streamError = payload?.error || 'Gemini chat request failed.';
        });
      }

      if (streamError) {
        throw new Error(streamError);
      }

      if (donePayload && Array.isArray(donePayload.messages)) {
        setMessages(donePayload.messages);
      }
      setPendingUserMsg(null);
      setStreamingReply('');
      if (onHistoryUpdated) onHistoryUpdated(donePayload?.messages || null);
    } catch (err) {
      setStreamingReply('');
      if (typeof fallbackEvaluator === 'function') {
        const fallback = fallbackEvaluator(trimmed);
        setMessages((prev) => [
          ...prev,
          {
            id: `usr-${Date.now()}`,
            sender: 'USER',
            message: trimmed,
            createdAt: new Date().toISOString(),
          },
          {
            id: `ai-${Date.now() + 1}`,
            sender: 'ASSISTANT',
            message: fallback.text,
            urgent: fallback.urgent,
            createdAt: new Date().toISOString(),
          },
        ]);
        setPendingUserMsg(null);
        setErrorMsg(
          err?.message ? `${err.message} (Switched to local triage advisory.)` : ''
        );
      } else {
        setPendingUserMsg(null);
        setErrorMsg(err?.message || 'Failed to generate Gemini response.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    if (!targetUid || clearing || loading) return;
    setClearing(true);
    setErrorMsg('');
    try {
      await API.delete(`/ai/chat/history?patientUid=${encodeURIComponent(targetUid)}`);
      setMessages([]);
      setPendingUserMsg(null);
      setStreamingReply('');
      if (onHistoryUpdated) onHistoryUpdated([]);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || 'Unable to clear chat history.');
    } finally {
      setClearing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const displayedMessages = useMemo(() => {
    const list = [...messages];
    if (pendingUserMsg) list.push(pendingUserMsg);
    return list;
  }, [messages, pendingUserMsg]);

  const contextSubtitle =
    subtitle ||
    (latestVital
      ? `Gemini Med-AI · HR ${latestVital.heartRate} bpm · SpO2 ${latestVital.spo2}%`
      : `Gemini Med-AI · ${(user?.role || 'CLINICAL').replace(/_/g, ' ')} Context`);

  return (
    <div
      className={`overflow-hidden flex flex-col ${
        isGlass
          ? `bg-white/90 backdrop-blur-xl border border-white rounded-[28px] ${
              compact ? 'h-[520px] shadow-[0_28px_60px_-20px_rgba(15,23,42,0.35)]' : 'h-[620px] shadow-[0_18px_40px_-24px_rgba(15,23,42,0.2)]'
            }`
          : `bg-white border border-slate-200 rounded-xl ${compact ? 'h-[520px] shadow-2xl' : 'h-[560px]'}`
      }`}
    >
      {/* Header */}
      <div
        className={`px-4 sm:px-5 py-3.5 border-b flex items-center justify-between gap-2 ${
          isGlass
            ? 'border-slate-100/90 bg-white/70'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 flex items-center justify-center shrink-0 ${
              isGlass
                ? 'rounded-full text-white shadow-sm'
                : 'rounded-lg bg-teal-50 text-teal-700'
            }`}
            style={
              isGlass
                ? { background: 'linear-gradient(135deg, #4E6B8A 0%, #8695A3 55%, #C9A996 100%)' }
                : undefined
            }
          >
            {isGlass ? <Sparkles className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900 truncate">{title}</h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold ${
                  isGlass
                    ? 'rounded-full bg-[#0B0E14] text-amber-300'
                    : 'rounded bg-teal-50 text-teal-700'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5" />
                Live
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">{contextSubtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onTriggerSos && (
            <button
              type="button"
              onClick={onTriggerSos}
              className={`inline-flex items-center gap-1 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                isGlass ? 'rounded-full shadow-sm' : 'rounded-lg'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Immediate SOS</span>
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              disabled={clearing || loading}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Gemini Chatbot"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 bg-slate-50/60"
      >
        {displayedMessages.length === 0 && !loading && (
          <div className="space-y-3">
            <div className="flex justify-start">
              <div className="max-w-[85%] px-4 py-3 rounded-xl text-sm leading-relaxed bg-white border border-slate-200 text-slate-700">
                Hello {user?.fullName?.split(' ')[0] || 'there'} — I am VitalGuard Med-AI powered by
                Gemini. Ask about vital telemetry, symptom triage guidance, or active emergency
                workflows.
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestedPrompts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  disabled={loading}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-200 hover:text-teal-800 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {displayedMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === 'USER' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`med-ai-bubble max-w-[82%] px-4 py-2.5 text-sm leading-relaxed ${
                msg.sender === 'USER'
                  ? isGlass
                    ? 'rounded-[20px] rounded-br-md bg-[#0B0E14] text-white'
                    : 'rounded-xl bg-teal-700 text-white'
                  : isGlass
                  ? 'rounded-[20px] rounded-bl-md bg-white border border-slate-200/70 text-slate-800 shadow-xs'
                  : 'rounded-xl bg-white border border-slate-200 text-slate-800'
              }`}
            >
              {msg.sender === 'USER' ? (
                <div className="whitespace-pre-line">{msg.message}</div>
              ) : (
                renderFormattedText(msg.message)
              )}
              {msg.urgent && onTriggerSos && (
                <button
                  type="button"
                  onClick={onTriggerSos}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>TRIGGER EMERGENCY SOS DISPATCH NOW</span>
                </button>
              )}
              {msg.createdAt && (
                <p
                  className={`mt-1 text-[10px] ${msg.sender === 'USER' ? 'text-teal-100/80' : 'text-slate-400'
                    }`}
                >
                  {displayDate(msg.createdAt)}
                </p>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="max-w-[82%] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm leading-relaxed text-slate-800">
              {streamingReply ? (
                renderFormattedText(streamingReply)
              ) : (
                <span className="text-xs text-slate-500">
                  Med-AI is analyzing VitalGuard context...
                </span>
              )}
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {!compact && displayedMessages.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-100 bg-white flex flex-wrap gap-1.5">
          {suggestedPrompts.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              disabled={loading}
              className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className={`p-3.5 sm:p-4 border-t flex gap-2 ${
          isGlass ? 'border-slate-100 bg-white/80' : 'border-slate-200 bg-white'
        }`}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Med-AI about vitals, symptoms, or triage..."
          aria-label="Ask Med-AI by Gemini Chatbot"
          className={`flex-1 min-w-0 px-4 py-2.5 border border-slate-200 text-sm focus:outline-none focus:ring-2 ${
            isGlass
              ? 'rounded-full bg-slate-50/90 focus:ring-indigo-500/20 focus:border-indigo-400'
              : 'rounded-lg focus:ring-teal-600/20 focus:border-teal-700'
          }`}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0 ${
            isGlass
              ? 'rounded-full bg-[#0B0E14] hover:bg-slate-800'
              : 'rounded-lg bg-teal-700 hover:bg-teal-800'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};

export const FloatingGeminiChatbot = ({ hidden = false, patientContext = null, variant = 'default' }) => {
  const auth = useAuth() || {};
  const user = auth.user;
  const [open, setOpen] = useState(false);
  const isGlass = variant === 'glass';

  if (hidden || !user) return null;

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div className="w-[min(390px,calc(100vw-2rem))]">
          <GeminiChatbotPanel
            compact
            variant={variant}
            latestVital={patientContext?.latestVital || null}
            patientUid={patientContext?.patientUid}
            onClose={() => setOpen(false)}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Med-AI Gemini Chatbot"
          className={`inline-flex items-center gap-2 px-4 py-3 rounded-full text-white text-xs font-semibold shadow-lg hover:shadow-xl transition-all cursor-pointer ${
            isGlass
              ? 'bg-emerald-600 hover:bg-emerald-700 shadow-[0_12px_28px_-10px_rgba(5,150,105,0.55)] ring-1 ring-emerald-300/40'
              : 'bg-teal-700 hover:bg-teal-800'
          }`}
        >
          {isGlass ? <Sparkles className="w-4 h-4 text-emerald-100" /> : <MessageSquare className="w-4 h-4" />}
          <span>Med-AI by Gemini</span>
        </button>
      )}
    </div>
  );
};

export default GeminiChatbotPanel;
