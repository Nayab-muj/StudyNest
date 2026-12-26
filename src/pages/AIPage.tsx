import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  FileText,
  FileUp,
  Layers,
  Loader2,
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { MarkdownView } from '../components/MarkdownView';
import type { AIMessage, ExplanationStyle } from '../lib/types';

interface AttachedDoc {
  title: string;
  text?: string;
  mimeType?: string;
  base64Data?: string;
}

interface SummaryResult {
  title: string;
  overview: string;
  keyConcepts: Array<{ term: string; explanation: string }>;
  examTakeaways: string[];
  practiceQuestions: string[];
}

interface FlashcardDeckResult {
  title: string;
  cards: Array<{ front: string; back: string }>;
}

interface QuizResult {
  title: string;
  questions: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

const STYLES: Array<{ id: ExplanationStyle; label: string }> = [
  { id: 'beginner', label: 'Beginner friendly' },
  { id: 'simple', label: 'Simple English' },
  { id: 'detailed', label: 'Detailed' },
  { id: 'exam_ready', label: 'Exam-ready' },
  { id: 'step_by_step', label: 'Step-by-step' },
];

const QUICK_PROMPTS = [
  'Explain Big-O notation with everyday analogies',
  'Compare 2NF, 3NF, and BCNF with a quick table',
  'Walk through deadlock prevention step by step',
  'Give me 5 exam-ready tips to revise a chapter in 1 hour',
];

async function parseJsonResponse(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      res.ok
        ? 'Received an unexpected non-JSON response from the server.'
        : `Server error (${res.status}). Please try again.`,
    );
  }
}

async function readStudyFile(file: File): Promise<AttachedDoc> {
  const maxBytes = 6 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('File must be 6 MB or smaller.');
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type === 'text/plain') {
    const text = (await file.text()).slice(0, 32000);
    return { title: file.name, text };
  }
  if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });
    return { title: file.name, mimeType: file.type, base64Data };
  }
  throw new Error('Supported formats: PDF, TXT, Markdown (.md), PNG, or JPG.');
}

