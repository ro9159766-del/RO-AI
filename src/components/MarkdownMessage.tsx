import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
  largeText?: boolean;
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);

  const extractText = (node: ReactNode): string => {
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(extractText).join('');
    if (node && typeof node === 'object' && 'props' in node) {
      const element = node as { props?: { children?: ReactNode } };
      return extractText(element.props?.children);
    }
    return '';
  };

  const handleCopy = async () => {
    const raw = extractText(children).trim();
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[#DDE4DE] dark:border-[#223029] bg-[#0B1611] text-[#F2F5F3]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#1A2A22] bg-[#0F1E17]">
        <span className="text-xs font-mono text-[#A6B5AC]">Code</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs text-[#D4A534] hover:text-[#E8C15F] min-h-[32px] px-2 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copié' : 'Copier'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono">
        {children}
      </pre>
    </div>
  );
}

export function MarkdownMessage({ content, largeText = false }: MarkdownMessageProps) {
  return (
    <div
      className={`leading-[1.68] text-[#111915] dark:text-[#EDF2EE] break-words space-y-3 ${
        largeText ? 'text-[17px]' : 'text-[15px]'
      }`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3 className="text-lg font-display font-semibold text-[#0B1611] dark:text-white pt-1">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h4 className="text-base font-display font-semibold text-[#0B1611] dark:text-white pt-1">
              {children}
            </h4>
          ),
          h3: ({ children }) => (
            <h5 className="text-[15px] font-display font-semibold text-[#0E6B43] dark:text-[#4CD094] pt-0.5">
              {children}
            </h5>
          ),
          p: ({ children }) => <p className="leading-[1.68]">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 marker:text-[#0E6B43] dark:marker:text-[#D4A534]">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 marker:font-semibold marker:text-[#0E6B43] dark:marker:text-[#D4A534]">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-0.5">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-[#0B1611] dark:text-white">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="rounded-xl border border-[#D4DFD7] dark:border-[#24362C] bg-[#F3F6F4] dark:bg-[#131E18] px-4 py-3 text-[14px] text-[#27382F] dark:text-[#D3DED7]">
              {children}
            </blockquote>
          ),
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          code: ({ className, children }) => {
            const isBlock = Boolean(className);
            if (isBlock) {
              return <code className={className}>{children}</code>;
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md text-[13px] font-mono bg-[#EBF1EC] dark:bg-[#1A2921] text-[#0B4F32] dark:text-[#7CE4B0]">
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-xl border border-[#DDE4DE] dark:border-[#23322A]">
              <table className="w-full text-left text-sm border-collapse tabular-nums">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#EEF3EF] dark:bg-[#16241D] text-[#0B1611] dark:text-white">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 font-semibold border-b border-[#DDE4DE] dark:border-[#23322A] whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 border-b border-[#EAEFEA] dark:border-[#1D2B24] align-top">
              {children}
            </td>
          ),
          hr: () => <hr className="border-t border-[#E2E8E3] dark:border-[#223029] my-4" />,
          a: ({ href, children }) => {
            const safeHref =
              href && /^https?:\/\//i.test(href) ? href : undefined;
            if (!safeHref) {
              return <span>{children}</span>;
            }
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#0E6B43] dark:text-[#4CD094] underline decoration-[#C9972C]/70 underline-offset-2 hover:text-[#094D30] dark:hover:text-[#D4A534] break-all transition-colors"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
