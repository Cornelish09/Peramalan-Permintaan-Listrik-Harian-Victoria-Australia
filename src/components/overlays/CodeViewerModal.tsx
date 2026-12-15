import { useState } from 'react';
import type { CodeSnippet } from '../../data/schema';
import { ModalDialog } from './ModalDialog';

interface Props {
  open: boolean;
  onClose: () => void;
  snippets: CodeSnippet[];
  currentSlide: number; // 1..10
}

export function CodeViewerModal({ open, onClose, snippets, currentSlide }: Props) {
  const defaultIdx = Math.max(
    0,
    snippets.findIndex((s) => s.slide === currentSlide),
  );
  const [selectedId, setSelectedId] = useState<string>(snippets[defaultIdx]?.id ?? snippets[0]?.id ?? '');
  const active = snippets.find((s) => s.id === selectedId) ?? snippets[defaultIdx] ?? snippets[0];

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Cuplikan Source Code Python Asli"
      subtitle="Diekstrak langsung dari 7 notebook final penelitian (indeks cell 0-based). File asli tidak diubah."
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {snippets.map((s) => {
          const isAct = s.id === active?.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(s.id)}
              aria-pressed={isAct}
              className={`tb-btn ${isAct ? 'active' : ''}`}
            >
              Slide {String(s.slide).padStart(2, '0')} · {s.notebook.replace('.ipynb', '')}
            </button>
          );
        })}
      </div>

      {active && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--ice)',
              color: 'var(--navy)',
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            <span>{active.title}</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
              {active.notebook} · cell [{active.cell}] (0-based) · baris {active.lines}
            </span>
          </div>
          <pre className="code-block">
            <code>{active.code}</code>
          </pre>
        </div>
      )}
    </ModalDialog>
  );
}
