import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  GraduationCap,
  Lightbulb,
  X,
} from 'lucide-react';
import { MODULES, TRACKS, moduleById } from '../data/curriculum';
import type { Module } from '../data/curriculum';
import { PROMPT_TEMPLATES } from '../data/prompts';
import { api } from '../lib/api';
import { licenseName, licenseToken } from '../components/LicenseGate';
import { useExFlow } from '../lib/store';
import { CodeBlock, CopyButton, PromptBlock } from '../components/Code';
import { Segmented } from '../components/Ui';

function drawCertificate(name: string, certId: string, issuedAt: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#050506';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, canvas.width - 112, canvas.height - 112);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(120, 116, 56, 56, 16);
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(146, 136);
  ctx.lineTo(133, 146);
  ctx.lineTo(146, 156);
  ctx.moveTo(168, 136);
  ctx.lineTo(181, 146);
  ctx.lineTo(168, 156);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(133, 160, 30, 6);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 30px Inter, system-ui, sans-serif';
  ctx.fillText('EXFLOW', 196, 150);
  ctx.fillStyle = '#8A8A93';
  ctx.font = '500 18px Inter, system-ui, sans-serif';
  ctx.fillText('VIBE CODING WORKSPACE', 196, 182);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 74px Inter, system-ui, sans-serif';
  ctx.fillText('Sertifikat Kelulusan', 120, 340);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '400 26px Inter, system-ui, sans-serif';
  ctx.fillText('Diberikan kepada', 120, 410);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 58px Inter, system-ui, sans-serif';
  ctx.fillText(name, 120, 486);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '400 24px Inter, system-ui, sans-serif';
  const body =
    'telah menyelesaikan seluruh 12 modul Kelas Vibe Coding ExFlow,';
  const body2 = 'termasuk alur proyek, prompt, agen, dan build aplikasi.';
  ctx.fillText(body, 120, 560);
  ctx.fillText(body2, 120, 598);

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(120, 700);
  ctx.lineTo(1480, 700);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.fillText(certId, 120, 770);
  ctx.fillStyle = '#6E6E78';
  ctx.font = '400 20px Inter, system-ui, sans-serif';
  ctx.fillText('ID Sertifikat', 120, 800);
  ctx.fillText(new Date(issuedAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }), 120, 848);

  ctx.fillStyle = '#30D158';
  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillText('TERVERIFIKASI', 120, 940);

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(620, 900);
  ctx.lineTo(1020, 900);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.fillText('Exelyn Research', 620, 938);
  ctx.fillStyle = '#6E6E78';
  ctx.font = '400 18px Inter, system-ui, sans-serif';
  ctx.fillText('Pendiri & Kurikulum ExFlow', 620, 966);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(1330, 830, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXFLOW', 1330, 820);
  ctx.fillStyle = '#8A8A93';
  ctx.font = '400 18px Inter, system-ui, sans-serif';
  ctx.fillText('12 / 12 MODUL', 1330, 852);
  return canvas;
}

