import { useMemo } from 'react';
import katex from 'katex';
import { formatInlinePhysicsNotation } from '../shared/physicsRules';

interface MathTextProps {
  latex?: string;
  text?: string;
  block?: boolean;
  className?: string;
}

export function MathFormula({
  latex,
  block = false,
  className = '',
}: {
  latex: string;
  block?: boolean;
  className?: string;
}) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: block,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return '';
    }
  }, [latex, block]);

  if (!html) {
    return <span className={`font-mono ${className}`}>{latex}</span>;
  }

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function MathText({ latex, text, block = false, className = '' }: MathTextProps) {
  const parts = useMemo(() => {
    if (!text) return [];
    const segments: Array<{ kind: 'text' | 'math'; value: string }> = [];
    const regex = /\$([^$]+)\$/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        segments.push({ kind: 'text', value: text.slice(lastIndex, match.index) });
      }
      segments.push({ kind: 'math', value: match[1] });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < text.length) {
      segments.push({ kind: 'text', value: text.slice(lastIndex) });
    }
    return segments;
  }, [text]);

  if (latex) {
    return <MathFormula latex={latex} block={block} className={className} />;
  }
  if (!text) return null;

  const looksLikePureFormula =
    parts.length === 1 &&
    parts[0].kind === 'text' &&
    /\\(?:frac|sqrt|sin|cos|tan|theta|lambda|omega|nabla|vec|hbar|Delta|Phi|pi|eta|sigma|mu|varepsilon|times|cdot|ln|left|right|approx|le|ge)/.test(
      text
    ) &&
    !text.includes(' ');

  if (looksLikePureFormula) {
    return <MathFormula latex={text} block={block} className={className} />;
  }

  return (
    <span className={className}>
      {parts.map((seg, idx) =>
        seg.kind === 'math' ? (
          <MathFormula key={idx} latex={seg.value} />
        ) : (
          <span key={idx}>{formatInlinePhysicsNotation(seg.value)}</span>
        )
      )}
    </span>
  );
}
