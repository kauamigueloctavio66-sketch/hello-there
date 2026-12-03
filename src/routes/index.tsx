import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import globo from "@/assets/globo-bingo.jpg.asset.json";
import { ClipboardList, Crown, Dices, History, House, LockKeyhole, RefreshCw, Sparkles, Ticket, Trophy, Users, Volume2, Wifi } from "lucide-react";

type DrawState = { numbers: number[]; updatedAt: number; round: number };
type Card = { name: string; numbers: number[]; id: string };
type PrizeAward = { id: "vertical" | "horizontal" | "full"; title: string; description: string; winners: Card[]; completedAt: number };
const PRIZE_RULES = [
  { id: "vertical" as const, title: "1º prêmio", description: "Caixa de Biz misturada" },
  { id: "horizontal" as const, title: "2º prêmio", description: "Caixa de Biz branca" },
  { id: "full" as const, title: "3º prêmio", description: "Caixa de Biz preta" },
];
const ACTIVE_KEY = "cgaux-bingo-active-card";
const DRAW_PASSWORD = "0000";
const emptyState: DrawState = { numbers: [], updatedAt: 0, round: 1 };
const columns = [{ letter: "B", min: 1, max: 15 }, { letter: "I", min: 16, max: 30 }, { letter: "N", min: 31, max: 45 }, { letter: "G", min: 46, max: 60 }, { letter: "O", min: 61, max: 75 }];

async function fetchState(): Promise<DrawState> {
  const { data } = await supabase.from("game_state").select("numbers, round, updated_at").eq("id", 1).maybeSingle();
  return data ? { numbers: data.numbers, round: data.round, updatedAt: new Date(data.updated_at).getTime() } : emptyState;
}
async function fetchCards(): Promise<Card[]> {
  const { data } = await supabase.from("cards").select("id, name, numbers").order("created_at");
  return data ?? [];
}
function makeCard(): number[] {
  const values: number[] = [];
  columns.forEach((column, index) => {
    const pool = Array.from({ length: column.max - column.min + 1 }, (_, i) => i + column.min);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pool[i]!; pool[i] = pool[j]!; pool[j] = t; }
    values.push(...pool.slice(0, 5).sort((a, b) => a - b));
  });
  const grid = Array.from({ length: 5 }, (_, row) => Array.from({ length: 5 }, (_, col) => values[col * 5 + row] ?? 0));
  grid[2]![2] = 0;
  return grid.flat();
}
function numberLabel(n: number) { return `${columns[Math.floor((n - 1) / 15)]?.letter}-${String(n).padStart(2, "0")}`; }

function calculatePrizeAwards(cards: Card[], drawnNumbers: number[]): PrizeAward[] {
  const order = new Map(drawnNumbers.map((number, index) => [number, index]));
  const completionAt = (numbers: number[]) => {
    const called = numbers.filter(number => number !== 0);
    if (!called.length || called.some(number => !order.has(number))) return Number.POSITIVE_INFINITY;
    return Math.max(...called.map(number => order.get(number)!));
  };
  const candidates: Record<PrizeAward["id"], { card: Card; at: number }[]> = { vertical: [], horizontal: [], full: [] };
  for (const card of cards) {
    for (let col = 0; col < 5; col++) candidates.vertical.push({ card, at: completionAt(Array.from({ length: 5 }, (_, row) => card.numbers[row * 5 + col] ?? 0)) });
    for (let row = 0; row < 5; row++) candidates.horizontal.push({ card, at: completionAt(Array.from({ length: 5 }, (_, col) => card.numbers[row * 5 + col] ?? 0)) });
    candidates.full.push({ card, at: completionAt(card.numbers) });
  }
  return PRIZE_RULES.flatMap(rule => {
    const possible = candidates[rule.id].filter(item => Number.isFinite(item.at));
    if (!possible.length) return [];
    const first = Math.min(...possible.map(item => item.at));
    const winners = [...new Map(possible.filter(item => item.at === first).map(item => [item.card.id, item.card])).values()];
    return [{ ...rule, winners, completedAt: first }];
  }).sort((a, b) => a.completedAt - b.completedAt);
}