function CertificateButton({ name }: { name: string }) {
  const { notify } = useExFlow();
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<{ cert_id: string; issued_at: number; name: string } | null>(null);

  const issue = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ cert_id: string; issued_at: number; name: string }>('/certificate', {
        token: licenseToken(),
        name: name || licenseName(),
        modules: 12,
      });
      setIssued(res);
      const canvas = drawCertificate(res.name || name, res.cert_id, res.issued_at);
      if (!canvas) throw new Error('Canvas tidak tersedia');
      const link = document.createElement('a');
      link.download = `${res.cert_id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      notify('Sertifikat diunduh');
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : 'Sertifikat gagal dibuat');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 rounded-[16px] bg-elevated px-3 py-2.5">
      <p className="text-[11.5px] font-semibold text-ink">Kurikulum selesai 12/12</p>
      <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
        Sertifikat mencantumkan nama dan ID unik yang tersimpan di lisensi Anda.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void issue()}
        className="mt-2 w-full rounded-[10px] bg-ink py-2 text-[11.5px] font-semibold text-canvas disabled:opacity-40"
      >
        {busy ? 'Menyiapkan…' : issued ? 'Unduh ulang sertifikat (PNG)' : 'Unduh Sertifikat Kelulusan (PNG)'}
      </button>
    </div>
  );
}

function ProgressCard({ done, percent }: { done: number; percent: number }) {
  return (
    <section className="rounded-[20px] bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-silver">
            Progres kurikulum
          </p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-ink">
            {done} <span className="text-[12.5px] font-normal text-muted">dari {MODULES.length} modul</span>
          </p>
        </div>
        <span className="rounded-full bg-elevated px-2.5 py-1 text-[11px] font-semibold text-ink">
          {percent}%
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-elevated">
        <div
          className="h-full rounded-full bg-ink transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
        Progres bertambah setelah kamu menjawab cek pemahaman dengan benar dan menekan
        <span className="text-ink"> Selesaikan</span>. Tersimpan di perangkat.
      </p>
      {done >= MODULES.length && <CertificateButton name={licenseName()} />}
    </section>
  );
}

function ModuleRow({
  module,
  index,
  done,
  onOpen,
}: {
  module: Module;
  index: number;
  done: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-start gap-3 rounded-[18px] bg-surface p-3.5 text-left shadow-card transition hover:bg-white/[0.04] active:scale-[.995]"
    >
      <span
        className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${
          done ? 'bg-ink text-canvas' : 'bg-elevated text-muted'
        }`}
      >
        {done ? <Check size={14} strokeWidth={3} /> : String(index + 1).padStart(2, '0')}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-[13.5px] font-semibold leading-snug tracking-[-0.01em] text-ink">
            {module.title}
          </span>
          <ChevronRight size={14} className="shrink-0 text-silver" />
        </span>
        <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">{module.subtitle}</span>
        <span className="mt-1.5 flex items-center gap-2 text-[10px] text-silver">
          <Clock size={10} /> {module.minutes} menit · {module.quiz.length} cek pemahaman
        </span>
      </span>
    </button>
  );
}