export function AIPage() {
  const {
    subjects,
    aiConversations,
    createConversation,
    updateConversation,
    deleteConversation,
    loadMessages,
    saveMessage,
    clearMessages,
    addNote,
    addFlashcardsBatch,
    logQuizAttempt,
  } = useStudyData();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'chat' | 'kit'>('chat');

  // Chat state
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [input, setInput] = useState('');
  const [style, setStyle] = useState<ExplanationStyle>('simple');
  const [subjectId, setSubjectId] = useState('');
  const [attachedDoc, setAttachedDoc] = useState<AttachedDoc | null>(null);
  const [sending, setSending] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [chatError, setChatError] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const skipLoadConvRef = useRef<string | null>(null);

  // Study Kit state
  const [kitMode, setKitMode] = useState<'summary' | 'flashcards' | 'quiz' | 'revision_notes'>('summary');
  const [kitTopic, setKitTopic] = useState('');
  const [kitSubjectId, setKitSubjectId] = useState('');
  const [kitDoc, setKitDoc] = useState<AttachedDoc | null>(null);
  const [kitLoading, setKitLoading] = useState(false);
  const [kitError, setKitError] = useState('');
  const [kitIsSourceBased, setKitIsSourceBased] = useState(false);
  const [summaryRes, setSummaryRes] = useState<SummaryResult | null>(null);
  const [flashcardRes, setFlashcardRes] = useState<FlashcardDeckResult | null>(null);
  const [quizRes, setQuizRes] = useState<QuizResult | null>(null);
  const [notesRes, setNotesRes] = useState<{ title: string; markdown: string } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const dedupeMessages = (list: AIMessage[]): AIMessage[] => {
    const seen = new Set<string>();
    const out: AIMessage[] = [];
    for (const m of list) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        out.push(m);
      }
    }
    return out;
  };

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    if (skipLoadConvRef.current === activeConvId) {
      skipLoadConvRef.current = null;
      return;
    }
    const conv = aiConversations.find((c) => c.id === activeConvId);
    if (conv) {
      setStyle(conv.style);
      setSubjectId(conv.subjectId);
    }
    let cancelled = false;
    setLoadingMsgs(true);
    loadMessages(activeConvId)
      .then((loaded) => {
        if (!cancelled) {
          setMessages(dedupeMessages(loaded));
        }
      })
      .catch(() => {
        if (!cancelled) showToast('Unable to load conversation messages.', 'error');
      })
      .finally(() => {
        if (!cancelled) setLoadingMsgs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeConvId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>, target: 'chat' | 'kit') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await readStudyFile(file);
      if (target === 'chat') {
        setAttachedDoc(parsed);
      } else {
        setKitDoc(parsed);
      }
      showToast(`Attached ${file.name}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid file.', 'error');
    }
  };

  const sendPrompt = async (promptText: string, isRegenerate = false) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;
    setChatError('');
    setSending(true);

    try {
      let convId = activeConvId;
      if (!convId) {
        convId = await createConversation({
          title: trimmed.slice(0, 60),
          subjectId,
          style,
          sourceTitle: attachedDoc?.title || '',
          sourceText: attachedDoc?.text || '',
        });
        skipLoadConvRef.current = convId;
        setActiveConvId(convId);
      }

      const historyPayload = (isRegenerate ? messages.slice(0, -1) : messages)
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      if (!isRegenerate) {
        const userMsg = await saveMessage(convId, {
          role: 'user',
          content: trimmed,
          isSourceBased: Boolean(attachedDoc),
          style,
        });
        setMessages((prev) => dedupeMessages([...prev, userMsg]));
        setInput('');
      }

      const subName = subjects.find((s) => s.id === subjectId)?.name;
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: trimmed,
          style,
          subjectName: subName,
          history: historyPayload,
          sourceDocument: attachedDoc || undefined,
        }),
      });
      const data = await parseJsonResponse(res);
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'AI request failed.');
      }

      const assistantMsg = await saveMessage(convId, {
        role: 'assistant',
        content: typeof data.reply === 'string' ? data.reply : 'No response received.',
        isSourceBased: Boolean(data.isSourceBased),
        style,
      });

      setMessages((prev) =>
        dedupeMessages(isRegenerate ? [...prev.slice(0, -1), assistantMsg] : [...prev, assistantMsg]),
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Something went wrong calling StudyNest AI.');
    } finally {
      setSending(false);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      sendPrompt(lastUser.content, true);
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setChatError('');
    setInput('');
  };

  const handleClearConv = async () => {
    if (!activeConvId) return;
    await clearMessages(activeConvId);
    setMessages([]);
    showToast('Conversation cleared.', 'info');
  };

  const handleSaveReplyAsNote = async (content: string) => {
    try {
      await addNote({
        subjectId,
        title: `AI Study Note · ${new Date().toLocaleDateString()}`,
        content,
        tags: ['ai-notes'],
        pinned: false,
        favorite: false,
        archived: false,
        attachmentNames: [],
      });
      showToast('Saved response to Notes.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save note.', 'error');
    }
  };

  const handleGenerateKit = async (e: FormEvent) => {
    e.preventDefault();
    if (!kitDoc && !kitTopic.trim()) {
      setKitError('Enter a topic or upload a PDF/document first.');
      return;
    }
    setKitError('');
    setKitLoading(true);
    setSummaryRes(null);
    setFlashcardRes(null);
    setQuizRes(null);
    setNotesRes(null);
    setQuizAnswers({});
    setQuizSubmitted(false);

    try {
      const subName = subjects.find((s) => s.id === kitSubjectId)?.name;
      const res = await fetch('/api/ai/generate-study-kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: kitMode,
          topic: kitTopic.trim() || undefined,
          subjectName: subName,
          count: 6,
          sourceDocument: kitDoc || undefined,
        }),
      });
      const json = await parseJsonResponse(res);
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Failed to generate study kit.');

      setKitIsSourceBased(Boolean(json.isSourceBased));
      if (kitMode === 'summary') setSummaryRes(json.data as SummaryResult);
      else if (kitMode === 'flashcards') setFlashcardRes(json.data as FlashcardDeckResult);
      else if (kitMode === 'quiz') setQuizRes(json.data as QuizResult);
      else setNotesRes(json.data as { title: string; markdown: string });
    } catch (err) {
      setKitError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setKitLoading(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quizRes) return;
    const total = quizRes.questions.length;
    const correct = quizRes.questions.reduce(
      (acc, q, i) => acc + (quizAnswers[i] === q.correctIndex ? 1 : 0),
      0,
    );
    const score = Math.round((correct / Math.max(1, total)) * 100);
    setQuizSubmitted(true);
    try {
      await logQuizAttempt({
        subjectId: kitSubjectId,
        title: quizRes.title || kitTopic || 'Practice Quiz',
        score,
        totalQuestions: total,
        correctAnswers: correct,
      });
      showToast(`Score saved: ${correct}/${total} (${score}%)`, 'success');
    } catch {
      // ignore if save fails
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#7C5CFF]" />
            StudyNest AI
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Powered by Gemini · Source-grounded answers clearly separated from general explanations.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#151B35]">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === 'chat' ? 'bg-white dark:bg-[#0B1020] text-[#7C5CFF] shadow-sm' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            AI Tutor Chat
          </button>
          <button
            type="button"
            onClick={() => setTab('kit')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === 'kit' ? 'bg-white dark:bg-[#0B1020] text-[#7C5CFF] shadow-sm' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            PDF &amp; Study Kit Lab
          </button>
        </div>
      </div>

      {tab === 'chat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[68vh]">
          {/* Conversations Sidebar */}
          <aside className="lg:col-span-3 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 flex flex-col max-h-[75vh]">
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleNewChat}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48F5]"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                New conversation
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {aiConversations.length === 0 ? (
                <p className="p-5 text-xs text-slate-400 text-center">Your saved chats appear here.</p>
              ) : (
                aiConversations.map((c) => (
                  <div
                    key={c.id}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2 group cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      activeConvId === c.id ? 'bg-[#7C5CFF]/10 dark:bg-[#7C5CFF]/20' : ''
                    }`}
                    onClick={() => setActiveConvId(c.id)}
                  >
                    {renamingId === c.id ? (
                      <form
                        className="flex-1 flex gap-1"
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (renameVal.trim()) {
                            await updateConversation(c.id, { title: renameVal.trim() });
                          }
                          setRenamingId(null);
                        }}
                      >
                        <input
                          autoFocus
                          value={renameVal}
                          onChange={(e) => setRenameVal(e.target.value)}
                          className="w-full text-xs px-2 py-1 rounded bg-white dark:bg-[#0B1020] border border-[#7C5CFF]"
                        />
                      </form>
                    ) : (
                      <span className="text-xs font-medium truncate flex-1">{c.title}</span>
                    )}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(c.id);
                          setRenameVal(c.title);
                        }}
                        className="text-slate-400 hover:text-[#7C5CFF]"
                        aria-label="Rename conversation"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteConversation(c.id);
                          if (activeConvId === c.id) handleNewChat();
                        }}
                        className="text-slate-400 hover:text-[#FF6B6B]"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>

          {/* Main Chat Area */}
          <section className="lg:col-span-9 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 flex flex-col max-h-[75vh] min-h-[520px]">
            {/* Chat Toolbar */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value as ExplanationStyle)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  {STYLES.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="">General subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <FileUp className="w-3.5 h-3.5 text-[#2DD4BF]" />
                  Attach PDF / Note
                  <input
                    type="file"
                    accept=".pdf,.txt,.md,image/png,image/jpeg"
                    onChange={(e) => handleFileChange(e, 'chat')}
                    className="hidden"
                  />
                </label>
              </div>
              {activeConvId && (
                <button
                  type="button"
                  onClick={handleClearConv}
                  className="text-xs text-slate-400 hover:text-[#FF6B6B]"
                >
                  Clear chat
                </button>
              )}
            </div>

            {attachedDoc && (
              <div className="px-4 py-2 bg-[#2DD4BF]/10 border-b border-[#2DD4BF]/20 flex items-center justify-between text-xs">
                <span className="truncate text-[#0F766E] dark:text-[#5EEAD4] font-medium">
                  Source attached: {attachedDoc.title} (answers will cite this material)
                </span>
                <button type="button" onClick={() => setAttachedDoc(null)} className="text-slate-500 hover:text-[#FF6B6B]">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {loadingMsgs ? (
                <div className="flex items-center justify-center h-32 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Loading messages...
                </div>
              ) : messages.length === 0 ? (
                <div className="py-10 text-center max-w-lg mx-auto">
                  <Sparkles className="w-8 h-8 text-[#7C5CFF] mx-auto mb-3" />
                  <h3 className="text-lg font-bold text-[#0B1020] dark:text-white mb-1">
                    Ask StudyNest AI anything
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
                    Attach a PDF or lecture note for source-grounded answers, or choose an explanation style above.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        onClick={() => sendPrompt(qp)}
                        className="p-3 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 hover:border-[#7C5CFF]/60 transition-colors"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                    <div
                      className={`max-w-[88%] rounded-xl px-4 py-3 ${
                        m.role === 'user'
                          ? 'bg-[#7C5CFF] text-white text-sm'
                          : 'bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {m.role === 'assistant' ? (
                        <>
                          <div className="flex items-center justify-between gap-4 mb-2 text-[11px] text-slate-400">
                            <span>
                              {m.isSourceBased ? 'Source-based answer' : 'General explanation'} · {(m.style || 'simple').replace('_', ' ')}
                            </span>
                          </div>
                          <MarkdownView content={m.content} />
                          <div className="mt-3 pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(m.content);
                                  showToast('Copied response.', 'success');
                                } catch {
                                  showToast('Could not access clipboard.', 'error');
                                }
                              }}
                              className="inline-flex items-center gap-1 hover:text-[#7C5CFF]"
                            >
                              <Copy className="w-3 h-3" />
                              Copy
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveReplyAsNote(m.content)}
                              className="inline-flex items-center gap-1 hover:text-[#7C5CFF]"
                            >
                              <FileText className="w-3 h-3" />
                              Save as note
                            </button>
                            {idx === messages.length - 1 && (
                              <button
                                type="button"
                                onClick={handleRegenerate}
                                disabled={sending}
                                className="inline-flex items-center gap-1 hover:text-[#7C5CFF] disabled:opacity-40"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Regenerate
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                      )}
                    </div>
                  </div>
                ))
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#7C5CFF]" />
                  StudyNest AI is thinking...
                </div>
              )}
              {chatError && (
                <div className="p-3 rounded-lg bg-[#FF6B6B]/10 border border-[#FF6B6B]/30 text-xs text-[#C83737] dark:text-[#FF9E9E]">
                  {chatError}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input Form */}
            <form onSubmit={handleChatSubmit} className="p-3.5 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-end gap-2">
                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendPrompt(input);
                    }
                  }}
                  placeholder="Ask a concept, paste a problem, or query your attached PDF..."
                  className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40 resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="p-3 rounded-lg bg-[#7C5CFF] text-white hover:bg-[#6A48F5] disabled:opacity-50 shrink-0"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5">
                AI responses assist learning and may contain mistakes — verify critical facts against your textbook or syllabus.
              </p>
            </form>
          </section>
        </div>
      ) : (
        /* PDF & Study Kit Generator */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleGenerateKit}
            className="lg:col-span-4 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5 space-y-4 h-fit"
          >
            <div>
              <h3 className="text-base font-bold text-[#0B1020] dark:text-white">Generate Study Kit</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Turn any PDF, lecture photo, or topic into structured study tools.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'summary', label: 'Summary' },
                { id: 'flashcards', label: 'Flashcards' },
                { id: 'quiz', label: 'MCQ Quiz' },
                { id: 'revision_notes', label: 'Revision Notes' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setKitMode(m.id as typeof kitMode)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    kitMode === m.id
                      ? 'border-[#7C5CFF] bg-[#7C5CFF]/10 text-[#7C5CFF]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Subject</label>
              <select
                value={kitSubjectId}
                onChange={(e) => setKitSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Upload PDF / Image / Text (optional)</label>
              <label className="flex items-center justify-center gap-2 p-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer hover:border-[#7C5CFF] text-xs text-slate-600 dark:text-slate-300">
                <FileUp className="w-4 h-4 text-[#2DD4BF]" />
                <span className="truncate">{kitDoc ? kitDoc.title : 'Choose PDF, TXT, MD, or image'}</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md,image/png,image/jpeg"
                  onChange={(e) => handleFileChange(e, 'kit')}
                  className="hidden"
                />
              </label>
              {kitDoc && (
                <button type="button" onClick={() => setKitDoc(null)} className="text-[11px] text-[#FF6B6B] mt-1">
                  Remove attached file
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Or describe topic / paste notes</label>
              <textarea
                rows={4}
                value={kitTopic}
                onChange={(e) => setKitTopic(e.target.value)}
                placeholder="e.g. Process synchronization, mutex locks, and semaphores in Operating Systems"
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs resize-none"
              />
            </div>

            {kitError && (
              <p className="text-xs text-[#FF6B6B]">{kitError}</p>
            )}

            <button
              type="submit"
              disabled={kitLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5] disabled:opacity-60"
            >
              {kitLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {kitLoading ? 'Generating...' : 'Generate with AI'}
            </button>
          </form>

          {/* Results Pane */}
          <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-6 min-h-[420px]">
            {kitLoading ? (
              <div className="h-64 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-[#7C5CFF]" />
                <p className="text-sm">Analyzing material with StudyNest AI...</p>
              </div>
            ) : summaryRes ? (
              <div className="space-y-5">
                <div>
                  <p className="text-xs text-[#7C5CFF] font-medium mb-1">
                    {kitIsSourceBased ? 'Source-based summary' : 'General academic summary'}
                  </p>
                  <h3 className="text-xl font-bold">{summaryRes.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{summaryRes.overview}</p>
                </div>
                <div>
                  <h4 className="text-sm font-bold mb-2">Key Concepts</h4>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {summaryRes.keyConcepts.map((c, i) => (
                      <div key={i} className="py-2.5 text-sm">
                        <strong className="text-[#0B1020] dark:text-white">{c.term}:</strong>{' '}
                        <span className="text-slate-600 dark:text-slate-300">{c.explanation}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-bold mb-2">Exam Takeaways</h4>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                    {summaryRes.examTakeaways.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-sm font-bold mb-2">Practice Questions</h4>
                  <ol className="list-decimal pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                    {summaryRes.practiceQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : flashcardRes ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold">{flashcardRes.title}</h3>
                    <p className="text-xs text-slate-500">{flashcardRes.cards.length} flashcards ready</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await addFlashcardsBatch(kitSubjectId, flashcardRes.cards);
                      showToast('Flashcard deck saved to your library!', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2DD4BF] text-[#0B1020] text-xs font-bold hover:opacity-90"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Save deck to subject
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {flashcardRes.cards.map((c, i) => (
                    <div key={i} className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-2">
                      <p className="text-[10px] font-mono text-slate-400">Card {i + 1}</p>
                      <p className="text-sm font-semibold">{c.front}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                        {c.back}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : quizRes ? (
              <div className="space-y-5">
                <div>
                  <h3 className="text-xl font-bold">{quizRes.title}</h3>
                  <p className="text-xs text-slate-500">
                    {quizSubmitted
                      ? 'Review explanations below.'
                      : 'Select an answer for each question, then submit to see explanations.'}
                  </p>
                </div>
                <div className="space-y-5">
                  {quizRes.questions.map((q, qi) => (
                    <div key={qi} className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-3">
                      <p className="text-sm font-semibold">
                        {qi + 1}. {q.question}
                      </p>
                      <div className="space-y-2">
                        {q.options.map((opt, oi) => {
                          const selected = quizAnswers[qi] === oi;
                          const isCorrect = q.correctIndex === oi;
                          let cls = 'border-slate-200 dark:border-slate-700 hover:border-[#7C5CFF]';
                          if (quizSubmitted) {
                            if (isCorrect) cls = 'border-[#2DD4BF] bg-[#2DD4BF]/12 text-[#0F766E] dark:text-[#5EEAD4]';
                            else if (selected && !isCorrect) cls = 'border-[#FF6B6B] bg-[#FF6B6B]/12 text-[#C83737] dark:text-[#FF9E9E]';
                          } else if (selected) {
                            cls = 'border-[#7C5CFF] bg-[#7C5CFF]/10 text-[#7C5CFF]';
                          }
                          return (
                            <button
                              key={oi}
                              type="button"
                              disabled={quizSubmitted}
                              onClick={() => setQuizAnswers((p) => ({ ...p, [qi]: oi }))}
                              className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800 leading-relaxed">
                          <strong className="text-[#0B1020] dark:text-white">Explanation:</strong> {q.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                {!quizSubmitted && (
                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Submit &amp; Check Answers
                  </button>
                )}
              </div>
            ) : notesRes ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl font-bold">{notesRes.title}</h3>
                  <button
                    type="button"
                    onClick={async () => {
                      await addNote({
                        subjectId: kitSubjectId,
                        title: notesRes.title,
                        content: notesRes.markdown,
                        tags: ['revision', 'ai-notes'],
                        pinned: false,
                        favorite: false,
                        archived: false,
                        attachmentNames: kitDoc ? [kitDoc.title] : [],
                      });
                      showToast('Saved revision notes!', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2DD4BF] text-[#0B1020] text-xs font-bold hover:opacity-90"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Save to Notes
                  </button>
                </div>
                <div className="p-4 rounded-xl bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800">
                  <MarkdownView content={notesRes.markdown} />
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center text-slate-400">
                <BookOpen className="w-10 h-10 mb-3 opacity-40" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Your generated summary, flashcards, quiz, or revision notes will appear here.
                </p>
                <p className="text-xs mt-1 max-w-sm">
                  Upload a PDF lecture deck or enter a syllabus topic on the left to get started.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
