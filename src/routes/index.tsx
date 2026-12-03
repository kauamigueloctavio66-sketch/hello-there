import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Crown, Dices, History, House, RefreshCw, Sparkles, Ticket, Trophy, Users, Volume2, Wifi } from "lucide-react";

type DrawState = { numbers: number[]; updatedAt: number; round: number };
type Card = { name: string; numbers: number[]; id: string };
const STATE_KEY = "cgaux-bingo-state-v1";
const CARD_KEY = "cgaux-bingo-cards-v1";
const emptyState: DrawState = { numbers: [], updatedAt: 0, round: 1 };
const columns = [{ letter: "B", min: 1, max: 15 }, { letter: "I", min: 16, max: 30 }, { letter: "N", min: 31, max: 45 }, { letter: "G", min: 46, max: 60 }, { letter: "O", min: 61, max: 75 }];

function readState(): DrawState {
  try { const value = localStorage.getItem(STATE_KEY); return value ? JSON.parse(value) as DrawState : emptyState; } catch { return emptyState; }
}
function readCards(): Card[] {
  try { const value = localStorage.getItem(CARD_KEY); return value ? JSON.parse(value) as Card[] : []; } catch { return []; }
}
function makeCard(): number[] {
  const values: number[] = [];
  columns.forEach((column, index) => {
    const pool = Array.from({ length: column.max - column.min + 1 }, (_, i) => i + column.min);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    values.push(...pool.slice(0, 5).sort((a, b) => a - b));
  });
  const grid = Array.from({ length: 5 }, (_, row) => Array.from({ length: 5 }, (_, col) => values[col * 5 + row]));
  grid[2][2] = 0;
  return grid.flat();
}
function numberLabel(n: number) { return `${columns[Math.floor((n - 1) / 15)].letter}-${String(n).padStart(2, "0")}`; }

export const Route = createFileRoute("/")({ component: BingoApp });

