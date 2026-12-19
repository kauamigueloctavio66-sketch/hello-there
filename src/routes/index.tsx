import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import globo from "@/assets/globo-bingo.jpg.asset.json";
import { ClipboardList, Crown, Dices, History, LockKeyhole, RefreshCw, Sparkles, Ticket, Trophy, Users, Wifi, Settings2, Plus, CheckCircle2, ShieldCheck } from "lucide-react";

type Rule = "horizontal" | "vertical" | "full";
type Participant = { id: string; cpf: string; birthDate: string; name: string; address: string; won: boolean };
type Card = { id: string; participantId: string; numbers: number[] };
type Prize = { title: string; rule: Rule; winnerLimit: number; multipleWinners: boolean };
type Draw = { id: string; title: string; prize: Prize; numbers: number[]; round: number; status: "active" | "closed" };
const columns = [{ letter: "B", min: 1, max: 15 }, { letter: "I", min: 16, max: 30 }, { letter: "N", min: 31, max: 45 }, { letter: "G", min: 46, max: 60 }, { letter: "O", min: 61, max: 75 }];
const uid = () => crypto.randomUUID();
const initialDraw: Draw = { id: "demo-room", title: "Bingo Solidário INAPPI", prize: { title: "Prêmio de demonstração", rule: "horizontal", winnerLimit: 1, multipleWinners: false }, numbers: [], round: 1, status: "active" };
function makeCard() {
  const grid: number[] = Array(25).fill(0);
  columns.forEach((column, col) => {
    const pool = Array.from({ length: 15 }, (_, i) => column.min + i);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
    pool.slice(0, 5).sort((a,b) => a-b).forEach((n, row) => { grid[row * 5 + col] = n; });
  });
  grid[12] = 0;
  return grid;
}
function hasWon(card: Card, draw: Draw) {
  const called = new Set(draw.numbers);
  const lines: number[][] = [];
  if (draw.prize.rule === "horizontal") for (let row=0; row<5; row++) lines.push(card.numbers.slice(row*5,row*5+5));
  if (draw.prize.rule === "vertical") for (let col=0; col<5; col++) lines.push(Array.from({length:5},(_,row)=>card.numbers[row*5+col]!));
  if (draw.prize.rule === "full") lines.push(card.numbers);
  return lines.some(line => line.every(n => n === 0 || called.has(n)));
}
function numberLabel(n:number) { return `${columns[Math.floor((n-1)/15)]?.letter}-${String(n).padStart(2,"0")}`; }
function isValidCpf(value:string) {
  const cpf=value.replace(/\\D/g,"");
  if(cpf.length!==11||/^(\\d)\\1{10}$/.test(cpf))return false;
  const digit=(length:number)=>{let sum=0;for(let i=0;i<length;i++)sum+=Number(cpf[i])*(length+1-i);const rest=(sum*10)%11;return rest===10?0:rest;};
  return digit(9)===Number(cpf[9])&&digit(10)===Number(cpf[10]);
}

export const Route = createFileRoute("/")({ component: BingoApp });