export const Route = createFileRoute("/")({ component: BingoApp });

function BingoApp() {
  const [page, setPage] = useState<"card" | "draw">("card");
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [draw, setDraw] = useState<DrawState>(emptyState);
  const [cards, setCards] = useState<Card[]>([]);
  const [name, setName] = useState("");
  const [activeCard, setActiveCard] = useState("");
  const [manualMarks, setManualMarks] = useState<number[]>([]);
  const [notice, setNotice] = useState("");
  const [celebration, setCelebration] = useState<PrizeAward | null>(null);
  const announcedAwards = useRef("");

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => { const [st, cs] = await Promise.all([fetchState(), fetchCards()]); if (alive) { setDraw(st); setCards(cs); } };
    void load();
    setActiveCard(localStorage.getItem(ACTIVE_KEY) ?? "");
    const channel = supabase
      .channel(`bingo-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "game_state" }, payload => {
        const row = payload.new as { numbers: number[]; round: number; updated_at: string };
        setDraw({ numbers: row.numbers, round: row.round, updatedAt: new Date(row.updated_at).getTime() });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "cards" }, payload => {
        const row = payload.new as Card;
        setCards(prev => prev.some(c => c.id === row.id) ? prev : [...prev, { id: row.id, name: row.name, numbers: row.numbers }]);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "cards" }, payload => {
        const removed = payload.old as { id?: string };
        if (removed.id) {
          setCards(prev => prev.filter(card => card.id !== removed.id));
          if (removed.id === localStorage.getItem(ACTIVE_KEY)) setActiveCard("");
        }
      })
      .subscribe(status => { if (status === "SUBSCRIBED") void load(); });
    return () => { alive = false; void supabase.removeChannel(channel); };
  }, []);

  useEffect(() => { if (activeCard) localStorage.setItem(ACTIVE_KEY, activeCard); else localStorage.removeItem(ACTIVE_KEY); }, [activeCard]);

  useEffect(() => {
    if (!activeCard) { setManualMarks([]); return; }
    try {
      const saved = localStorage.getItem(`cgaux-bingo-marks:${activeCard}:round-${draw.round}`);
      setManualMarks(saved ? JSON.parse(saved) as number[] : []);
    } catch { setManualMarks([]); }
  }, [activeCard, draw.round]);

  function toggleManualMark(number: number) {
    if (!activeCard || !drawnSet.has(number)) return;
    setManualMarks(previous => {
      const next = previous.includes(number) ? previous.filter(item => item !== number) : [...previous, number];
      localStorage.setItem(`cgaux-bingo-marks:${activeCard}:round-${draw.round}`, JSON.stringify(next));
      return next;
    });
  }

  const active = cards.find(card => card.id === activeCard);
  const drawnSet = useMemo(() => new Set(draw.numbers), [draw.numbers]);
  const markedSet = useMemo(() => new Set(manualMarks), [manualMarks]);
  const markedCount = active ? active.numbers.filter(n => n === 0 || markedSet.has(n)).length : 0;
  const prizeAwards = useMemo(() => calculatePrizeAwards(cards, draw.numbers), [cards, draw.numbers]);
  const winner = active ? active.numbers.every(n => n === 0 || drawnSet.has(n)) : false;

  useEffect(() => {
    const signature = prizeAwards.map(award => `${award.id}:${award.winners.map(card => card.id).join(",")}`).join("|");
    if (!signature) { announcedAwards.current = ""; return; }
    const newlyCompleted = prizeAwards.filter(award => award.completedAt === draw.numbers.length - 1 && !announcedAwards.current.includes(`${award.id}:`));
    if (newlyCompleted.length) {
      const latest = newlyCompleted[newlyCompleted.length - 1]!;
      const winners = [...new Map(newlyCompleted.flatMap(award => award.winners).map(card => [card.id, card])).values()];
      setCelebration({
        ...latest,
        title: newlyCompleted.map(award => award.title).join(" + "),
        description: newlyCompleted.map(award => award.description).join(" • "),
        winners,
      });
    }
    announcedAwards.current = signature;
  }, [prizeAwards, draw.numbers.length]);

  async function saveDraw(next: DrawState) {
    setBusy(true);
    const { error } = await supabase.from("game_state").update({ numbers: next.numbers, round: next.round, updated_at: new Date().toISOString() }).eq("id", 1);
    setBusy(false);
    if (error) { setNotice("Não foi possível salvar. Tente novamente."); return false; }
    setDraw({ ...next, updatedAt: Date.now() }); return true;
  }
  async function createCard() {
    if (activeCard && cards.some(card => card.id === activeCard)) { setNotice("Você já possui uma cartela aberta."); return; }
    if (!name.trim()) { setNotice("Digite seu nome para criar sua cartela."); return; }
    const normalizedName = name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
    if (cards.some(card => card.name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR") === normalizedName)) {
      setNotice("Já existe uma cartela com esse nome. Cada participante pode ter apenas uma.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.from("cards").insert({ name: name.trim().slice(0, 60), numbers: makeCard() }).select("id, name, numbers").single();
    setBusy(false);
    if (error || !data) { setNotice("Não foi possível criar a cartela. Tente novamente."); return; }
    setCards(prev => prev.some(c => c.id === data.id) ? prev : [...prev, data]); setActiveCard(data.id); setName(""); setNotice("Cartela criada! Acompanhe os números por aqui.");
  }
  async function deleteOwnCard() {
    if (!active) return;
    if (!window.confirm(`Tem certeza de que deseja excluir a cartela de ${active.name}? Essa ação não poderá ser desfeita.`)) return;
    setBusy(true);
    const { error } = await supabase.from("cards").delete().eq("id", active.id);
    setBusy(false);
    if (error) { setNotice("Não foi possível excluir a cartela. Tente novamente."); return; }
    setCards(prev => prev.filter(card => card.id !== active.id));
    setActiveCard("");
    setNotice("Sua cartela foi excluída. Você poderá criar outra usando o mesmo nome.");
  }
  async function drawNext() {
    const latest = await fetchState();
    const remaining = Array.from({ length: 75 }, (_, i) => i + 1).filter(n => !latest.numbers.includes(n));
    if (!remaining.length) { setDraw(latest); setNotice("Todos os 75 números já foram sorteados."); return; }
    const number = remaining[Math.floor(Math.random() * remaining.length)]!;
    if (await saveDraw({ ...latest, numbers: [...latest.numbers, number] })) setNotice(`Número ${numberLabel(number)} sorteado!`);
  }
  async function undoLast() { if (!draw.numbers.length) return; if (await saveDraw({ ...draw, numbers: draw.numbers.slice(0, -1) })) setNotice("Último número desfeito."); }
  async function resetRound() {
    if (!window.confirm("Deseja encerrar esta rodada e apagar os números sorteados? As cartelas cadastradas serão mantidas.")) return;
    if (await saveDraw({ numbers: [], updatedAt: Date.now(), round: draw.round + 1 })) setNotice("Nova rodada iniciada!");
  }
  const lastNumber = draw.numbers.length ? draw.numbers[draw.numbers.length - 1] : null;

  return (
    <main className="bingo-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Bingo CGAUX início"><span className="brand-mark"><Dices size={25}/></span><span><strong>CGAUX</strong><small>BINGO DA EQUIPE</small></span></a>
        <div className="live-pill"><span className="live-dot"/> RODADA {String(draw.round).padStart(2, "0")} <span className="live-divider"/> <Wifi size={14}/> AO VIVO</div>
      </header>

      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> MOMENTO DE DESCONTRAÇÃO</div><h1>É hora do <em>Bingo!</em></h1><p>Uma rodada, muita torcida e a equipe CGAUX reunida.</p></div>
        <div className="hero-stamp"><span>75</span><small>NÚMEROS<br/>NA DISPUTA</small></div>
        <img className="hero-art" src={globo.url} alt="" aria-hidden="true"/><div className="hero-glow"/><div className="hero-orb orb-one"/><div className="hero-orb orb-two"/>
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
              <label htmlFor="participant-name">SEU NOME</label><input id="participant-name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && createCard()} placeholder="Como podemos te chamar?"/>
              <button className="primary-btn full-btn" onClick={createCard} disabled={busy}>Gerar minha cartela <Sparkles size={17}/></button>
            </div> : <>
              <div className="player-line"><div className="avatar">{active.name.slice(0,1).toUpperCase()}</div><div><strong>{active.name}</strong><small>Participando da rodada {draw.round}</small></div><button className="delete-card-btn" onClick={deleteOwnCard} disabled={busy}>Excluir cartela</button></div>
              <div className="bingo-board">
                {columns.map(col => <div className="bingo-letter" key={col.letter}>{col.letter}</div>)}
                {Array.from({length:25}, (_, i) => {
                  const n = active.numbers[i] ?? 0;
                  const marked = n === 0 || markedSet.has(n);
                  return n === 0
                    ? <div key={i} className="bingo-cell free-cell"><span>★</span></div>
                    : <button key={i} type="button" aria-label={`Marcar número ${n}`} aria-pressed={marked} disabled={!drawnSet.has(n)} onClick={() => toggleManualMark(n)} className={marked ? "bingo-cell marked-cell manual-cell" : "bingo-cell manual-cell"}>{n}{marked && <span className="mark-stick" aria-hidden="true"/>}</button>;
                })}
              </div>
              <div className="progress-row"><span>Números marcados</span><strong>{markedCount}/25</strong></div><div className="progress-track"><span style={{width: `${markedCount / 25 * 100}%`}}/></div>
              {winner && <div className="winner-banner"><Trophy size={20}/> BINGO! Parabéns, {active.name}!</div>}
              <div className="prize-progress">
                <div className="prize-progress-heading"><Trophy size={16}/> PRÊMIOS DA RODADA</div>
                {PRIZE_RULES.map(rule => {
                  const award = prizeAwards.find(item => item.id === rule.id);
                  return <div className={award ? "prize-row prize-won" : "prize-row"} key={rule.id}>
                    <span className="prize-medal">{rule.id === "vertical" ? "1" : rule.id === "horizontal" ? "2" : "3"}</span>
                    <span className="prize-description"><strong>{rule.title}</strong><small>{rule.description}</small></span>
                    <span className="prize-status">{award ? award.winners.map(card => card.name).join(", ") : "Em disputa"}</span>
                  </div>;
                })}
              </div>
              <p className="helper-note"><Wifi size={14}/> Quando o número sair, clique nele para marcar sua cartela. Clique novamente para desmarcar.</p>
            </>}
            {notice && <p className="notice">{notice}</p>}
          </div>
          <aside className="side-column">
            <div className="panel now-panel"><div className="eyebrow dark-eyebrow">ÚLTIMO NÚMERO</div><div className="last-ball" key={`l-${lastNumber}`}>{lastNumber ?? "—"}</div><strong>{lastNumber ? numberLabel(lastNumber) : "Aguardando sorteio"}</strong><p>Fique de olho! Os números aparecem aqui em tempo real.</p></div>
            <div className="panel history-panel"><div className="panel-heading compact"><h3><History size={17}/> Já saíram</h3><span>{draw.numbers.length} de 75</span></div><div className="history-balls">{draw.numbers.length ? [...draw.numbers].reverse().slice(0, 18).map((n,i) => <span className={i === 0 ? "history-ball latest" : "history-ball"} key={n}>{n}</span>) : <p>Nenhum número sorteado ainda.</p>}</div></div>
          </aside>
        </section>
      ) : !adminUnlocked ? (
        <section className="draw-layout">
          <div className="panel draw-main admin-access-panel">
            <div className="draw-title"><div><div className="eyebrow dark-eyebrow">ACESSO RESTRITO</div><h2>Entrada do responsável</h2><p>Digite a senha para acessar o painel e controlar o sorteio.</p></div><span className="panel-icon"><LockKeyhole size={21}/></span></div>
            <form className="admin-access-form" onSubmit={e => { e.preventDefault(); if (adminPassword === DRAW_PASSWORD) { setAdminUnlocked(true); setAdminPassword(""); setPasswordError(""); } else { setPasswordError("Senha incorreta. Tente novamente."); setAdminPassword(""); } }}>
              <label htmlFor="draw-admin-password">SENHA DO SORTEIO</label>
              <input id="draw-admin-password" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={adminPassword} onChange={e => { setAdminPassword(e.target.value.replace(/\D/g, "").slice(0, 4)); setPasswordError(""); }} placeholder="••••" />
              {passwordError && <p className="notice" role="alert">{passwordError}</p>}
              <button className="primary-btn full-btn" type="submit" disabled={adminPassword.length !== 4}>Entrar no painel <LockKeyhole size={17}/></button>
              <button className="text-btn" type="button" onClick={() => { setPage("card"); setAdminPassword(""); setPasswordError(""); }}>Voltar para minha cartela</button>
            </form>
          </div>
        </section>
      ) : (
        <section className="draw-layout">
          <div className="panel draw-main">
            <div className="draw-title"><div><div className="eyebrow dark-eyebrow">CONTROLE DA RODADA</div><h2>Painel do sorteio</h2><p>Prepare a torcida. O próximo número está a um clique.</p></div><div className="round-tag">RODADA {draw.round}</div></div>
            <div className="draw-stage"><div className="stage-label">NÚMERO SORTEADO</div><div className="draw-ball" key={`d-${lastNumber}`}>{lastNumber ?? "?"}</div><div className="draw-code">{lastNumber ? numberLabel(lastNumber) : "PRONTO PARA COMEÇAR"}</div></div>
            <div className="draw-actions"><button className="primary-btn draw-button" onClick={drawNext} disabled={busy || draw.numbers.length >= 75}><Dices size={20}/>{draw.numbers.length ? "Sortear próximo número" : "Iniciar sorteio"}</button><button className="secondary-btn" onClick={undoLast} disabled={busy || !draw.numbers.length}><RefreshCw size={17}/> Desfazer</button><button className="quiet-btn" onClick={resetRound}><RefreshCw size={15}/> Nova rodada</button></div>
            <div className="draw-stats"><div><strong>{draw.numbers.length}</strong><span>SORTEADOS</span></div><div><strong>{75 - draw.numbers.length}</strong><span>RESTANTES</span></div><div><strong>{cards.length}</strong><span>CARTELAS</span></div></div>
          </div>
          <aside className="panel called-panel"><div className="panel-heading compact"><h3><ClipboardList size={18}/> Histórico do sorteio</h3><span>{draw.numbers.length}/75</span></div><div className="called-grid">{draw.numbers.length ? [...draw.numbers].reverse().map((n,i) => <div className={i === 0 ? "called-number newest" : "called-number"} key={n}><small>{columns[Math.floor((n-1)/15)]?.letter}</small>{n}</div>) : <div className="called-empty"><Dices size={30}/><p>Os números sorteados vão aparecer aqui.</p></div>}</div></aside>
        </section>
      )}

      <section className="bottom-strip"><div><Users size={17}/><span><strong>{cards.length} participantes</strong><small>na brincadeira da CGAUX</small></span></div><div><Volume2 size={17}/><span><strong>Torcida liberada!</strong><small>Boa sorte a todos</small></span></div><div className="footer-mark"><Crown size={17}/> FEITO PARA A EQUIPE CGAUX</div></section>
      {celebration && <div className="victory-overlay" role="dialog" aria-modal="true" aria-label="Prêmio conquistado">
        <div className="victory-card">
          <div className="victory-trophy"><Trophy size={42}/></div>
          <div className="victory-kicker">TEMOS UM VENCEDOR!</div>
          <h2>{celebration.title}</h2>
          <p className="victory-prize">{celebration.description}</p>
          <div className="victory-winner">{celebration.winners.map(card => card.name).join(" • ")}</div>
          <p className="victory-congrats">Parabéns! A equipe CGAUX está na torcida!</p>
          <button className="primary-btn" onClick={() => setCelebration(null)}>Continuar bingo <Sparkles size={17}/></button>
        </div>
      </div>}
      <footer> BINGO CGAUX <span>•</span> QUE A SORTE ESTEJA COM VOCÊ!</footer>
    </main>
  );
}
