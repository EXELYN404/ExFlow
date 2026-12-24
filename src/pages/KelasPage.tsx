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
import { api, isTauri } from '../lib/api';
import { licenseName, licenseToken } from '../components/LicenseGate';
import { useExFlow } from '../lib/store';
import { CodeBlock, CopyButton, PromptBlock } from '../components/Code';
import { Segmented } from '../components/Ui';

const CERT_W = 1600;
const CERT_H = 1130;
const SANS = 'Inter, "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

// Exact geometry of BrandMark in src/components/Logos.tsx (32x32 viewBox).
const BRAND_CHEVRONS = 'M13.6 8.6 9.4 14l4.2 5.4M18.4 8.6 22.6 14l-4.2 5.4';
const BRAND_BOOK_LEFT = 'M7.2 20.9 14.9 22.9v3.6L7.2 24.5z';
const BRAND_BOOK_RIGHT = 'M24.8 20.9 17.1 22.9v3.6l7.7-2z';

function tracked(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number, align: 'center' | 'left' = 'center') {
  const chars = Array.from(text);
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + spacing * (chars.length - 1);
  let x = align === 'left' ? cx : cx - total / 2;
  ctx.textAlign = 'left';
  chars.forEach((char, index) => {
    ctx.fillText(char, x, y);
    x += widths[index] + spacing;
  });
}

function metallic(ctx: CanvasRenderingContext2D) {
  const g = ctx.createLinearGradient(0, 0, CERT_W, CERT_H);
  g.addColorStop(0, '#8A8A93');
  g.addColorStop(0.2, '#E4E4E7');
  g.addColorStop(0.4, '#A1A1AA');
  g.addColorStop(0.62, '#F4F4F5');
  g.addColorStop(0.82, '#A1A1AA');
  g.addColorStop(1, '#8A8A93');
  return g;
}

function drawBrandMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 32, size / 32);
  ctx.fillStyle = '#08080A';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, 31, 31, 9);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(BRAND_CHEVRONS));
  ctx.fillStyle = '#FFFFFF';
  ctx.fill(new Path2D(BRAND_BOOK_LEFT));
  ctx.fill(new Path2D(BRAND_BOOK_RIGHT));
  ctx.restore();
}