function QuizCard({
  module,
  onAllCorrect,
}: {
  module: Module;
  onAllCorrect: (correct: boolean) => void;
}) {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const choose = (question: number, option: number) => {
    const next = { ...answers, [question]: option };
    setAnswers(next);
    onAllCorrect(module.quiz.every((quiz, index) => next[index] === quiz.answer));
  };

  return (
    <div className="space-y-3">
      {module.quiz.map((quiz, questionIndex) => {
        const chosen = answers[questionIndex];
        const answered = chosen !== undefined;
        const isRight = chosen === quiz.answer;
        return (
          <div key={quiz.question} className="rounded-[16px] bg-surface shadow-card p-3.5">
            <p className="text-[12px] font-medium leading-relaxed text-ink">
              {questionIndex + 1}. {quiz.question}
            </p>
            <div className="mt-2.5 space-y-1.5">
              {quiz.options.map((option, optionIndex) => {
                const selected = chosen === optionIndex;
                const showRight = answered && optionIndex === quiz.answer;
                const showWrong = answered && selected && !isRight;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => choose(questionIndex, optionIndex)}
                    className={`flex w-full items-start gap-2 rounded-[12px] px-2.5 py-2 text-left text-[11.5px] leading-relaxed transition ${
                      showRight
                        ? 'bg-success/12 text-ink'
                        : showWrong
                          ? 'bg-danger/12 text-ink'
                          : selected
                            ? 'bg-white/[0.10] text-ink'
                            : 'bg-elevated text-muted hover:bg-white/[0.08] hover:text-ink'
                    }`}
                  >
                    <span className="mt-[1px] shrink-0">
                      {showRight ? (
                        <Check size={12} className="text-success" />
                      ) : showWrong ? (
                        <X size={12} className="text-danger" />
                      ) : (
                        <span className="grid h-3 w-3 place-items-center rounded-full border border-current" />
                      )}
                    </span>
                    {option}
                  </button>
                );
              })}
            </div>
            {answered && (
              <p className={`mt-2 text-[10.5px] leading-relaxed ${isRight ? 'text-success' : 'text-danger'}`}>
                {isRight ? `Tepat. ${quiz.why}` : 'Belum tepat. Baca ulang materi lalu pilih jawaban lain.'}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ModuleReader({
  module,
  done,
  onBack,
  onComplete,
  onNext,
}: {
  module: Module;
  done: boolean;
  onBack: () => void;
  onComplete: () => Promise<void>;
  onNext: () => void;
}) {
  const [correct, setCorrect] = useState(done);
  const [saving, setSaving] = useState(false);
  const position = MODULES.findIndex((item) => item.id === module.id) + 1;

  return (
    <div className="space-y-4 pb-20">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1.5 text-[11px] font-medium text-muted transition active:scale-95 hover:text-ink"
        >
          <ArrowLeft size={12} /> Kurikulum
        </button>
        <span className="text-[10.5px] text-silver">
          Modul {position} dari {MODULES.length}
        </span>
      </div>

      <header className="space-y-1.5">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-silver">{module.track}</p>
        <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.03em] text-ink">{module.title}</h1>
        <p className="text-[12px] leading-relaxed text-muted">{module.subtitle}</p>
        <p className="flex items-center gap-1.5 text-[10px] text-silver">
          <Clock size={10} /> {module.minutes} menit baca
          {done && (
            <span className="ml-1 flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5 text-ink ring-1 ring-white/15">
              <Check size={9} strokeWidth={3} /> selesai
            </span>
          )}
        </p>
      </header>

      <section className="space-y-2.5 rounded-[18px] bg-surface p-4 shadow-card">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
          <BookOpen size={11} /> Konsep
        </p>
        {module.concept.map((paragraph) => (
          <p key={paragraph} className="text-[12.5px] leading-[1.75] text-muted">
            {paragraph}
          </p>
        ))}
        {module.diagram && (
          <CodeBlock
            label={module.diagram.label}
            language={module.diagram.language}
            code={module.diagram.code}
          />
        )}
      </section>

      <section className="space-y-2">
        <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
          Bandingkan prompt
        </p>
        <div className="rounded-[16px] border border-danger/30 bg-danger/[0.06] p-3">
          <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-semibold text-danger">
            <X size={11} strokeWidth={3} /> Kurang tepat
          </p>
          <PromptBlock code={module.badPrompt} label="prompt" />
        </div>
        <div className="rounded-[16px] border border-success/30 bg-success/[0.06] p-3">
          <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-semibold text-success">
            <Check size={11} strokeWidth={3} /> Terstruktur
          </p>
          <PromptBlock code={module.goodPrompt} label="prompt terstruktur" />
        </div>
      </section>

      <section className="rounded-[18px] bg-surface shadow-card p-4">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
          <Lightbulb size={11} /> Poin kunci
        </p>
        <ul className="mt-2 space-y-1.5">
          {module.takeaways.map((point) => (
            <li key={point} className="flex gap-2 text-[11.5px] leading-relaxed text-muted">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-silver" />
              {point}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2.5">
        <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
          Cek pemahaman
        </p>
        <QuizCard key={module.id} module={module} onAllCorrect={setCorrect} />
      </section>

      <div className="sticky bottom-2 z-10 space-y-1.5 rounded-[16px] bg-elevated p-2 shadow-pill">
        <button
          type="button"
          disabled={!correct || saving}
          onClick={async () => {
            setSaving(true);
            await onComplete();
            setSaving(false);
            onNext();
          }}
          className={`flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-3 text-[12.5px] font-semibold transition active:scale-[.99] ${
            correct && !saving
              ? 'bg-ink text-canvas'
              : 'cursor-not-allowed bg-elevated text-silver'
          }`}
        >
          {done ? 'Lanjut ke modul berikutnya' : 'Selesaikan & lanjut ke modul berikutnya'}
          <Check size={14} strokeWidth={3} />
        </button>
        {!correct && (
          <p className="pb-0.5 text-center text-[10px] text-silver">
            Jawab semua cek pemahaman dengan benar untuk membuka tombol ini.
          </p>
        )}
      </div>
    </div>
  );
}

function PromptCollection({ notify }: { notify: (message: string) => void }) {
  return (
    <div className="space-y-3">
      <p className="text-[11.5px] leading-relaxed text-muted">
        Salin template, ganti bagian dalam tanda kurung, lalu tempel di ruang kerja Agent. Setiap template
        sudah memuat batasan dan definisi selesai.
      </p>
      {PROMPT_TEMPLATES.map((template) => (
        <article
          key={template.id}
          className="space-y-2.5 rounded-[18px] bg-surface p-3.5 shadow-card"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{template.title}</h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{template.tagline}</p>
            </div>
            <CopyButton
              value={template.prompt}
              label="Salin prompt"
              onCopied={() => notify(`Prompt "${template.title}" tersalin`)}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {template.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-elevated px-2 py-0.5 text-[9.5px] font-medium text-muted"
              >
                {tag}
              </span>
            ))}
          </div>
          <PromptBlock
            code={template.prompt}
            label="prompt"
            maxHeight="190px"
            copyable
            onCopied={() => notify(`Prompt "${template.title}" tersalin`)}
          />
        </article>
      ))}
    </div>
  );
}

export function KelasPage() {
  const { progress, completeModule, notify } = useExFlow();
  const [tab, setTab] = useState<'kurikulum' | 'prompt'>('kurikulum');
  const [openId, setOpenId] = useState<string | null>(null);

  const done = useMemo(() => MODULES.filter((module) => progress.includes(module.id)).length, [progress]);
  const percent = Math.round((done / MODULES.length) * 100);
  const open = openId ? moduleById(openId) : null;

  const goNext = () => {
    if (!open) return;
    const index = MODULES.findIndex((module) => module.id === open.id);
    const next = MODULES[index + 1];
    if (next) setOpenId(next.id);
    else setOpenId(null);
  };

  return (
    <div className="space-y-3.5 px-4 pb-6 pt-3 lg:px-5">
      {open ? (
        <ModuleReader
          key={open.id}
          module={open}
          done={progress.includes(open.id)}
          onBack={() => setOpenId(null)}
          onComplete={() => completeModule(open.id)}
          onNext={goNext}
        />
      ) : (
        <>
          <header className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-[9px] bg-surface shadow-card text-ink">
                <GraduationCap size={15} strokeWidth={2} />
              </span>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-silver">
                Akademi Vibe Coding
              </span>
            </div>
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink">
              Kelas Vibe Coding
            </h1>
            <p className="max-w-[46ch] text-[12px] leading-relaxed text-muted">
              Dua belas modul berurutan: dari nol, membangun bertahap, sampai menjalankan agensi.
            </p>
          </header>

          <ProgressCard done={done} percent={percent} />

          <Segmented
            value={tab}
            onChange={setTab}
            size="sm"
            options={[
              { value: 'kurikulum', label: 'Kurikulum', count: MODULES.length },
              { value: 'prompt', label: 'Prompt proyek', count: PROMPT_TEMPLATES.length },
            ]}
          />

          {tab === 'kurikulum' ? (
            <div className="space-y-4">
              {TRACKS.map((track) => (
                <section key={track.id} className="space-y-2">
                  <div className="flex items-baseline justify-between px-0.5">
                    <h2 className="text-[12px] font-semibold tracking-[-0.01em] text-ink">{track.label}</h2>
                    <span className="text-[10px] text-silver">{track.hint}</span>
                  </div>
                  <div className="space-y-1.5">
                    {MODULES.filter((module) => module.track === track.id).map((module) => (
                      <ModuleRow
                        key={module.id}
                        module={module}
                        index={MODULES.findIndex((item) => item.id === module.id)}
                        done={progress.includes(module.id)}
                        onOpen={() => setOpenId(module.id)}
                      />
                    ))}
                  </div>
                </section>
              ))}
              <p className="flex items-start gap-1.5 px-1 text-[10.5px] leading-relaxed text-silver">
                <BookOpen size={11} className="mt-[2px] shrink-0" />
                Setiap modul berisi konsep, perbandingan prompt, dan cek pemahaman. Tidak ada tombol kirim
                ke Agent di modul teori.
              </p>
            </div>
          ) : (
            <PromptCollection notify={notify} />
          )}
        </>
      )}
    </div>
  );
}
