// Neuronul live din sidebar (cererea lui Stefan, 30–31 dec 2026):
// neuronul biologic vs artificial din imaginea trimisă de el, făcut
// interactiv — dendrite = intrări x1–x5, sinapse = greutăți w,
// corp celular = suma ponderată z, prag = sigmoid σ(z), axon cu
// mielină și terminale, puls animat cu viteză după rata de
// descărcare, spike-uri, curba sigmoid cu punctul curent și
// derivata σ′(z). Valorile de pornire sunt cele din imagine
// (x 1,29/−0,79/0,94/1,29/−0,94; w +0,85/−0,60/+0,70/+0,45/−0,50;
// b +0,20; ieșire 0,970) și sunt etichetate cinstit ca
// demonstrație interactivă, NU ca greutăți antrenate. Separat, jos,
// instantaneul real raportat al lui Diez Aciclic (neuron ascuns din
// greutățile locale, recalculat la 31 dec 2026: reproduce exact
// 91,46% / top-3 99,11% pe testul de poziționare), cu precizarea că
// Diez folosește tanh + softmax, nu sigmoidul din demonstrație.
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Zap } from "lucide-react";

const INITIAL_X = [1.29, -0.79, 0.94, 1.29, -0.94];
const INITIAL_W = [0.85, -0.6, 0.7, 0.45, -0.5];
const INITIAL_B = 0.2;

