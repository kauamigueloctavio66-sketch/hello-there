import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Dices, Ticket, Users, Trophy, Plus, Play, RotateCcw, ShieldCheck, UserRound, CalendarDays, Check, LogOut } from "lucide-react";

type Participant = { id: string; name: string; address: string; phone: string; createdAt: string };
type Draw = { id: string; title: string; description: string; prize: string; rule: "horizontal" | "vertical" | "full"; status: "active" | "paused" | "closed"; numbers: number[]; createdAt: string };
type Entry = { id: string; participantId: string; drawId: string; numbers: number[]; createdAt: string };
type Store = { participants: Participant[]; draws: Draw[]; entries: Entry[] };
const KEY = "inappi-bingo-prototype-v1";
const columns = [{ letter: "B", min: 1 }, { letter: "I", min: 16 }, { letter: "N", min: 31 }, { letter: "G", min: 46 }, { letter: "O", min: 61 }];
const emptyStore: Store = { participants: [], draws: [], entries: [] };
const id = () => crypto.randomUUID();
const sample: Store = {
  participants: [],
  draws: [{ id: "demo-draw", title: "Sorteio de demonstração", description: "Exemplo para conhecer o sistema", prize: "Prêmio de demonstração", rule: "horizontal", status: "active", numbers: [], createdAt: new Date().toISOString() }],
  entries: [],
};
function makeCard() {
  const grid: number[] = [];
  columns.forEach((column, col) => {
    const pool = Array.from({ length: 15 }, (_, i) => column.min + i);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
    const chosen = pool.slice(0, 5).sort((a, b) => a - b);
    chosen.forEach((n, row) => { grid[row * 5 + col] = n; });
  });
  grid[12] = 0;
  return grid;
}
function getWinner(entry: Entry, draw: Draw) {
  const called = new Set(draw.numbers);
  const lines: number[][] = [];
  if (draw.rule === "horizontal") for (let r = 0; r < 5; r++) lines.push(entry.numbers.slice(r * 5, r * 5 + 5));
  if (draw.rule === "vertical") for (let c = 0; c < 5; c++) lines.push(Array.from({ length: 5 }, (_, r) => entry.numbers[r * 5 + c]!));
  if (draw.rule === "full") lines.push(entry.numbers);
  return lines.some(line => line.every(n => n === 0 || called.has(n)));
}
function readStore(): Store {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) as Store : sample; } catch { return sample; }
}
export const Route = createFileRoute("/")({ component: BingoApp });