function BingoApp() {
  const [page,setPage] = useState<"card"|"draw">("card");
  const [participants,setParticipants] = useState<Participant[]>([]);
  const [cards,setCards] = useState<Card[]>([]);
  const [draw,setDraw] = useState<Draw>(initialDraw);
  const [currentParticipant,setCurrentParticipant] = useState("");
  const [cpf,setCpf] = useState("");
  const [birthDate,setBirthDate] = useState("");
  const [name,setName] = useState("");
  const [address,setAddress] = useState("");
  const [adminUnlocked,setAdminUnlocked] = useState(false);
  const [roomTitle,setRoomTitle] = useState("Bingo Solidário INAPPI");
  const [prizeTitle,setPrizeTitle] = useState("Chapinha");
  const [rule,setRule] = useState<Rule>("horizontal");
  const [multipleWinners,setMultipleWinners] = useState(false);
  const [winnerLimit,setWinnerLimit] = useState("1");
  const [manualMarks,setManualMarks] = useState<number[]>([]);
  const [notice,setNotice] = useState("");
  const [celebration,setCelebration] = useState<string[]>([]);
  const [claimedWinnerIds,setClaimedWinnerIds] = useState<string[]>([]);

  const active = cards.find(card => card.participantId === currentParticipant);
  const participant = participants.find(person => person.id === currentParticipant);
  const drawnSet = useMemo(()=>new Set(draw.numbers),[draw.numbers]);
  const markedSet = useMemo(()=>new Set(manualMarks),[manualMarks]);
  const winners = cards.filter(card => hasWon(card,draw));
  const myMarkedCount = active ? active.numbers.filter(n=>n===0 || markedSet.has(n)).length : 0;
  const last=draw.numbers.at(-1)??null;

  function register(e:FormEvent) {
    e.preventDefault();
    const cleanCpf = cpf.replace(/\D/g,"");
    if (!isValidCpf(cleanCpf) || !birthDate || birthDate>new Date().toISOString().slice(0,10) || !name.trim() || !address.trim()) { setNotice("Preencha todos os campos, informe um CPF válido e confira a data de nascimento."); return; }
    const existing = participants.find(p=>p.cpf===cleanCpf);
    if (existing) {
      if (existing.birthDate!==birthDate) { setNotice("Os dados não conferem. Confira o CPF e a data de nascimento."); return; }
      setCurrentParticipant(existing.id); setNotice("Cadastro localizado. Bem-vindo de volta!"); return;
    }
    const person:Participant={id:uid(),cpf:cleanCpf,birthDate,name:name.trim(),address:address.trim(),won:false};
    setParticipants(prev=>[...prev,person]); setCurrentParticipant(person.id); setNotice("Cadastro demonstrativo concluído. Agora gere sua cartela.");
  }
  function createCard() {
    if (!participant) return;
    if (participant.won) { setNotice("Este cadastro já ganhou um prêmio e não pode participar de outro sorteio."); return; }
    if (cards.some(c=>c.participantId===participant.id)) { setNotice("Você já possui uma cartela nesta rodada."); return; }
    setCards(prev=>[...prev,{id:uid(),participantId:participant.id,numbers:makeCard()}]);
    setManualMarks([]); setNotice("Sua cartela foi gerada. Boa sorte!");
  }
  function drawNext() {
    if(draw.status!=="active") return;
    const remaining=Array.from({length:75},(_,i)=>i+1).filter(n=>!draw.numbers.includes(n));
    if(!remaining.length){setNotice("Todos os números já foram sorteados.");return;}
    const n=remaining[Math.floor(Math.random()*remaining.length)]!;
    const next={...draw,numbers:[...draw.numbers,n]};
    setDraw(next);
    const newWinners=cards.filter(card=>hasWon(card,next) && !claimedWinnerIds.includes(card.id) && !participants.find(p=>p.id===card.participantId)?.won);
    if(newWinners.length){
      const slots=draw.prize.multipleWinners ? draw.prize.winnerLimit : 1;
      const accepted=newWinners.slice(0,slots);
      setParticipants(prev=>prev.map(p=>accepted.some(c=>c.participantId===p.id)?{...p,won:true}:p));
      setClaimedWinnerIds(prev=>[...prev,...accepted.map(c=>c.id)]);
      setCelebration(accepted.map(c=>participants.find(p=>p.id===c.participantId)?.name??"Participante"));
      setNotice(accepted.length===1?"Temos um ganhador!":"Temos ganhadores!");
    } else setNotice(`Número ${numberLabel(n)} sorteado!`);
  }
  function saveRoom(e:FormEvent) {
    e.preventDefault();
    if(!roomTitle.trim()||!prizeTitle.trim()){setNotice("Informe o nome da sala e o prêmio.");return;}
    const limit=multipleWinners?Math.max(2,Math.min(100,Number(winnerLimit)||2)):1;
    setDraw({id:uid(),title:roomTitle.trim(),prize:{title:prizeTitle.trim(),rule,winnerLimit:limit,multipleWinners},numbers:[],round:draw.round+1,status:"active"});
    setCards([]);setManualMarks([]);setClaimedWinnerIds([]);setNotice("Nova rodada criada. As cartelas anteriores foram encerradas.");
  }
  function resetEverything() {
    if(!window.confirm("ATENÇÃO: isso apagará todas as cartelas desta rodada e zerará os números sorteados. Os cadastros demonstrativos serão mantidos. Deseja continuar?"))return;
    setCards([]);setDraw(prev=>({...prev,numbers:[],round:prev.round+1,status:"active"}));setManualMarks([]);setClaimedWinnerIds([]);setNotice("Rodada zerada. Todas as cartelas foram apagadas.");
  }
  function undoLast() { if(draw.numbers.length)setDraw(prev=>({...prev,numbers:prev.numbers.slice(0,-1)})); }
  function toggleMark(n:number) { if(!drawnSet.has(n))return;setManualMarks(prev=>prev.includes(n)?prev.filter(x=>x!==n):[...prev,n]); }

  return <main className="bingo-shell inappi-bingo">
    <header className="topbar"><a className="brand" href="/" aria-label="Bingo INAPPI início"><span className="brand-mark"><Dices size={25}/></span><span><strong>INAPPI</strong><small>BINGO SOLIDÁRIO</small></span></a><div className="live-pill"><span className="live-dot"/> RODADA {String(draw.round).padStart(2,"0")} <span className="live-divider"/><Wifi size={14}/> AO VIVO</div></header>
    <section className="hero inappi-hero"><div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> SOLIDARIEDADE • ALEGRIA • PARTICIPAÇÃO</div><h1>Boa sorte no <em>Bingo INAPPI!</em></h1><p>Entre na rodada, acompanhe os números e torça pelo seu prêmio.</p></div><div className="hero-stamp"><span>75</span><small>NÚMEROS<br/>NA DISPUTA</small></div><img className="hero-art" src={globo.url} alt="Globo profissional de bingo"/><div className="hero-glow"/><div className="hero-orb orb-one"/><div className="hero-orb orb-two"/></section>
    <nav className="main-tabs" aria-label="Áreas do bingo"><button className={page==="card"?"main-tab active":"main-tab"} onClick={()=>setPage("card")}><Ticket size={18}/> Minha cartela <span>01</span></button><button className={page==="draw"?"main-tab active":"main-tab"} onClick={()=>setPage("draw")}><Dices size={18}/> Painel do sorteio <span>02</span></button></nav>
    {page==="card"?<section className="content-grid">
      <div className="panel card-panel"><div className="panel-heading"><div><div className="eyebrow dark-eyebrow">PARTICIPANTE</div><h2>Sua cartela</h2></div><span className="panel-icon"><Ticket size={19}/></span></div>
        {!participant?<div className="empty-card"><div className="empty-illustration"><Ticket size={36}/><Sparkles size={17}/></div><h3>Faça seu cadastro</h3><p>Preencha seus dados para entrar no bingo e gerar sua cartela.</p>
          <form className="inappi-register-form" onSubmit={register}><label>CPF<input value={cpf} onChange={e=>setCpf(e.target.value.replace(/\D/g,"").slice(0,11))} placeholder="Somente números" inputMode="numeric" autoComplete="off" maxLength={11}/></label><label>Data de nascimento<input type="date" value={birthDate} onChange={e=>setBirthDate(e.target.value)}/></label><label>Nome completo<input value={name} onChange={e=>setName(e.target.value)} placeholder="Digite seu nome completo" autoComplete="name"/></label><label>Endereço completo<input value={address} onChange={e=>setAddress(e.target.value)} placeholder="Rua, número, bairro, cidade e CEP" autoComplete="street-address"/></label><p className="inappi-privacy-note"><ShieldCheck size={14}/> Seus dados cadastrais são confidenciais e destinados à administração do INAPPI. Esta versão é demonstrativa e não salva dados em banco.</p><button className="primary-btn full-btn" type="submit">Continuar e acessar bingo <CheckCircle2 size={17}/></button></form>
        </div>:<><div className="player-line"><div className="avatar">{participant.name.slice(0,1).toUpperCase()}</div><div><strong>{participant.name}</strong><small>{participant.won?"Prêmio já recebido — participação bloqueada":"Cadastro identificado • INAPPI"}</small></div><button className="text-btn" onClick={()=>{setCurrentParticipant("");setManualMarks([]);}}>Sair</button></div>
          {!active?<div className="empty-card compact-empty"><div className="empty-illustration"><Ticket size={32}/></div><h3>{participant.won?"Participação encerrada":"Sua cartela está esperando"}</h3><p>{participant.won?"Você já ganhou um prêmio e não pode participar de outro sorteio. Obrigado por participar!":"Gere sua cartela para entrar na rodada atual."}</p><button className="primary-btn full-btn" onClick={createCard} disabled={participant.won||draw.status!=="active"}>Gerar minha cartela <Sparkles size={17}/></button></div>:<>
            <div className="bingo-board">{columns.map(col=><div className="bingo-letter" key={col.letter}>{col.letter}</div>)}{active.numbers.map((n,i)=>n===0?<div key={i} className="bingo-cell free-cell"><span>★</span></div>:<button key={i} className={markedSet.has(n)?"bingo-cell manual-cell marked-cell":"bingo-cell manual-cell"} disabled={!drawnSet.has(n)} onClick={()=>toggleMark(n)}>{n}{markedSet.has(n)&&<span className="inappi-checkmark">✓</span>}</button>)}</div>
            <div className="progress-row"><span>Números marcados</span><strong>{myMarkedCount}/25</strong></div><div className="progress-track"><span style={{width:`${myMarkedCount/25*100}%`}}/></div>
            <div className="inappi-round-prize"><Trophy size={17}/><div><b>PRÊMIO DA RODADA</b><strong>{draw.prize.title}</strong><small>{draw.prize.rule==="horizontal"?"Complete uma linha horizontal":draw.prize.rule==="vertical"?"Complete uma coluna vertical":"Complete a cartela inteira"}{draw.prize.multipleWinners?` • até ${draw.prize.winnerLimit} ganhadores`:" • 1 ganhador"}</small></div></div>
            <p className="helper-note"><Wifi size={14}/> Os números sorteados são liberados para marcação na sua cartela.</p>
          </>}
        </>}
        {notice&&<p className="notice">{notice}</p>}
      </div>
      <aside className="side-column"><div className="panel now-panel"><div className="eyebrow dark-eyebrow">ÚLTIMO NÚMERO</div><div className="last-ball">{last??"—"}</div><strong>{last?numberLabel(last):"Aguardando sorteio"}</strong><p>Fique de olho! Os números aparecem aqui durante a rodada.</p></div><div className="panel history-panel"><div className="panel-heading compact"><h3><History size={17}/> Já saíram</h3><span>{draw.numbers.length} de 75</span></div><div className="history-balls">{draw.numbers.length?[...draw.numbers].reverse().slice(0,20).map((n,i)=><span className={i===0?"history-ball latest":"history-ball"} key={n}>{n}</span>):<p>Nenhum número sorteado ainda.</p>}</div></div></aside>
    </section>:!adminUnlocked?<section className="draw-layout"><div className="panel draw-main admin-access-panel"><div className="draw-title"><div><div className="eyebrow dark-eyebrow">ACESSO RESTRITO</div><h2>Área do apresentador</h2><p>Área demonstrativa para configurar e conduzir a rodada.</p></div><span className="panel-icon"><LockKeyhole size={21}/></span></div><div className="admin-access-form"><div className="inappi-admin-note">A autenticação será conectada ao Supabase na próxima etapa.</div><button className="primary-btn full-btn" onClick={()=>setAdminUnlocked(true)}>Entrar no modo de demonstração <LockKeyhole size={17}/></button></div></div></section>:<section className="draw-layout inappi-presenter-layout">
      <div className="panel draw-main"><div className="draw-title"><div><div className="eyebrow dark-eyebrow">CONTROLE DA RODADA</div><h2>{draw.title}</h2><p>Configure o prêmio e controle o sorteio em tempo real.</p></div><div className="round-tag">RODADA {draw.round}</div></div>
        <div className="draw-stage"><div className="stage-label">NÚMERO SORTEADO</div><div className="draw-ball" key={last??"none"}>{last??"?"}</div><div className="draw-code">{last?numberLabel(last):"PRONTO PARA COMEÇAR"}</div></div>
        <div className="draw-actions"><button className="primary-btn draw-button" onClick={drawNext} disabled={draw.numbers.length>=75}><Dices size={20}/>{draw.numbers.length?"Sortear próximo número":"Iniciar sorteio"}</button><button className="secondary-btn" onClick={undoLast} disabled={!draw.numbers.length}><RefreshCw size={17}/> Desfazer</button></div>
        <div className="draw-stats"><div><strong>{draw.numbers.length}</strong><span>SORTEADOS</span></div><div><strong>{75-draw.numbers.length}</strong><span>RESTANTES</span></div><div><strong>{cards.length}</strong><span>CARTELAS</span></div></div>
        <div className="inappi-winners-list"><div className="prize-progress-heading"><Trophy size={16}/> POSSÍVEIS GANHADORES</div>{winners.length?winners.map(card=><div key={card.id}><Crown size={15}/>{participants.find(p=>p.id===card.participantId)?.name??"Participante"}</div>):<p>Nenhuma cartela completou a regra ainda.</p>}</div>
      </div>
      <aside className="panel called-panel"><div className="panel-heading compact"><h3><ClipboardList size={18}/> Histórico do sorteio</h3><span>{draw.numbers.length}/75</span></div><div className="called-grid">{draw.numbers.length?[...draw.numbers].reverse().map((n,i)=><div className={i===0?"called-number newest":"called-number"} key={n}><small>{columns[Math.floor((n-1)/15)]?.letter}</small>{n}</div>):<div className="called-empty"><Dices size={30}/><p>Os números sorteados vão aparecer aqui.</p></div>}</div>
        <form className="inappi-room-form" onSubmit={saveRoom}><div className="inappi-room-heading"><Settings2 size={17}/><b>CRIAR NOVA RODADA</b></div><label>Nome da sala/rodada<input value={roomTitle} onChange={e=>setRoomTitle(e.target.value)} placeholder="Ex.: Bingo de Natal"/></label><label>Prêmio da rodada<input value={prizeTitle} onChange={e=>setPrizeTitle(e.target.value)} placeholder="Ex.: Chapinha"/></label><label>Regra para ganhar<select value={rule} onChange={e=>setRule(e.target.value as Rule)}><option value="horizontal">Completar uma linha horizontal</option><option value="vertical">Completar uma coluna vertical</option><option value="full">Completar a cartela inteira</option></select></label><label className="inappi-multi-toggle"><input type="checkbox" checked={multipleWinners} onChange={e=>{setMultipleWinners(e.target.checked);if(e.target.checked)setWinnerLimit("2");}}/> Permitir mais de um ganhador para este prêmio</label>{multipleWinners&&<label>Quantidade de prêmios/ganhadores<input type="number" min="2" max="100" value={winnerLimit} onChange={e=>setWinnerLimit(e.target.value)}/></label>}<button className="primary-btn full-btn" type="submit"><Plus size={17}/> Criar nova rodada</button></form>
        <button className="inappi-reset-all" onClick={resetEverything}><RefreshCw size={16}/> Apagar todas as cartelas e zerar a rodada</button>
        <div className="inappi-admin-participants"><div className="inappi-room-heading"><Users size={16}/><b>CADASTROS DE PARTICIPANTES</b><span>{participants.length}</span></div>{participants.length?participants.map(person=><article key={person.id}><strong>{person.name}</strong><small>CPF: ***.***.***-{person.cpf.slice(-2)} • Nascimento: {person.birthDate.split("-").reverse().join("/")}</small><small>{person.address}</small><em>{person.won?"Prêmio já recebido":"Elegível"}</em></article>):<p>Nenhum cadastro nesta demonstração.</p>}</div>
        <div className="inappi-admin-summary"><div><Users size={15}/><span>{participants.length} cadastros</span></div><div><Ticket size={15}/><span>{cards.length} cartelas</span></div><div><ShieldCheck size={15}/><span>Modo demonstração</span></div></div>
      </aside>
    </section>}
    <section className="bottom-strip"><div><Users size={17}/><span><strong>{cards.length} participantes</strong><small>no bingo solidário INAPPI</small></span></div><div><Sparkles size={17}/><span><strong>Boa sorte!</strong><small>Uma iniciativa INAPPI</small></span></div><div className="footer-mark"><Crown size={17}/> INSTITUTO INAPPI</div></section>
    {celebration.length>0&&<div className="victory-overlay" role="dialog" aria-modal="true" aria-label="Prêmio conquistado"><div className="victory-card"><div className="victory-trophy"><Trophy size={42}/></div><div className="victory-kicker">TEMOS {celebration.length>1?"GANHADORES":"UM GANHADOR"}!</div><h2>{draw.prize.title}</h2><p className="victory-prize">Regra: {draw.prize.rule==="horizontal"?"linha horizontal":draw.prize.rule==="vertical"?"coluna vertical":"cartela cheia"}</p><div className="victory-winner">{celebration.join(" • ")}</div><p className="victory-congrats">Parabéns! O INAPPI agradece sua participação.</p><button className="primary-btn" onClick={()=>setCelebration([])}>Continuar bingo <Sparkles size={17}/></button></div></div>}
    <footer>BINGO INAPPI <span>•</span> SOLIDARIEDADE QUE TRANSFORMA</footer>
  </main>;
}
