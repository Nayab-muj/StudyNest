import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  // Matches **bold**, *italic*, `code`, [label](https://...)
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-semibold text-[#0B1020] dark:text-white">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[0.85em] text-[#7C5CFF] dark:text-[#A992FF]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const m = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (m) {
        tokens.push(
          <a
            key={key++}
            href={m[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#7C5CFF] hover:underline"
          >
            {m[1]}
          </a>,
        );
      } else {
        tokens.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export function MarkdownView({ content, className = '' }: { content: string; className?: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push(
        <div key={key++} className="my-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
          {lang && (
            <div className="px-3 py-1 bg-slate-100 dark:bg-[#0B1020] text-[11px] font-mono text-slate-500 border-b border-slate-200 dark:border-slate-700">
              {lang}
            </div>
          )}
          <pre className="p-3 bg-slate-50 dark:bg-[#0B1020] overflow-x-auto text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>,
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Headings
    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={key++} className="text-sm font-semibold text-[#0B1020] dark:text-white mt-4 mb-1.5">
          {renderInline(line.slice(4))}
        </h4>,
      );
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={key++} className="text-base font-bold text-[#0B1020] dark:text-white mt-5 mb-2">
          {renderInline(line.slice(3))}
        </h3>,
      );
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      blocks.push(
        <h2 key={key++} className="text-lg font-bold text-[#0B1020] dark:text-white mt-5 mb-2">
          {renderInline(line.slice(2))}
        </h2>,
      );
      i++;
      continue;
    }

    // Unordered list or checklist
    if (/^\s*[-*]\s+/.test(line)) {
      const items: Array<{ checked: boolean | null; text: string }> = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const raw = lines[i].replace(/^\s*[-*]\s+/, '');
        if (/^\[[ xX]\]\s+/.test(raw)) {
          items.push({ checked: raw[1].toLowerCase() === 'x', text: raw.slice(4) });
        } else {
          items.push({ checked: null, text: raw });
        }
        i++;
      }
      blocks.push(
        <ul key={key++} className="my-2 space-y-1.5 pl-4 list-disc marker:text-[#7C5CFF]">
          {items.map((item, idx) =>
            item.checked !== null ? (
              <li key={idx} className="list-none -ml-4 flex items-start gap-2 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  checked={item.checked}
                  readOnly
                  className="mt-1 rounded border-slate-300 accent-[#7C5CFF]"
                />
                <span className={item.checked ? 'line-through text-slate-400' : ''}>
                  {renderInline(item.text)}
                </span>
              </li>
            ) : (
              <li key={idx} className="text-sm leading-relaxed">
                {renderInline(item.text)}
              </li>
            ),
          )}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={key++} className="my-2 space-y-1.5 pl-5 list-decimal marker:text-slate-400 marker:font-mono marker:text-xs">
          {items.map((item, idx) => (
            <li key={idx} className="text-sm leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={key++} className="my-2 text-sm leading-relaxed">
        {renderInline(line)}
      </p>,
    );
    i++;
  }

  return <div className={`text-slate-700 dark:text-slate-200 ${className}`}>{blocks}</div>;
}
