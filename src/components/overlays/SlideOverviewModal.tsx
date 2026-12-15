import { ModalDialog } from './ModalDialog';

export interface SlideRegistryItem {
  index: number;
  code: string;
  kicker: string;
  title: string;
  question: string;
}

export const SLIDE_REGISTRY: SlideRegistryItem[] = [
  { index: 0, code: '01', kicker: 'Cover', title: 'Peramalan Permintaan Listrik Harian Victoria, Australia', question: 'Model mana yang paling tepat untuk 14 dan 90 hari?' },
  { index: 1, code: '02', kicker: 'Latar Belakang', title: 'Mengapa kebutuhan listrik berubah setiap hari?', question: 'Faktor apa yang membentuk pola pemakaian harian?' },
  { index: 2, code: '03', kicker: 'Data & EDA', title: 'Pola mingguan terlihat jelas, suhu juga memberi informasi', question: 'Bagaimana karakteristik data latih Victoria?' },
  { index: 3, code: '04', kicker: 'Metodologi', title: 'Bagaimana kami menguji ramalan secara adil?', question: 'Bagaimana protokol validasi & eksogen ex-ante?' },
  { index: 4, code: '05', kicker: 'Model Pembanding', title: 'Seberapa baik model sederhana membaca pola?', question: 'Bagaimana performa 5 model tanpa faktor luar?' },
  { index: 5, code: '06', kicker: 'Regresi Deret Waktu', title: 'Kalender dan suhu membantu model membaca perubahan', question: 'Sejauh mana fitur kalender & suhu pada TSR M7?' },
  { index: 6, code: '07', kicker: 'SARIMAX', title: 'Membaca riwayat listrik sekaligus faktor dari luar', question: 'Apakah residual SARIMAX SX6 masih menyisakan pola?' },
  { index: 7, code: '08', kicker: 'Hybrid SARIMAX–GB', title: 'Bisakah model belajar dari kesalahan SARIMAX?', question: 'Bagaimana koreksi residual GB1 bekerja rekursif?' },
  { index: 8, code: '09', kicker: 'Evaluasi', title: 'TSR paling konsisten pada pengujian ini', question: 'Model mana unggul pada 14 dan 90 hari ex-ante?' },
  { index: 9, code: '10', kicker: 'Kesimpulan', title: 'Ramalan terbaik tidak harus berasal dari model paling rumit', question: 'Apa rekomendasi, keterbatasan, dan saran studi?' },
];

interface Props {
  open: boolean;
  onClose: () => void;
  currentSlide: number;
  onSelectSlide: (index: number) => void;
}

export function SlideOverviewModal({ open, onClose, currentSlide, onSelectSlide }: Props) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Daftar 10 Slide Presentasi"
      subtitle="Pilih slide untuk melompat langsung (pintasan G). Tepat 10 slide sesuai ketentuan tugas."
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 12,
        }}
      >
        {SLIDE_REGISTRY.map((item) => {
          const active = item.index === currentSlide;
          return (
            <button
              key={item.index}
              type="button"
              onClick={() => {
                onSelectSlide(item.index);
                onClose();
              }}
              style={{
                textAlign: 'left',
                padding: '14px 16px',
                borderRadius: 14,
                border: active ? '2px solid var(--blue)' : '1px solid var(--rule)',
                background: active ? 'var(--ice)' : 'var(--white)',
                cursor: 'pointer',
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
              }}
            >
              <span
                style={{
                  flex: '0 0 auto',
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  background: active ? 'var(--blue)' : 'var(--navy)',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 14,
                  fontWeight: 800,
                }}
              >
                {item.code}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--blue)', textTransform: 'uppercase' }}>
                  {item.kicker}
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--navy)', marginTop: 2 }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 3 }}>{item.question}</div>
              </div>
            </button>
          );
        })}
      </div>
    </ModalDialog>
  );
}
