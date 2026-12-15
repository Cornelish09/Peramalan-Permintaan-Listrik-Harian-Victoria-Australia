import { X, MessageSquareText, HelpCircle } from 'lucide-react';
import { PRESENTER_NOTES } from '../../notes/presenter';

interface Props {
  open: boolean;
  onClose: () => void;
  slideIndex: number; // 0..9
}

export function PresenterNotesDrawer({ open, onClose, slideIndex }: Props) {
  if (!open) return null;
  const note = PRESENTER_NOTES[slideIndex] ?? PRESENTER_NOTES[0];

  return (
    <aside className="notes-drawer" aria-label="Catatan presenter">
      <div className="overlay-head" style={{ padding: '14px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageSquareText size={18} color="#0C53C5" />
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--blue)', letterSpacing: '0.06em' }}>
              CATATAN PRESENTER · SLIDE {String(note.slideNumber).padStart(2, '0')} / 10
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--navy)' }}>{note.slideTitle}</div>
          </div>
        </div>
        <button type="button" className="tb-btn tb-btn-icon" onClick={onClose} aria-label="Tutup catatan presenter">
          <X size={16} />
        </button>
      </div>

      <div className="overlay-body" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase' }}>
            Pembukaan Natural
          </div>
          <p style={{ margin: '4px 0 0 0', fontWeight: 600, color: 'var(--navy)' }}>“{note.opening}”</p>
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase' }}>
            Poin Penjelasan Inti
          </div>
          <ul style={{ margin: '6px 0 0 0', paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {note.explanation.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>

        <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--paper)', border: '1px solid var(--rule)' }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--navy)', textTransform: 'uppercase' }}>
            Alasan Metode & Batasan
          </div>
          <p style={{ margin: '4px 0 0 0', fontSize: 14 }}>{note.methodReason}</p>
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase' }}>
            Cara Membaca Grafik
          </div>
          <p style={{ margin: '4px 0 0 0', fontSize: 14 }}>{note.chartMeaning}</p>
        </div>

        <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--ice)' }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--blue-deep)', textTransform: 'uppercase' }}>
            Transisi ke Slide Berikutnya
          </div>
          <p style={{ margin: '4px 0 0 0', fontSize: 14, fontWeight: 600, color: 'var(--navy)' }}>
            {note.transition}
          </p>
        </div>

        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 800,
              color: 'var(--warning)',
              textTransform: 'uppercase',
              marginBottom: 6,
            }}
          >
            <HelpCircle size={14} /> Antisipasi Pertanyaan Dosen
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {note.qa.map((item, idx) => (
              <div
                key={idx}
                style={{
                  padding: '9px 11px',
                  borderRadius: 10,
                  border: '1px solid var(--rule)',
                  background: 'var(--white)',
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--navy)' }}>T: {item.q}</div>
                <div style={{ fontSize: 13.5, color: 'var(--ink)', marginTop: 4 }}>J: {item.a}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
