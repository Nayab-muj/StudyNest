import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bold,
  CheckSquare,
  Code,
  Eye,
  FileText,
  Heading2,
  Italic,
  List,
  Pin,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { MarkdownView } from '../components/MarkdownView';

export function NotesPage() {
  const { subjects, notes, addNote, updateNote, deleteNote } = useStudyData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filterSubject, setFilterSubject] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftTags, setDraftTags] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const saveTimer = useRef<number | null>(null);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => (showArchived ? n.archived : !n.archived))
      .filter((n) => (filterSubject === 'all' ? true : n.subjectId === filterSubject))
      .filter((n) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notes, showArchived, filterSubject, search]);

  const activeNote = useMemo(() => notes.find((n) => n.id === selectedId) || null, [notes, selectedId]);
  const activeNoteIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeNoteIdRef.current = activeNote?.id || null;
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (!activeNote) return;
    setDraftTitle(activeNote.title);
    setDraftContent(activeNote.content);
    setDraftTags(activeNote.tags.join(', '));
    setDraftSubject(activeNote.subjectId);
    setSavingState('idle');
  }, [activeNote?.id]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
    };
  }, []);

  const scheduleAutosave = (next: { title: string; content: string; tags: string; subjectId: string }) => {
    if (!activeNote) return;
    const noteId = activeNote.id;
    setSavingState('saving');
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      saveTimer.current = null;
      try {
        await updateNote(noteId, {
          title: next.title || 'Untitled note',
          content: next.content,
          tags: next.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 10),
          subjectId: next.subjectId,
        });
        if (activeNoteIdRef.current === noteId) {
          setSavingState('saved');
        }
      } catch {
        if (activeNoteIdRef.current === noteId) {
          setSavingState('idle');
        }
      }
    }, 1100);
  };

  const handleCreate = async () => {
    try {
      const id = await addNote({
        title: 'Untitled lecture note',
        content: '## Key Concepts\n\n- ',
        subjectId: filterSubject === 'all' ? subjects[0]?.id || '' : filterSubject,
        tags: [],
        pinned: false,
        favorite: false,
        archived: false,
        attachmentNames: [],
      });
      setShowArchived(false);
      setSelectedId(id);
      setPreviewMode(false);
      showToast('New note created.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create note.', 'error');
    }
  };

  const insertSnippet = (snippet: string) => {
    const updated = draftContent + (draftContent.endsWith('\n') || !draftContent ? '' : '\n') + snippet;
    setDraftContent(updated);
    scheduleAutosave({ title: draftTitle, content: updated, tags: draftTags, subjectId: draftSubject });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[70vh]">
      {/* Notes List Pane */}
      <aside className="lg:col-span-4 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 flex flex-col max-h-[78vh]">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0B1020] dark:text-white">Notes</h2>
            <button
              type="button"
              onClick={handleCreate}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48F5]"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, text, tags..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="all">All subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                showArchived
                  ? 'border-[#7C5CFF] text-[#7C5CFF]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              {showArchived ? 'Archived' : 'Active'}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {filteredNotes.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">No notes match this filter.</p>
          ) : (
            filteredNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedId(n.id)}
                className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                  selectedId === n.id ? 'bg-[#7C5CFF]/8 dark:bg-[#7C5CFF]/15' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-sm font-semibold text-[#0B1020] dark:text-white truncate">{n.title}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {n.pinned && <Pin className="w-3 h-3 text-[#7C5CFF]" />}
                    {n.favorite && <Star className="w-3 h-3 text-[#F5B942] fill-[#F5B942]" />}
                  </div>
                </div>
                <p className="text-xs text-slate-500 truncate">{n.content.replace(/[#*`]/g, '') || 'Empty note'}</p>
                <p className="text-[10px] text-slate-400 mt-1">
                  {subjectMap.get(n.subjectId)?.name || 'General'}
                  {n.tags.length > 0 ? ` · ${n.tags.slice(0, 2).join(', ')}` : ''}
                </p>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Editor Pane */}
      <section className="lg:col-span-8 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 flex flex-col min-h-[540px]">
        {!activeNote ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-400">
            <FileText className="w-10 h-10 mb-3 opacity-40" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Select a note or create a new one</p>
            <p className="text-xs mt-1">Supports Markdown headings, checklists, code blocks, tags, and autosave.</p>
          </div>
        ) : (
          <>
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => insertSnippet('## Heading')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800" title="Heading">
                  <Heading2 className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => insertSnippet('**bold text**')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800" title="Bold">
                  <Bold className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => insertSnippet('*italic text*')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800" title="Italic">
                  <Italic className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => insertSnippet('- List item')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800" title="Bullet list">
                  <List className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => insertSnippet('- [ ] Checklist item')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800" title="Checklist">
                  <CheckSquare className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => insertSnippet('```\n// code block\n```')} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800" title="Code block">
                  <Code className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {savingState !== 'idle' && (
                  <span className="text-[11px] text-slate-400 mr-1">
                    {savingState === 'saving' ? 'Saving...' : 'Saved'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                    previewMode ? 'bg-[#7C5CFF]/15 text-[#7C5CFF]' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {previewMode ? 'Edit' : 'Preview'}
                </button>
                <button
                  type="button"
                  onClick={() => updateNote(activeNote.id, { pinned: !activeNote.pinned })}
                  className={`p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${activeNote.pinned ? 'text-[#7C5CFF]' : 'text-slate-400'}`}
                  title="Pin note"
                >
                  <Pin className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => updateNote(activeNote.id, { favorite: !activeNote.favorite })}
                  className={`p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${activeNote.favorite ? 'text-[#F5B942]' : 'text-slate-400'}`}
                  title="Favorite note"
                >
                  <Star className={`w-4 h-4 ${activeNote.favorite ? 'fill-[#F5B942]' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => updateNote(activeNote.id, { archived: !activeNote.archived })}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-[#7C5CFF]"
                  title="Archive note"
                >
                  <Archive className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteNote(activeNote.id);
                    setSelectedId(null);
                    showToast('Note deleted.', 'info');
                  }}
                  className="p-1.5 rounded hover:bg-[#FF6B6B]/10 text-slate-400 hover:text-[#FF6B6B]"
                  title="Delete note"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 flex-1 flex flex-col gap-3">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => {
                  setDraftTitle(e.target.value);
                  scheduleAutosave({ title: e.target.value, content: draftContent, tags: draftTags, subjectId: draftSubject });
                }}
                placeholder="Note title"
                className="text-xl font-bold bg-transparent text-[#0B1020] dark:text-white focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
                <select
                  value={draftSubject}
                  onChange={(e) => {
                    setDraftSubject(e.target.value);
                    scheduleAutosave({ title: draftTitle, content: draftContent, tags: draftTags, subjectId: e.target.value });
                  }}
                  className="bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1"
                >
                  <option value="">General</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={draftTags}
                  onChange={(e) => {
                    setDraftTags(e.target.value);
                    scheduleAutosave({ title: draftTitle, content: draftContent, tags: e.target.value, subjectId: draftSubject });
                  }}
                  placeholder="Tags (comma-separated)"
                  className="flex-1 min-w-[160px] bg-transparent text-slate-600 dark:text-slate-300 focus:outline-none"
                />
              </div>

              {previewMode ? (
                <div className="flex-1 overflow-y-auto py-2">
                  <MarkdownView content={draftContent} />
                </div>
              ) : (
                <textarea
                  value={draftContent}
                  onChange={(e) => {
                    setDraftContent(e.target.value);
                    scheduleAutosave({ title: draftTitle, content: e.target.value, tags: draftTags, subjectId: draftSubject });
                  }}
                  placeholder="Write your lecture notes in Markdown..."
                  className="flex-1 w-full bg-transparent text-sm leading-relaxed font-sans text-slate-800 dark:text-slate-200 focus:outline-none resize-none min-h-[320px]"
                />
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