function drawCertificate(name: string, certId: string, issuedAt: number) {
  const canvas = document.createElement('canvas');
  canvas.width = CERT_W;
  canvas.height = CERT_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const cx = CERT_W / 2;

  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, CERT_W, CERT_H);
  const spot = ctx.createRadialGradient(cx, 60, 30, cx, 60, 1020);
  spot.addColorStop(0, '#1C1C20');
  spot.addColorStop(0.45, '#0C0C0F');
  spot.addColorStop(1, '#050507');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, CERT_W, CERT_H);

  const vignette = ctx.createRadialGradient(cx, 470, 280, cx, 470, 1000);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.65, 'rgba(0,0,0,0.3)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.86)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, CERT_W, CERT_H);

  ctx.strokeStyle = 'rgba(255,255,255,0.012)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= CERT_W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CERT_H);
    ctx.stroke();
  }
  for (let y = 0; y <= CERT_H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CERT_W, y);
    ctx.stroke();
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(74, 74, CERT_W - 148, CERT_H - 148);
  ctx.clip();
  ctx.strokeStyle = 'rgba(228,228,231,0.055)';
  ctx.lineWidth = 1;
  for (let r = 236; r <= 470; r += 26) {
    ctx.beginPath();
    ctx.arc(cx, 462, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(228,228,231,0.038)';
  for (let r = 236; r <= 470; r += 26) {
    ctx.beginPath();
    ctx.arc(cx - 188, 462, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 188, 462, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = metallic(ctx);
  ctx.lineWidth = 2.6;
  ctx.strokeRect(40, 40, CERT_W - 80, CERT_H - 80);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 72, CERT_W - 144, CERT_H - 144);

  ctx.strokeStyle = metallic(ctx);
  ctx.lineWidth = 2.8;
  const len = 54;
  const bracket = (x: number, y: number, sx: number, sy: number) => {
    ctx.beginPath();
    ctx.moveTo(x + sx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * len);
    ctx.stroke();
  };
  bracket(44, 44, 1, 1);
  bracket(CERT_W - 44, 44, -1, 1);
  bracket(44, CERT_H - 44, 1, -1);
  bracket(CERT_W - 44, CERT_H - 44, -1, -1);

  drawBrandMark(ctx, cx - 36, 100, 72);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 13px Inter, system-ui, sans-serif';
  tracked(ctx, 'EXELYN RESEARCH • OFFICIAL CERTIFICATION', cx, 218, 5.8);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 68px ${SANS}`;
  tracked(ctx, 'CERTIFICATE OF COMPLETION', cx, 320, 4);

  ctx.fillStyle = '#8A8A93';
  ctx.font = '500 13px Inter, system-ui, sans-serif';
  tracked(ctx, 'CERTIFIED VIBE CODING & AI AGENT ARCHITECT', cx, 366, 4.6);

  ctx.fillStyle = '#71717A';
  ctx.font = '500 12px Inter, system-ui, sans-serif';
  tracked(ctx, 'THIS IS TO CERTIFY THAT', cx, 448, 7);

  let size = 72;
  ctx.font = `600 ${size}px ${SANS}`;
  while (ctx.measureText(name).width > 1040 && size > 40) {
    size -= 3;
    ctx.font = `600 ${size}px ${SANS}`;
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(name, cx, 548);

  ctx.fillStyle = metallic(ctx);
  ctx.beginPath();
  ctx.moveTo(cx - 216, 602);
  ctx.lineTo(cx, 598.6);
  ctx.lineTo(cx + 216, 602);
  ctx.lineTo(cx, 605.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#A1A1AA';
  ctx.font = `300 22px ${SANS}`;
  ctx.textAlign = 'center';
  [
    'Has successfully completed the 12-Module Intensive Curriculum in Modern',
    'Software Architecture, Autonomous AI Agents, and Production Vibe Coding',
    'using ExFlow Studio.',
  ].forEach((line, index) => ctx.fillText(line, cx, 660 + index * 37));

  const leftX = 150;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#52525B';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  tracked(ctx, 'CREDENTIAL ID', leftX, 888, 4.8, 'left');
  ctx.fillStyle = '#E4E4E7';
  ctx.font = '500 21px "SFMono-Regular", ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(certId, leftX, 926);
  ctx.fillStyle = '#52525B';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  tracked(ctx, 'DATE OF ISSUE', leftX, 972, 4.8, 'left');
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '400 18px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    new Date(issuedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }),
    leftX,
    1006,
  );

  const sealX = 1180;
  const sealY = 876;
  ctx.strokeStyle = metallic(ctx);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(228,228,231,0.38)';
  for (let i = 0; i < 56; i += 1) {
    const angle = (i / 56) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sealX + Math.cos(angle) * 76, sealY + Math.sin(angle) * 76, 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 16px ${SANS}`;
  tracked(ctx, 'EXFLOW', sealX, sealY - 10, 3.4);
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 8.5px Inter, system-ui, sans-serif';
  tracked(ctx, 'CERTIFIED', sealX, sealY + 8, 4.4);
  ctx.fillStyle = '#71717A';
  ctx.font = '400 7px Inter, system-ui, sans-serif';
  tracked(ctx, 'VIBE CODING ARCHITECT', sealX, sealY + 28, 1.4);

  ctx.strokeStyle = 'rgba(228,228,231,0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sealX - 120, 976);
  ctx.lineTo(sealX + 120, 976);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 20px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Exelyn Research', sealX, 1008);
  ctx.fillStyle = '#71717A';
  ctx.font = '400 13px Inter, system-ui, sans-serif';
  ctx.fillText('Founder & Principal Architect', sealX, 1032);

  ctx.fillStyle = '#3F3F46';
  ctx.font = '500 10px Inter, system-ui, sans-serif';
  tracked(ctx, 'EXFLOW STUDIO · EXELYN RESEARCH', cx, 1078, 5.4);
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
      if (isTauri) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('Sertifikat gagal dibuat');
        const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
        const { invoke } = await import('@tauri-apps/api/core');
        const path = await invoke<string>('save_certificate_png', { name: res.cert_id, bytes });
        notify(`Sertifikat tersimpan di ${path}`);
        return;
      }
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