function BingoApp() {
  const [store, setStore] = useState<Store>(emptyStore);
  const [page, setPage] = useState<"participant" | "admin" | "presenter">("participant");
  const [participantId, setParticipantId] = useState("");
  const [selectedDrawId, setSelectedDrawId] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [drawTitle, setDrawTitle] = useState("");
  const [drawDescription, setDrawDescription] = useState("");
  const [prize, setPrize] = useState("");
  const [rule, setRule] = useState<Draw["rule"]>("horizontal");
  const [editingDrawId, setEditingDrawId] = useState("");
  const [notice, setNotice] = useState("");
  const [demoAdmin, setDemoAdmin] = useState(false);

  useEffect(() => { setStore(readStore()); }, []);
  useEffect(() => { if (store.draws.length || store.participants.length || store.entries.length) localStorage.setItem(KEY, JSON.stringify(store)); }, [store]);
  const participant = store.participants.find(p => p.id === participantId);
  const activeDraws = store.draws.filter(d => d.status === "active");
  const selectedDraw = store.draws.find(d => d.id === selectedDrawId);
  const myEntry = store.entries.find(e => e.participantId === participantId && e.drawId === selectedDrawId);
  const drawEntries = store.entries.filter(e => e.drawId === selectedDrawId);
  const winners = selectedDraw ? drawEntries.filter(e => getWinner(e, selectedDraw)) : [];
  const noticeBox = notice ? <div className="inappi-notice" role="status">{notice}</div> : null;

  function saveParticipant(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !address.trim() || !phone.trim()) { setNotice("Preencha os três campos para continuar."); return; }
    const existing = store.participants.find(p => p.name.trim().toLocaleLowerCase("pt-BR") === name.trim().toLocaleLowerCase("pt-BR") && p.phone.replace(/\\D/g, "") === phone.replace(/\\D/g, ""));
    if (existing) { setParticipantId(existing.id); setNotice("Cadastro localizado. Você já pode participar dos sorteios."); return; }
    const person = { id: id(), name: name.trim(), address: address.trim(), phone: phone.trim(), createdAt: new Date().toISOString() };
    setStore(s => ({ ...s, participants: [...s.participants, person] }));
    setParticipantId(person.id); setNotice("Cadastro realizado. Agora escolha um sorteio disponível.");
  }
  function createEntry() {
    if (!participant || !selectedDraw || selectedDraw.status !== "active") return;
    if (store.entries.some(e => e.participantId === participant.id && e.drawId === selectedDraw.id)) { setNotice("Você já tem uma cartela neste sorteio."); return; }
    setStore(s => ({ ...s, entries: [...s.entries, { id: id(), participantId: participant.id, drawId: selectedDraw.id, numbers: makeCard(), createdAt: new Date().toISOString() }] }));
    setNotice("Sua cartela foi gerada!");
  }
  function saveDraw(e: React.FormEvent) {
    e.preventDefault();
    if (!drawTitle.trim() || !prize.trim()) { setNotice("Informe o nome do sorteio e o prêmio."); return; }
    if (editingDrawId) {
      setStore(s => ({ ...s, draws: s.draws.map(d => d.id === editingDrawId ? { ...d, title: drawTitle.trim(), description: drawDescription.trim(), prize: prize.trim(), rule } : d) }));
      setNotice("Sorteio atualizado.");
    } else {
      const next: Draw = { id: id(), title: drawTitle.trim(), description: drawDescription.trim(), prize: prize.trim(), rule, status: "active", numbers: [], createdAt: new Date().toISOString() };
      setStore(s => ({ ...s, draws: [...s.draws, next] })); setSelectedDrawId(next.id); setNotice("Sorteio criado e disponibilizado.");
    }
    setDrawTitle(""); setDrawDescription(""); setPrize(""); setRule("horizontal"); setEditingDrawId("");
  }
  function editDraw(draw: Draw) { setEditingDrawId(draw.id); setDrawTitle(draw.title); setDrawDescription(draw.description); setPrize(draw.prize); setRule(draw.rule); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function updateDraw(drawId: string, update: Partial<Draw>) { setStore(s => ({ ...s, draws: s.draws.map(d => d.id === drawId ? { ...d, ...update } : d) })); }
  function drawNumber() {
    if (!selectedDraw || selectedDraw.status !== "active") return;
    const remaining = Array.from({ length: 75 }, (_, i) => i + 1).filter(n => !selectedDraw.numbers.includes(n));
    if (!remaining.length) { setNotice("Todos os números já foram sorteados."); return; }
    const n = remaining[Math.floor(Math.random() * remaining.length)]!;
    updateDraw(selectedDraw.id, { numbers: [...selectedDraw.numbers, n] });
  }
  function resetDraw() {
    if (!selectedDraw || !window.confirm("Encerrar esta rodada e iniciar novamente? O histórico de participantes e cartelas será mantido.")) return;
    updateDraw(selectedDraw.id, { numbers: [] }); setNotice("Rodada reiniciada. Cartelas mantidas.");
  }
  const ruleLabel = (value: Draw["rule"]) => value === "horizontal" ? "Completar uma linha horizontal" : value === "vertical" ? "Completar uma coluna vertical" : "Completar a cartela inteira";

  return <main className="inappi-app">
    <header className="inappi-header"><a className="inappi-brand" href="/"><span className="inappi-logo"><Dices size={25}/></span><span><b>INAPPI</b><small>BINGO SOLIDÁRIO</small></span></a><span className="inappi-status"><i/> SISTEMA DE DEMONSTRAÇÃO</span></header>
    <section className="inappi-hero"><div className="inappi-kicker">PARTICIPAÇÃO • TRANSPARÊNCIA • SOLIDARIEDADE</div><h1>Seu próximo prêmio<br/><em>pode estar aqui.</em></h1><p>Cadastre-se uma única vez e participe dos sorteios disponíveis do INAPPI.</p><div className="inappi-hero-stat"><strong>75</strong><span>NÚMEROS POR CARTELA</span></div></section>
    <nav className="inappi-nav">
      <button className={page === "participant" ? "selected" : ""} onClick={() => setPage("participant")}><UserRound size={17}/> Participante</button>
      <button className={page === "admin" ? "selected" : ""} onClick={() => { setPage("admin"); setDemoAdmin(true); }}><ShieldCheck size={17}/> Administração</button>
      <button className={page === "presenter" ? "selected" : ""} onClick={() => { setPage("presenter"); setDemoAdmin(true); }}><Dices size={17}/> Apresentador</button>
    </nav>
    {page === "participant" && <section className="inappi-content">
      {!participant ? <div className="inappi-panel inappi-form-panel"><div className="inappi-section-title"><span>01 / CADASTRO</span><h2>Seus dados</h2><p>Preencha sua ficha uma única vez. Ela será vinculada aos sorteios em que você participar.</p></div>
        <form className="inappi-form" onSubmit={saveParticipant}><label>Nome completo<input value={name} onChange={e => setName(e.target.value)} placeholder="Digite seu nome completo" autoComplete="name"/></label><label>Endereço<input value={address} onChange={e => setAddress(e.target.value)} placeholder="Rua, número, bairro e cidade" autoComplete="street-address"/></label><label>Telefone<input value={phone} onChange={e => setPhone(e.target.value)} placeholder="(00) 00000-0000" autoComplete="tel"/></label><p className="inappi-privacy">Seus dados são utilizados para identificar sua participação e não aparecem para outros participantes. Esta versão é apenas uma demonstração local.</p><button className="inappi-primary" type="submit">Salvar cadastro <Check size={17}/></button></form>
      </div> : <><div className="inappi-welcome"><div><span>ÁREA DO PARTICIPANTE</span><h2>Olá, {participant.name.split(" ")[0]}!</h2><p>Seu cadastro está pronto. Escolha um sorteio para gerar sua cartela.</p></div><button className="inappi-outline" onClick={() => { setParticipantId(""); setSelectedDrawId(""); }}>Trocar participante</button></div>
        <div className="inappi-panel"><div className="inappi-section-title"><span>02 / SORTEIOS DISPONÍVEIS</span><h2>Escolha onde participar</h2></div>
          {activeDraws.length ? <div className="inappi-draw-list">{activeDraws.map(d => { const entry = store.entries.find(e => e.participantId === participant.id && e.drawId === d.id); return <button className={selectedDrawId === d.id ? "inappi-draw-card chosen" : "inappi-draw-card"} key={d.id} onClick={() => setSelectedDrawId(d.id)}><span className="draw-card-icon"><Ticket size={22}/></span><span className="draw-card-copy"><b>{d.title}</b><small>{d.description || "Sorteio INAPPI"}</small><small>Prêmio: {d.prize} • {ruleLabel(d.rule)}</small></span><span className="draw-card-state">{entry ? "Cartela criada" : "Participar"}</span></button>; })}</div> : <p className="inappi-empty">Nenhum sorteio aberto no momento.</p>}
        </div>
        {selectedDraw && <div className="inappi-panel"><div className="inappi-section-title"><span>03 / SUA PARTICIPAÇÃO</span><h2>{selectedDraw.title}</h2><p>Prêmio: <b>{selectedDraw.prize}</b> · Regra: {ruleLabel(selectedDraw.rule)}</p></div>
          {!myEntry ? <button className="inappi-primary" onClick={createEntry}>Gerar nova cartela <Ticket size={17}/></button> : <div className="inappi-card-wrap"><div className="inappi-card-head"><b>SUA CARTELA</b><span>#{myEntry.id.slice(0, 6).toUpperCase()}</span></div><div className="inappi-board">{columns.map(c => <b className="inappi-letter" key={c.letter}>{c.letter}</b>)}{myEntry.numbers.map((n, i) => <div className={n === 0 ? "inappi-cell free" : "inappi-cell"} key={i}>{n === 0 ? "★" : n}{n !== 0 && selectedDraw.numbers.includes(n) && <span className="inappi-check">✓</span>}</div>)}</div><p className="inappi-privacy">Os números marcados são atualizados conforme o apresentador realiza o sorteio.</p></div>}
        </div>}
        <div className="inappi-panel"><div className="inappi-section-title"><span>04 / HISTÓRICO</span><h2>Minhas participações</h2></div>{store.entries.filter(e => e.participantId === participant.id).length ? <div className="inappi-history">{store.entries.filter(e => e.participantId === participant.id).map(e => <div key={e.id}><Ticket size={16}/><span>{store.draws.find(d => d.id === e.drawId)?.title ?? "Sorteio encerrado"}</span><b>{e.numbers.length} números</b></div>)}</div> : <p className="inappi-empty">Você ainda não participou de nenhum sorteio.</p>}</div>
      </>}
    </section>}
    {page === "admin" && <section className="inappi-content">
      <div className="inappi-demo-warning"><ShieldCheck size={18}/> Painel em modo de demonstração. O acesso administrativo real será protegido pelo Supabase Auth e por permissões.</div>
      <div className="inappi-panel"><div className="inappi-section-title"><span>ADMINISTRAÇÃO / SORTEIOS</span><h2>{editingDrawId ? "Editar sorteio" : "Criar novo sorteio"}</h2><p>Defina as informações que serão exibidas aos participantes.</p></div>
        <form className="inappi-form" onSubmit={saveDraw}><label>Nome do sorteio<input value={drawTitle} onChange={e => setDrawTitle(e.target.value)} placeholder="Ex.: Bingo de Natal"/></label><label>Descrição<input value={drawDescription} onChange={e => setDrawDescription(e.target.value)} placeholder="Informações adicionais (opcional)"/></label><label>Prêmio<input value={prize} onChange={e => setPrize(e.target.value)} placeholder="Ex.: Chapinha"/></label><label>Regra para ganhar<select value={rule} onChange={e => setRule(e.target.value as Draw["rule"])}><option value="horizontal">Completar linha horizontal</option><option value="vertical">Completar coluna vertical</option><option value="full">Completar cartela inteira</option></select></label><div className="inappi-form-actions"><button className="inappi-primary" type="submit">{editingDrawId ? "Salvar alterações" : "Criar e disponibilizar"} <Plus size={17}/></button>{editingDrawId && <button type="button" className="inappi-outline" onClick={() => { setEditingDrawId(""); setDrawTitle(""); setDrawDescription(""); setPrize(""); }}>Cancelar</button>}</div></form>
      </div>
      <div className="inappi-panel"><div className="inappi-section-title"><span>GERENCIAMENTO</span><h2>Sorteios cadastrados</h2></div><div className="inappi-admin-list">{store.draws.map(d => <article key={d.id}><div><b>{d.title}</b><small>{d.prize} · {ruleLabel(d.rule)}</small><span className={"inappi-badge " + d.status}>{d.status === "active" ? "Ativo" : d.status === "paused" ? "Pausado" : "Encerrado"}</span></div><div className="inappi-row-actions"><button onClick={() => editDraw(d)}>Editar</button><button onClick={() => updateDraw(d.id, { status: d.status === "active" ? "paused" : "active" })}>{d.status === "active" ? "Pausar" : "Ativar"}</button><button onClick={() => updateDraw(d.id, { status: "closed" })}>Encerrar</button></div></article>)}</div></div>
      <div className="inappi-stats"><div><Users/><b>{store.participants.length}</b><span>CADASTROS</span></div><div><Ticket/><b>{store.entries.length}</b><span>CARTELAS</span></div><div><Trophy/><b>{store.draws.filter(d => d.status === "closed").length}</b><span>ENCERRADOS</span></div></div>
    </section>}
    {page === "presenter" && <section className="inappi-content">
      <div className="inappi-demo-warning"><ShieldCheck size={18}/> Painel de apresentação demonstrativo. Sorteios e números ficam salvos apenas neste navegador até a integração com o banco.</div>
      <div className="inappi-panel"><div className="inappi-section-title"><span>CONTROLE DO APRESENTADOR</span><h2>Selecionar sorteio</h2></div><select className="inappi-select" value={selectedDrawId} onChange={e => setSelectedDrawId(e.target.value)}><option value="">Escolha um sorteio</option>{store.draws.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
      {selectedDraw && <><div className="inappi-presenter-info"><div><small>PRÊMIO</small><b>{selectedDraw.prize}</b></div><div><small>REGRA</small><b>{ruleLabel(selectedDraw.rule)}</b></div><div><small>PARTICIPANTES</small><b>{drawEntries.length}</b></div></div><div className="inappi-draw-stage"><span>ÚLTIMO NÚMERO</span><strong>{selectedDraw.numbers.at(-1) ?? "—"}</strong><small>{selectedDraw.numbers.length} de 75 sorteados</small></div><div className="inappi-form-actions"><button className="inappi-primary" onClick={drawNumber} disabled={selectedDraw.status !== "active" || selectedDraw.numbers.length >= 75}><Play size={17}/> Sortear próximo número</button><button className="inappi-outline" onClick={resetDraw}><RotateCcw size={17}/> Reiniciar rodada</button></div><div className="inappi-number-history">{[...selectedDraw.numbers].reverse().map((n, i) => <span className={i === 0 ? "latest" : ""} key={n}>{n}</span>)}</div><div className="inappi-section-title inappi-winner-heading"><span>RESULTADO ATUAL</span><h2>Cartelas vencedoras</h2></div>{winners.length ? winners.map(w => <div className="inappi-winner-row" key={w.id}><Trophy size={17}/><b>{store.participants.find(p => p.id === w.participantId)?.name ?? "Participante"}</b><span>Vencedor</span></div>) : <p className="inappi-empty">Ainda não há cartelas vencedoras para esta regra.</p>}</>}
      </div>
    </section>}
    {noticeBox}
    <footer className="inappi-footer">INAPPI · BINGO SOLIDÁRIO <span>•</span> PROTÓTIPO DE INTERFACE</footer>
  </main>;
}