function BingoApp() {
  const [page, setPage] = useState<"card" | "draw">("card");
  const [draw, setDraw] = useState<DrawState>(emptyState);
  const [cards, setCards] = useState<Card[]>([]);
  const [name, setName] = useState("");
  const [activeCard, setActiveCard] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setDraw(readState()); setCards(readCards());
    const sync = (event: StorageEvent) => {
      if (event.key === STATE_KEY) setDraw(event.newValue ? JSON.parse(event.newValue) as DrawState : emptyState);
      if (event.key === CARD_KEY) setCards(event.newValue ? JSON.parse(event.newValue) as Card[] : []);
    };
    window.addEventListener("storage", sync);
    const refresh = window.setInterval(() => { setDraw(readState()); setCards(readCards()); }, 1200);
    return () => { window.removeEventListener("storage", sync); window.clearInterval(refresh); };
  }, []);

  const active = cards.find(card => card.id === activeCard);
  const drawnSet = useMemo(() => new Set(draw.numbers), [draw.numbers]);
  const markedCount = active ? active.numbers.filter(n => n === 0 || drawnSet.has(n)).length : 0;
  const winner = active ? active.numbers.every(n => n === 0 || drawnSet.has(n)) : false;

  function saveDraw(next: DrawState) { localStorage.setItem(STATE_KEY, JSON.stringify({ ...next, updatedAt: Date.now() })); setDraw(next); }
  function createCard() {
    if (!name.trim()) { setNotice("Digite seu nome para criar sua cartela."); return; }
    const card = { id: crypto.randomUUID(), name: name.trim(), numbers: makeCard() };
    const next = [...cards, card]; localStorage.setItem(CARD_KEY, JSON.stringify(next)); setCards(next); setActiveCard(card.id); setName(""); setNotice("Cartela criada! Acompanhe os números por aqui."); 
  }
  function drawNext() {
    const remaining = Array.from({ length: 75 }, (_, i) => i + 1).filter(n => !draw.numbers.includes(n));
    if (!remaining.length) { setNotice("Todos os 75 números já foram sorteados."); return; }
    const number = remaining[Math.floor(Math.random() * remaining.length)];
    saveDraw({ ...draw, numbers: [...draw.numbers, number] }); setNotice(`Número ${numberLabel(number)} sorteado!`);
  }
  function undoLast() { if (!draw.numbers.length) return; saveDraw({ ...draw, numbers: draw.numbers.slice(0, -1) }); setNotice("Último número desfeito."); }
  function resetRound() {
    if (!window.confirm("Deseja encerrar esta rodada e apagar os números sorteados? As cartelas cadastradas serão mantidas.")) return;
    saveDraw({ numbers: [], updatedAt: Date.now(), round: draw.round + 1 }); setNotice("Nova rodada iniciada!");
  }

  return (
    <main className="bingo-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Bingo CGAUX início"><span className="brand-mark"><Dices size={25}/></span><span><strong>CGAUX</strong><small>BINGO DA EQUIPE</small></span></a>
        <div className="live-pill"><span className="live-dot"/> RODADA {String(draw.round).padStart(2, "0")} <span className="live-divider"/> <Wifi size={14}/> AO VIVO</div>
      </header>

      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> MOMENTO DE DESCONTRAÇÃO</div><h1>É hora do <em>Bingo!</em></h1><p>Uma rodada, muita torcida e a equipe CGAUX reunida.</p></div>
        <div className="hero-stamp"><span>75</span><small>NÚMEROS<br/>NA DISPUTA</small></div>
        <div className="hero-orb orb-one"/><div className="hero-orb orb-two"/>
      </section>

      <nav className="main-tabs" aria-label="Áreas do bingo">
        <button className={page === "card" ? "main-tab active" : "main-tab"} onClick={() => setPage("card")}><Ticket size={18}/> Minha cartela <span>01</span></button>
        <button className={page === "draw" ? "main-tab active" : "main-tab"} onClick={() => setPage("draw")}><Dices size={18}/> Painel do sorteio <span>02</span></button>
      </nav>

      {page === "card" ? (
        <section className="content-grid">
          <div className="panel card-panel">
            <div className="panel-heading"><div><div className="eyebrow dark-eyebrow">PARTICIPANTE</div><h2>Sua cartela</h2></div><span className="panel-icon"><Ticket size={19}/></span></div>
            {!active ? <div className="empty-card">
              <div className="empty-illustration"><Ticket size={36}/><Sparkles size={17}/></div><h3>Entre na brincadeira!</h3><p>Informe seu nome para gerar uma cartela exclusiva com 24 números.</p>
              {cards.length > 0 && <div className="saved-cards"><span>JÁ TEM CARTELA?</span>{cards.map(card => <button key={card.id} onClick={() => setActiveCard(card.id)}><span className="saved-avatar">{card.name.slice(0,1).toUpperCase()}</span>{card.name}<span>Entrar →</span></button>)}</div>}
              <label htmlFor="participant-name">SEU NOME</label><input id="participant-name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && createCard()} placeholder="Como podemos te chamar?"/>
              <button className="primary-btn full-btn" onClick={createCard}>Gerar minha cartela <Sparkles size={17}/></button>
            </div> : <>
              <div className="player-line"><div className="avatar">{active.name.slice(0,1).toUpperCase()}</div><div><strong>{active.name}</strong><small>Participando da rodada {draw.round}</small></div><button className="text-btn" onClick={() => setActiveCard("")}>Trocar</button></div>
              <div className="bingo-board">
                {columns.map(col => <div className="bingo-letter" key={col.letter}>{col.letter}</div>)}
                {Array.from({length:25}, (_, i) => {
                  const n = active.numbers[i]; const marked = n === 0 || drawnSet.has(n);
                  return <div key={i} className={n === 0 ? "bingo-cell free-cell" : marked ? "bingo-cell marked-cell" : "bingo-cell"}>{n === 0 ? <span>★</span> : <>{n}{marked && <i>✓</i>}</>}</div>;
                })}
              </div>
              <div className="progress-row"><span>Números marcados</span><strong>{markedCount}/25</strong></div><div className="progress-track"><span style={{width: `${markedCount / 25 * 100}%`}}/></div>
              {winner && <div className="winner-banner"><Trophy size={20}/> BINGO! Parabéns, {active.name}!</div>}
              <p className="helper-note"><Wifi size={14}/> Sua cartela acompanha os sorteios automaticamente.</p>
            </>}
            {notice && <p className="notice">{notice}</p>}
          </div>
          <aside className="side-column">
            <div className="panel now-panel"><div className="eyebrow dark-eyebrow">ÚLTIMO NÚMERO</div><div className="last-ball">{draw.numbers.length ? draw.numbers[draw.numbers.length - 1] : "—"}</div><strong>{draw.numbers.length ? numberLabel(draw.numbers[draw.numbers.length - 1]) : "Aguardando sorteio"}</strong><p>Fique de olho! Os números aparecem aqui em tempo real.</p></div>
            <div className="panel history-panel"><div className="panel-heading compact"><h3><History size={17}/> Já saíram</h3><span>{draw.numbers.length} de 75</span></div><div className="history-balls">{draw.numbers.length ? [...draw.numbers].reverse().slice(0, 18).map((n,i) => <span className={i === 0 ? "history-ball latest" : "history-ball"} key={n}>{n}</span>) : <p>Nenhum número sorteado ainda.</p>}</div></div>
          </aside>
        </section>
      ) : (
        <section className="draw-layout">
          <div className="panel draw-main">
            <div className="draw-title"><div><div className="eyebrow dark-eyebrow">CONTROLE DA RODADA</div><h2>Painel do sorteio</h2><p>Prepare a torcida. O próximo número está a um clique.</p></div><div className="round-tag">RODADA {draw.round}</div></div>
            <div className="draw-stage"><div className="stage-label">NÚMERO SORTEADO</div><div className="draw-ball">{draw.numbers.length ? draw.numbers[draw.numbers.length - 1] : "?"}</div><div className="draw-code">{draw.numbers.length ? numberLabel(draw.numbers[draw.numbers.length - 1]) : "PRONTO PARA COMEÇAR"}</div></div>
            <div className="draw-actions"><button className="primary-btn draw-button" onClick={drawNext} disabled={draw.numbers.length >= 75}><Dices size={20}/>{draw.numbers.length ? "Sortear próximo número" : "Iniciar sorteio"}</button><button className="secondary-btn" onClick={undoLast} disabled={!draw.numbers.length}><RefreshCw size={17}/> Desfazer</button><button className="quiet-btn" onClick={resetRound}><RefreshCw size={15}/> Nova rodada</button></div>
            <div className="draw-stats"><div><strong>{draw.numbers.length}</strong><span>SORTEADOS</span></div><div><strong>{75 - draw.numbers.length}</strong><span>RESTANTES</span></div><div><strong>{cards.length}</strong><span>CARTELAS</span></div></div>
          </div>
          <aside className="panel called-panel"><div className="panel-heading compact"><h3><ClipboardList size={18}/> Histórico do sorteio</h3><span>{draw.numbers.length}/75</span></div><div className="called-grid">{draw.numbers.length ? [...draw.numbers].reverse().map((n,i) => <div className={i === 0 ? "called-number newest" : "called-number"} key={n}><small>{columns[Math.floor((n-1)/15)].letter}</small>{n}</div>) : <div className="called-empty"><Dices size={30}/><p>Os números sorteados vão aparecer aqui.</p></div>}</div></aside>
        </section>
      )}

      <section className="bottom-strip"><div><Users size={17}/><span><strong>{cards.length} participantes</strong><small>na brincadeira da CGAUX</small></span></div><div><Volume2 size={17}/><span><strong>Torcida liberada!</strong><small>Boa sorte a todos</small></span></div><div className="footer-mark"><Crown size={17}/> FEITO PARA A EQUIPE CGAUX</div></section>
      <footer> BINGO CGAUX <span>•</span> QUE A SORTE ESTEJA COM VOCÊ!</footer>
    </main>
  );
}