function fmt(value: number, digits = 2, signed = false): string {
  const text = Math.abs(value).toFixed(digits).replace(".", ",");
  if (value < 0) return `−${text}`;
  return signed ? `+${text}` : text;
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

const ROW_Y = [42, 71, 100, 129, 158];
const CELL = { x: 168, y: 100 };
const AXON = { x1: 196, x2: 306, y: 100 };

export function LiveNeuron() {
  const [xs, setXs] = useState<number[]>(INITIAL_X);
  const [ws, setWs] = useState<number[]>(INITIAL_W);
  const [bias, setBias] = useState(INITIAL_B);
  const [playing, setPlaying] = useState(
    () => typeof window === "undefined"
      || !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  // Faza pulsului (0..1 pe axon) și derularea spike-urilor (px),
  // accumulate cu viteza dată de rata de descărcare curentă, ca
  // mișcarea glisoarelor să nu facă pulsul să sară.
  const [pulse, setPulse] = useState(0.35);
  const [spikeScroll, setSpikeScroll] = useState(0);
  const rateRef = useRef(0.97);
  const spikeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const contributions = xs.map((x, i) => x * (ws[i] ?? 0));
  const z = contributions.reduce((sum, c) => sum + c, 0) + bias;
  const y = sigmoid(z);
  const derivative = y * (1 - y);
  // Scara din imagine: la ieșirea 0,970 neuronul „trage” la ~80 Hz.
  const firingHz = Math.round(y * 82);
  rateRef.current = y;
  // Spike-uri: spațierea și înălțimea urmează rata de descărcare.
  const spikeSpacing = 26 + (1 - y) * 74;
  const spikeHeight = 5 + y * 27;

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const rate = rateRef.current;
      setPulse((p) => (p + dt * (0.1 + rate * 0.95)) % 1);
      setSpikeScroll((s) => s + dt * (14 + rate * 150));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // Spike-urile pe canvas: bare aurii cu vârf roz, derulate spre
  // stânga; spațierea/înălțimea urmează rata de descărcare.
  useEffect(() => {
    const canvas = spikeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.width;
    const heightPx = canvas.height;
    ctx.clearRect(0, 0, width, heightPx);
    ctx.strokeStyle = "#3d4a85";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, heightPx - 4);
    ctx.lineTo(width, heightPx - 4);
    ctx.stroke();
    const scroll = Number.isFinite(spikeScroll) ? spikeScroll : 0;
    const bars = 72;
    const barWidth = width / bars;
    for (let i = 0; i < bars; i += 1) {
      const px = (i / (bars - 1)) * 360;
      const within = ((px + scroll) % spikeSpacing + spikeSpacing) % spikeSpacing;
      const distance = within - spikeSpacing * 0.25;
      const sigma = Math.max(2.5, spikeSpacing * 0.09);
      const shape = Math.exp(-(distance * distance) / (2 * sigma * sigma));
      const barHeight = Math.max(4, shape * spikeHeight * 2);
      ctx.fillStyle = shape > 0.72 ? "#ff5d8f" : "#ffd166";
      ctx.globalAlpha = 0.35 + shape * 0.65;
      ctx.fillRect(i * barWidth + 1, heightPx - 4 - barHeight,
        Math.max(2, barWidth - 2), barHeight);
    }
    ctx.globalAlpha = 1;
  });

  const reset = () => {
    setXs(INITIAL_X);
    setWs(INITIAL_W);
    setBias(INITIAL_B);
  };
  const atInitial = xs.every((x, i) => x === INITIAL_X[i])
    && ws.every((w, i) => w === INITIAL_W[i]) && bias === INITIAL_B;

  // Curba sigmoid + derivata, punctul curent marcat.
  const curveW = 176;
  const curveH = 104;
  const mapX = (v: number) => 10 + ((v + 6) / 12) * (curveW - 20);
  const mapY = (v: number) => curveH - 12 - v * (curveH - 24);
  const sigmoidPath = Array.from({ length: 61 }, (_, i) => {
    const v = -6 + i * 0.2;
    return `${i === 0 ? "M" : "L"}${mapX(v).toFixed(1)},${mapY(sigmoid(v)).toFixed(1)}`;
  }).join(" ");
  const derivativePath = Array.from({ length: 61 }, (_, i) => {
    const v = -6 + i * 0.2;
    const s = sigmoid(v);
    return `${i === 0 ? "M" : "L"}${mapX(v).toFixed(1)},${mapY(s * (1 - s)).toFixed(1)}`;
  }).join(" ");
  const pointX = mapX(Math.max(-6, Math.min(6, z)));


  return (
    <section aria-label="Neuronul live: demonstrație interactivă și Diez Aciclic real"
      className="overflow-hidden rounded-xl border border-[#2a3560] bg-[#0b1026] px-3 py-2.5 text-[#e8ecff]">
      <div className="flex flex-wrap items-center gap-1.5">
        <h3 className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-bold">
          <Zap size={15} aria-hidden className="shrink-0 text-[#ffd166]" />
          Neuronul live
        </h3>
        <button type="button" onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pune pulsul pe pauză" : "Pornește pulsul"}
          aria-pressed={playing}
          className="flex items-center gap-1 rounded-full border border-[#3d4a85] px-2.5 py-1 text-xs font-semibold">
          {playing
            ? <><Pause size={12} aria-hidden /> Pauză</>
            : <><Play size={12} aria-hidden /> Pornește</>}
        </button>
        <button type="button" onClick={reset} disabled={atInitial}
          aria-label="Revino la valorile din imagine"
          className="flex items-center gap-1 rounded-full border border-[#3d4a85] px-2.5 py-1 text-xs font-semibold disabled:opacity-40">
          <RotateCcw size={12} aria-hidden /> Imagine
        </button>
      </div>
      <p className="mt-1 text-xs leading-snug text-[#aebadd]">
        <strong className="text-[#ffd166]">Demonstrație interactivă</strong> cu
        valorile din imaginea trimisă de tine (neuron biologic vs
        artificial): dendrite = intrări, sinapse = greutăți, corp
        celular = sumă ponderată, prag = sigmoid. Nu sunt greutățile
        antrenate ale lui Diez — cele reale sunt jos, separat.
        {atInitial && (
          <> În imagine termenii rotunjiți dau z = 3,480; din valorile
          afișate exact rezultă z = {fmt(z, 3)}, ieșire {fmt(y, 3)}.</>
        )}
      </p>

      <svg viewBox="0 0 360 196" className="mt-1 w-full" role="img"
        aria-label={`Diagrama neuronului: 5 dendrite cu intrările, sinapsele cu greutățile, corpul celular cu suma ponderată z egal ${fmt(z, 3)}, axonul cu mielină și terminalele; ieșirea sigmoid este ${fmt(y, 3)}`}>
        <text x="4" y="13" fontSize="8.5" fill="#aebadd">Dendrite</text>
        <text x="71" y="13" fontSize="8.5" fill="#aebadd" textAnchor="middle">Sinapse</text>
        <text x={CELL.x} y="13" fontSize="8.5" fill="#aebadd" textAnchor="middle">Corp celular</text>
        <text x="251" y="13" fontSize="8.5" fill="#aebadd" textAnchor="middle">Axon + mielină</text>
        <text x="356" y="13" fontSize="8.5" fill="#aebadd" textAnchor="end">Terminale</text>

        {ROW_Y.map((cy, i) => {
          const x = xs[i] ?? 0;
          const w = ws[i] ?? 0;
          const c = contributions[i] ?? 0;
          const positive = x >= 0;
          return (
            <g key={i}>
              <path d={`M94,${cy} C 118,${cy} 128,${CELL.y + (cy - CELL.y) * 0.35} ${CELL.x - 24},${CELL.y + (cy - CELL.y) * 0.22}`}
                fill="none" stroke="#ff5d8f" strokeLinecap="round"
                strokeWidth={0.8 + Math.min(3, Math.abs(c) * 2.6)}
                opacity={0.35 + Math.min(0.6, Math.abs(c))} />
              <path d={`M112,${cy + (CELL.y - cy) * 0.18} l10,${cy < CELL.y ? -7 : 7} M122,${cy + (CELL.y - cy) * 0.3} l9,${cy < CELL.y ? 6 : -6}`}
                fill="none" stroke="#ff5d8f" strokeWidth="0.8" opacity="0.55" />
              <circle cx="26" cy={cy} r="13" fill="#101736"
                stroke={positive ? "#ffd166" : "#57d7e8"} strokeWidth="1.6" />
              <text x="26" y={cy + 3} fontSize="8.5" fontWeight="bold"
                fill="#e8ecff" textAnchor="middle">{fmt(x)}</text>
              <text x="26" y={cy - 16} fontSize="8" fill="#aebadd" textAnchor="middle">
                x{i + 1}
              </text>
              <rect x="48" y={cy - 10} width="46" height="20" rx="6"
                fill="#161f47" stroke="#3d4a85" />
              <text x="71" y={cy + 1} fontSize="9" fontWeight="bold"
                fill="#e8ecff" textAnchor="middle">{fmt(w, 2, true)}</text>
              <text x="71" y={cy + 19} fontSize="7.5" fill="#ffd166" textAnchor="middle">
                {fmt(c, 3, true)}
              </text>
            </g>
          );
        })}

        <circle cx={CELL.x} cy={CELL.y} r="27" fill="#d94f30" stroke="#ff8c66" strokeWidth="2" />
        <circle cx={CELL.x} cy={CELL.y} r="11" fill="#7a1f1f" stroke="#ffb199" strokeWidth="1" />
        <circle cx={CELL.x + 3} cy={CELL.y - 3} r="3.5" fill="#ffd166" />
        <text x={CELL.x} y={CELL.y - 34} fontSize="11" fontWeight="bold"
          fill="#e8ecff" textAnchor="middle">Σ</text>
        <text x={CELL.x} y={CELL.y + 42} fontSize="8.5" fill="#aebadd" textAnchor="middle">
          z = {fmt(z, 3)}
        </text>

        <line x1={AXON.x1} y1={AXON.y} x2={AXON.x2} y2={AXON.y}
          stroke="#ff5d8f" strokeWidth="3" strokeLinecap="round" />
        {[204, 234, 264].map((mx, i) => (
          <rect key={mx} x={mx} y={AXON.y - 9} width="24" height="18" rx="9"
            fill="#cfd8ff" stroke="#8fa3e8" strokeWidth="1.2"
            transform={`rotate(${i % 2 === 0 ? -4 : 4} ${mx + 12} ${AXON.y})`} />
        ))}
        {[60, 80, 100, 120, 140].map((ty) => (
          <g key={ty}>
            <path d={`M${AXON.x2},${AXON.y} C 324,${AXON.y} 332,${ty} 344,${ty}`}
              fill="none" stroke="#ff5d8f" strokeWidth="1.6" opacity="0.85" />
            <circle cx="347" cy={ty} r="3.2" fill="#ffd166" opacity={0.35 + y * 0.65} />
          </g>
        ))}
        {[0, 0.38, 0.76].map((offset) => {
          const progress = (pulse + offset) % 1;
          const px = AXON.x1 + progress * (AXON.x2 - AXON.x1);
          return (
            <g key={offset} opacity={0.25 + y * 0.75}>
              <circle cx={px} cy={AXON.y} r={7 + y * 5} fill="#ffd166" opacity="0.25" />
              <circle cx={px} cy={AXON.y} r={2.6 + y * 2.2} fill="#ffd166" />
            </g>
          );
        })}
        <text x="244" y={AXON.y + 36} fontSize="8.5" fill="#aebadd" textAnchor="middle">
          noduri Ranvier între tecile de mielină
        </text>
      </svg>

      <div className="grid grid-cols-2 items-start gap-2">
        <dl className="space-y-1.5 text-center">
          <div className="rounded-lg border border-[#3d4a85] bg-[#101736] px-2 py-1.5">
            <dd className="text-lg font-bold leading-tight text-[#ffd166]">{fmt(y, 3)}</dd>
            <dt className="text-[11px] text-[#aebadd]">
              ieșire σ(z) = rata de descărcare · ≈{firingHz} Hz pe scara din imagine
            </dt>
          </div>
          <div className="rounded-lg border border-[#3d4a85] bg-[#101736] px-2 py-1.5">
            <dd className="text-base font-bold leading-tight">z = {fmt(z, 3)}</dd>
            <dt className="text-[11px] text-[#aebadd]">suma ponderată Σ wᵢxᵢ + b</dt>
          </div>
          <div className="rounded-lg border border-[#3d4a85] bg-[#101736] px-2 py-1.5">
            <dd className="text-base font-bold leading-tight text-[#57d7e8]">
              σ′(z) = {fmt(derivative, 3)}
            </dd>
            <dt className="text-[11px] text-[#aebadd]">derivata σ(z)·(1−σ(z))</dt>
          </div>
        </dl>
        <figure>
          <svg viewBox={`0 0 ${curveW} ${curveH}`} className="w-full" role="img"
            aria-label={`Curba sigmoid cu punctul curent la z egal ${fmt(z, 3)}, ieșire ${fmt(y, 3)}; derivata este ${fmt(derivative, 3)}`}>
            <line x1="10" y1={mapY(0)} x2={curveW - 10} y2={mapY(0)} stroke="#3d4a85" />
            <line x1={mapX(0)} y1="8" x2={mapX(0)} y2={mapY(0)} stroke="#3d4a85" strokeDasharray="3 3" />
            <path d={derivativePath} fill="none" stroke="#57d7e8" strokeWidth="1.6" />
            <path d={sigmoidPath} fill="none" stroke="#e8ecff" strokeWidth="2" />
            <line x1={pointX} y1={mapY(y)} x2={pointX} y2={mapY(0)}
              stroke="#ffd166" strokeDasharray="3 3" />
            <circle cx={pointX} cy={mapY(y)} r="4" fill="#ff5d8f" stroke="#ffd166" strokeWidth="1.4" />
            <text x={curveW - 12} y="18" fontSize="9" fill="#e8ecff" textAnchor="end">σ(z)</text>
            <text x={curveW - 12} y={mapY(0.25) - 4} fontSize="9" fill="#57d7e8" textAnchor="end">σ′(z)</text>
            <text x={pointX} y={curveH - 1} fontSize="8.5" fill="#ffd166" textAnchor="middle">
              z = {fmt(z)}
            </text>
          </svg>
          <figcaption className="text-center text-[11px] text-[#aebadd]">
            activarea logistică și derivata ei
          </figcaption>
        </figure>
      </div>

      <figure className="mt-2">
        <canvas ref={spikeCanvasRef} width={720} height={92} role="img"
          aria-label={`Spike-uri: potențiale de acțiune cu frecvența după rata de descărcare, aproximativ ${firingHz} hertzi pe scara din imagine`}
          className="h-[46px] w-full" />
        <figcaption className="flex flex-wrap justify-between gap-1 text-[11px] text-[#aebadd]">
          <span>Spike-uri (potențial de membrană) — frecvența urmează ieșirea</span>
          <span role="status">{playing ? "puls pornit" : "puls pe pauză"}</span>
        </figcaption>
      </figure>

      <p className="mt-2 break-words font-mono text-[11px] leading-relaxed text-[#aebadd]">
        z = {contributions.map((c) => fmt(c, 3)).join(" + ")} + {fmt(bias, 3)} = {fmt(z, 3)}
      </p>

      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {xs.map((x, i) => (
          <div key={`x${i}`}>
            <label htmlFor={`neuron-x${i + 1}`}
              className="flex justify-between text-xs font-semibold">
              <span>x{i + 1} · dendrită</span>
              <span className="font-mono">{fmt(x)}</span>
            </label>
            <input id={`neuron-x${i + 1}`} type="range" min={-2} max={2} step={0.01}
              value={x} aria-label={`Intrarea x${i + 1} (dendrită)`}
              onChange={(e) => setXs(xs.map((v, j) => (j === i ? Number(e.target.value) : v)))}
              className="w-full" style={{ accentColor: "#ffd166" }} />
          </div>
        ))}
        {ws.map((w, i) => (
          <div key={`w${i}`}>
            <label htmlFor={`neuron-w${i + 1}`}
              className="flex justify-between text-xs font-semibold">
              <span>w{i + 1} · sinapsă</span>
              <span className="font-mono">{fmt(w, 2, true)}</span>
            </label>
            <input id={`neuron-w${i + 1}`} type="range" min={-1.5} max={1.5} step={0.01}
              value={w} aria-label={`Greutatea w${i + 1} (sinapsă)`}
              onChange={(e) => setWs(ws.map((v, j) => (j === i ? Number(e.target.value) : v)))}
              className="w-full" style={{ accentColor: "#ff5d8f" }} />
          </div>
        ))}
        <div className="col-span-2">
          <label htmlFor="neuron-bias"
            className="flex justify-between text-xs font-semibold">
            <span>b · bias (pragul de pornire)</span>
            <span className="font-mono">{fmt(bias, 2, true)}</span>
          </label>
          <input id="neuron-bias" type="range" min={-2} max={2} step={0.01}
            value={bias} aria-label="Biasul b"
            onChange={(e) => setBias(Number(e.target.value))}
            className="w-full" style={{ accentColor: "#57d7e8" }} />
        </div>
      </div>

      <div className="mt-3 border-t border-[#2a3560] pt-2.5">
        <h4 className="text-[13px] font-bold">
          Diez Aciclic real — instantaneu raportat, nu live
        </h4>
        <p className="mt-0.5 text-xs leading-snug text-[#aebadd]">
          Recalculat la 31 decembrie 2026 din fișierul local de
          greutăți (aceleași care reproduc 91,46% toate părțile și
          99,11% top-3 pe testul de poziționare). Arhitectura fără
          bucle: codare KD64 → embedding rol/familie/bază → fuziune
          tanh cu 96 de neuroni → softmax pe poziții. Diez folosește
          tanh + softmax, nu sigmoidul din demonstrația de sus.
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-1.5 text-center">
          {[
            ["Neuronul ascuns ales", "#25 din 96"],
            ["Intrări în neuron", "650"],
            ["Biasul lui real", "+0,146"],
            ["Activare medie pe test", "−0,085"],
            ["Împrăștierea activării (σ)", "0,808"],
            ["Exemple de test măsurate", "3.831"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-[#3d4a85] bg-[#101736] px-2 py-1.5">
              <dd className="text-sm font-bold leading-tight">{value}</dd>
              <dt className="text-[11px] text-[#aebadd]">{label}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs leading-snug text-[#aebadd]">
          Neuronul #25 e cel cu ieșirile cele mai puternice spre
          decizie: spre „dedesubt” −1,249, „nespecificat” −0,595,
          „dreapta-sus” +0,595, „stânga-dedesubt” +0,483. Cele mai
          mari greutăți de intrare ale lui (din trăsăturile numerice
          KD64): +1,162, +0,842, +0,829, −0,797, +0,777. Activarea
          lui pe test stă aproape de saturație (tanh între −1 și 1):
          când trage, trage hotărât.
        </p>
      </div>
    </section>
  );
}
