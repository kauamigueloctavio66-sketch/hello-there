import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  ClipboardList,
  Crown,
  Dices,
  History,
  LockKeyhole,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  Wifi,
} from "lucide-react";

import globo from "@/assets/globo-bingo.jpg.asset.json";
import {
  authorizeParticipantAccess,
  confirmAdminAward,
  clearPublicAwards,
  deleteAdminParticipant,
  drawAdminNumber,
  publishAdminNumber,
  getAdminAccess,
  getAdminData,
  lockAdmin,
  resetAdminDraw,
  saveAdminDraw,
  undoAdminNumber,
  unlockAdmin,
} from "@/lib/admin.functions";
import { getParticipantData, getPublicAwards, registerParticipant, recoverParticipant, joinParticipantDraw, logoutParticipant } from "@/lib/participant.functions";
import { canConfirmAward, categories, categoryNames, categoryLimit, defaultPrizes, readPrizes, registrationSchema, type Prizes } from "@/lib/inappi";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { BINGO_COLUMNS, bingoCall, hasWon, numberLabel, type WinningRule } from "@/lib/bingo";

type Participant = Tables<"inappi_participants">;
type Draw = Tables<"inappi_draws">;
type Card = Tables<"cards">;
type GameState = Tables<"game_state">;
type Participation = Tables<"inappi_participations">;
type AgeGroup = "adult" | "minor" | "";

type RegistrationInput = {
  cpf: string;
  fullName: string;
  address: string;
  phone: string;
  isMinor: boolean;
  guardianName: string;
  guardianPhone: string;
  privacyConsent: boolean;
  guardianConsent: boolean;
};

type SaveDrawInput = {
  id?: string;
  title: string;
  status: "active" | "inactive";
  prizes: Prizes;
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bingo INAPPI | Cartelas e sorteios ao vivo" },
      {
        name: "description",
        content: "Cadastre-se uma vez, participe dos sorteios ativos e acompanhe suas cartelas do Bingo INAPPI ao vivo.",
      },
      { property: "og:title", content: "Bingo INAPPI" },
      {
        property: "og:description",
        content: "Participe de vários sorteios com o mesmo cadastro e acompanhe os números em tempo real.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BingoApp,
});

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Não foi possível concluir a ação. Tente novamente.";
}

function asRule(value: string): WinningRule {
  return value === "vertical" || value === "full" ? value : "horizontal";
}

function BingoApp() {
  const queryClient = useQueryClient();
  const navigate = useNavigate({ from: "/" });
  const [page, setPage] = useState<"card" | "draw">("card");
  const [preferredDrawId, setPreferredDrawId] = useState("");
  const [notice, setNotice] = useState("");
  const [cpf, setCpf] = useState("");
  const [adminAccessCode, setAdminAccessCode] = useState("");
  const [accessParticipantId, setAccessParticipantId] = useState("");
  const [accessCpf, setAccessCpf] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [participantSearch, setParticipantSearch] = useState("");
  const [participantPage, setParticipantPage] = useState(0);
  const [adminPassword, setAdminPassword] = useState("");

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [ageGroup, setAgeGroup] = useState<AgeGroup>("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);

  const [editingDrawId, setEditingDrawId] = useState<string | null>(null);
  const [roomTitle, setRoomTitle] = useState("Bingo Solidário INAPPI");
  const [prizes, setPrizes] = useState<Prizes>(defaultPrizes);
  const [drawStatus, setDrawStatus] = useState<"active" | "inactive">("active");

  const [manualMarks, setManualMarks] = useState<Record<string, number[]>>({});
  const [dismissedPossible, setDismissedPossible] = useState("");
  const [dismissedAward, setDismissedAward] = useState("");

  const [liveConnected, setLiveConnected] = useState(false);

  const fetchParticipant = useServerFn(getParticipantData);
  const register = useServerFn(registerParticipant);
  const recover = useServerFn(recoverParticipant);
  const join = useServerFn(joinParticipantDraw);
  const logout = useServerFn(logoutParticipant);
  const confirmAward = useServerFn(confirmAdminAward);
  const authorizeAccess = useServerFn(authorizeParticipantAccess);
  const clearWinners = useServerFn(clearPublicAwards);
  const deleteParticipant = useServerFn(deleteAdminParticipant);
  const fetchPublicAwards = useServerFn(getPublicAwards);
  const participantDataQuery = useQuery({ queryKey: ["inappi-participant-data"], queryFn: () => fetchParticipant() });
  const publicAwardsQuery = useQuery({ queryKey: ["inappi-public-awards"], queryFn: () => fetchPublicAwards(), staleTime: 0 });
  const participant = participantDataQuery.data?.participant ?? null;
  const user = participant;

  const fetchAdminAccess = useServerFn(getAdminAccess);
  const fetchAdminData = useServerFn(getAdminData);
  const unlockAdminAccess = useServerFn(unlockAdmin);
  const lockAdminAccess = useServerFn(lockAdmin);
  const saveDraw = useServerFn(saveAdminDraw);
  const drawNumber = useServerFn(drawAdminNumber);
  const publishNumber = useServerFn(publishAdminNumber);
  const undoNumber = useServerFn(undoAdminNumber);
  const resetDraw = useServerFn(resetAdminDraw);

  const adminAccessQuery = useQuery({
    queryKey: ["inappi-admin-access"],
    queryFn: () => fetchAdminAccess(),
    staleTime: 30000,
  });
  const isAdmin = adminAccessQuery.data?.unlocked === true;

  const adminDataQuery = useQuery({
    queryKey: ["inappi-admin-data", participantSearch, participantPage],
    enabled: isAdmin,
    queryFn: () => fetchAdminData({ data: { search: participantSearch, page: participantPage } }),
  });

  const viewingAdminData = page === "draw" && isAdmin;
  const participants = useMemo(
    () => viewingAdminData ? (adminDataQuery.data?.participants ?? []) : (participant ? [participant] : []),
    [adminDataQuery.data, participant, viewingAdminData],
  );
  const draws = useMemo(
    () => viewingAdminData ? (adminDataQuery.data?.draws ?? []) : (participantDataQuery.data?.draws ?? []),
    [adminDataQuery.data, participantDataQuery.data, viewingAdminData],
  );
  const cards = useMemo(
    () => viewingAdminData ? (adminDataQuery.data?.cards ?? []) : (participantDataQuery.data?.cards ?? []),
    [adminDataQuery.data, participantDataQuery.data, viewingAdminData],
  );
  const participations = useMemo(
    () => viewingAdminData ? (adminDataQuery.data?.participations ?? []) : (participantDataQuery.data?.participations ?? []),
    [adminDataQuery.data, participantDataQuery.data, viewingAdminData],
  );

  const statesQuery = useQuery({
    queryKey: ["inappi-game-states"],
    queryFn: async () => {
      const { data, error } = await supabase.from("game_state").select("*").not("draw_id", "is", null);
      if (error) throw error;
      return data;
    },
  });
  const states = useMemo(() => statesQuery.data ?? [], [statesQuery.data]);

  const activeDraws = useMemo(() => draws.filter((draw) => draw.status === "active"), [draws]);
  const visibleDraws = page === "draw" && isAdmin ? draws : activeDraws;
  const selectedDraw = visibleDraws.find((draw) => draw.id === preferredDrawId) ?? visibleDraws[0] ?? null;
  const selectedDrawId = selectedDraw?.id ?? "";
  const selectedState: GameState | null = states.find((state) => state.draw_id === selectedDrawId) ?? null;
  const drawnNumbers = useMemo(() => selectedState?.numbers ?? [], [selectedState]);
  const drawnSet = useMemo(() => new Set(drawnNumbers), [drawnNumbers]);
  const lastNumber = drawnNumbers.at(-1) ?? null;
  const pendingNumber = selectedState?.pending_number ?? null;
  const presenterNumber = pendingNumber ?? lastNumber;
  const drawCards = useMemo(() => cards.filter((card) => card.draw_id === selectedDrawId), [cards, selectedDrawId]);
  const myCards = useMemo(
    () => cards.filter((card) => card.participant_id === participant?.id),
    [cards, participant?.id],
  );
  const activeCard = myCards.find((card) => card.draw_id === selectedDrawId) ?? null;
  const markedNumbers = selectedDrawId ? (manualMarks[selectedDrawId] ?? []) : [];
  const markedSet = useMemo(() => new Set(markedNumbers), [markedNumbers]);
  const myMarkedCount = activeCard
    ? activeCard.numbers.filter((number) => number === 0 || drawnSet.has(number) || markedSet.has(number)).length
    : 0;
  const selectedPrizes = readPrizes(selectedDraw?.category_prizes, selectedDraw?.prize_title);
  const awards = viewingAdminData ? (adminDataQuery.data?.awards ?? []) : (participantDataQuery.data?.awards ?? []);
  const currentAwards = awards.filter(award => award.draw_id === selectedDrawId && award.round === selectedState?.round);
  const myCurrentAwards = awards.filter(award => award.draw_id === selectedDrawId && award.round === selectedState?.round && award.participant_id === participant?.id);
  const pendingAwardCandidates = categories.flatMap(category =>
    drawCards
      .filter(card => hasWon(card.numbers, category, drawnNumbers))
      .filter(card => canConfirmAward(awards, selectedDrawId, selectedState?.round ?? 1, category, card.id, categoryLimit(selectedPrizes, category), drawnNumbers))
      .filter(card => !awards.some(award =>
        award.draw_id === selectedDrawId &&
        award.round === (selectedState?.round ?? 1) &&
        award.card_id === card.id &&
        JSON.stringify(award.drawn_numbers) !== JSON.stringify(drawnNumbers)
      ))
      .map(card => ({ card, category })),
  );
  const possibleKey = JSON.stringify([selectedDrawId, selectedState?.round, drawnNumbers, pendingAwardCandidates.map(item => `${item.card.id}:${item.category}`)]);
  const myAwardKey = JSON.stringify(myCurrentAwards.map(award => award.id));
  const myParticipations = participant
    ? participations.filter((item) => item.participant_id === participant.id)
    : [];

  useEffect(() => {
    const channel = supabase.channel("inappi-public-awards")
      .on("broadcast", { event: "awards_changed" }, () => {
        queryClient.invalidateQueries({ queryKey: ["inappi-public-awards"] });
        queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] });
        queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED") queryClient.invalidateQueries({ queryKey: ["inappi-public-awards"] });
      });
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  useEffect(() => {
    if (!user && !isAdmin) return;
    const channel = supabase
      .channel("inappi-draw-list")
      .on("broadcast", { event: "list_changed" }, () => {
        queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] });
        queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAdmin, queryClient, user]);

  useEffect(() => {
    if ((!user && !isAdmin) || !selectedDrawId) return;
    setLiveConnected(false);
    const channel = supabase
      .channel(`inappi-draw-${selectedDrawId}`)
      .on("broadcast", { event: "game_changed" }, () => {
        queryClient.invalidateQueries({ queryKey: ["inappi-game-states"] });
        queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] });
        queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setLiveConnected(true);
          queryClient.invalidateQueries({ queryKey: ["inappi-game-states"] });
          queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setLiveConnected(false);
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAdmin, queryClient, selectedDrawId, user]);

  const registerMutation = useMutation({
    mutationFn: (input: RegistrationInput) => register({ data: registrationSchema.parse(input) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] }); setNotice("Cadastro concluído. Agora escolha um sorteio ativo."); },
    onError: (error) => setNotice(errorMessage(error)),
  });
  const authorizeMutation = useMutation({
    mutationFn: (input: { participantId: string; cpf: string }) => authorizeAccess({ data: input }),
    onSuccess: result => {
      setAdminAccessCode(result.code);
      setAccessParticipantId("");
      setAccessCpf("");
      setNotice("Acesso liberado. Entregue o código de uso único ao participante após conferir sua identidade.");
      queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
    },
    onError: error => setNotice(errorMessage(error)),
  });
  const recoveryMutation = useMutation({
    mutationFn: () => recover({ data: { cpf, code: recoveryInput.trim() } }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] }); setNotice("Acesso recuperado."); },
    onError: (error) => setNotice(errorMessage(error)),
  });
  const joinMutation = useMutation({
    mutationFn: (drawId: string) => join({ data: { drawId } }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] }); setNotice("Participação confirmada e cartela gerada. Boa sorte!"); },
    onError: (error) => setNotice(errorMessage(error)),
  });
  const awardMutation = useMutation({
    mutationFn: (input: { cardId: string; category: WinningRule }) => confirmAward({ data: { ...input, drawId: selectedDrawId, round: selectedState?.round ?? 1 } }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] }); queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] }); queryClient.invalidateQueries({ queryKey: ["inappi-public-awards"] }); setNotice("Premiação confirmada e publicada para todos."); },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const clearWinnersMutation = useMutation({
    mutationFn: () => clearWinners(),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["inappi-public-awards"] }); queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] }); setNotice("Lista pública limpa. Histórico e bloqueios preservados."); },
    onError: error => setNotice(errorMessage(error)),
  });
  const deleteParticipantMutation = useMutation({
    mutationFn: (participantId: string) => deleteParticipant({ data: { participantId } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] });
      setAdminAccessCode(""); setAccessParticipantId(""); setAccessCpf("");
      setNotice("Cadastro excluído. O histórico de premiações foi preservado.");
    },
    onError: error => setNotice(errorMessage(error)),
  });

  const unlockAdminMutation = useMutation({
    mutationFn: (password: string) => unlockAdminAccess({ data: { password } }),
    onSuccess: (result) => {
      if (!result.ok) {
        setNotice("Senha incorreta. Confira a senha e tente novamente.");
        return;
      }
      setAdminPassword("");
      setNotice("Painel do administrador liberado.");
      queryClient.setQueryData(["inappi-admin-access"], { unlocked: true });
      queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const lockAdminMutation = useMutation({
    mutationFn: () => lockAdminAccess(),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["inappi-admin-data"] });
      queryClient.setQueryData(["inappi-admin-access"], { unlocked: false });
      setAdminAccessCode("");
      setNotice("Painel do administrador bloqueado.");
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const saveDrawMutation = useMutation({
    mutationFn: (input: SaveDrawInput) => saveDraw({ data: input }),
    onSuccess: (drawId) => {
      setPreferredDrawId(drawId);
      setEditingDrawId(null);
      queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      queryClient.invalidateQueries({ queryKey: ["inappi-game-states"] });
      setNotice("Sorteio salvo com sucesso.");
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const drawNumberMutation = useMutation({
    mutationFn: (drawId: string) => drawNumber({ data: { drawId } }),
    onSuccess: (number) => {
      queryClient.invalidateQueries({ queryKey: ["inappi-game-states"] });
      setNotice(`Número ${numberLabel(number)} sorteado!`);
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const publishNumberMutation = useMutation({
    mutationFn: (drawId: string) => publishNumber({ data: { drawId } }),
    onSuccess: (number) => {
      queryClient.invalidateQueries({ queryKey: ["inappi-game-states"] });
      queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] });
      queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      setNotice(`Número ${numberLabel(number)} enviado para todas as cartelas!`);
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const undoMutation = useMutation({
    mutationFn: (drawId: string) => undoNumber({ data: { drawId } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inappi-game-states"] });
      setNotice("Último número retirado do histórico.");
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const resetMutation = useMutation({
    mutationFn: (drawId: string) => resetDraw({ data: { drawId } }),
    onSuccess: (_, drawId) => {
      queryClient.invalidateQueries({ queryKey: ["inappi-game-states"] });
      queryClient.invalidateQueries({ queryKey: ["inappi-participant-data"] });
      queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      setManualMarks((current) => ({ ...current, [drawId]: [] }));
      setDismissedPossible("");
      setDismissedAward("");
      setNotice("Rodada zerada. Os cadastros, as inscrições e o histórico de premiações foram preservados; as cartelas podem ser geradas novamente.");
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const signOutMutation = useMutation({
    mutationFn: () => logout(),
    onSuccess: () => { queryClient.setQueryData(["inappi-participant-data"], null); setAdminAccessCode(""); setNotice("Você saiu do cadastro."); navigate({ to: "/", replace: true }); },
    onError: (error) => setNotice(errorMessage(error)),
  });

  function submitAdminPassword(event: FormEvent) {
    event.preventDefault();
    if (!adminPassword) return;
    setNotice("");
    unlockAdminMutation.mutate(adminPassword);
  }

  function submitRegistration(event: FormEvent) {
    event.preventDefault();
    if (!ageGroup) {
      setNotice("Informe se você é maior ou menor de 18 anos.");
      return;
    }
    registerMutation.mutate({
      cpf,
      fullName: name,
      address,
      phone,
      isMinor: ageGroup === "minor",
      guardianName,
      guardianPhone,
      privacyConsent,
      guardianConsent,
    });
  }

  function submitDraw(event: FormEvent) {
    event.preventDefault();
    saveDrawMutation.mutate({ ...(editingDrawId ? { id: editingDrawId } : {}), title: roomTitle, status: drawStatus, prizes });
  }
  function editDraw(draw: Draw) {
    setEditingDrawId(draw.id); setRoomTitle(draw.title); setPrizes(readPrizes(draw.category_prizes, draw.prize_title));
    setDrawStatus(draw.status === "active" ? "active" : "inactive"); setPreferredDrawId(draw.id);
  }
  function startNewDraw() { setEditingDrawId(null); setRoomTitle("Bingo Solidário INAPPI"); setPrizes(defaultPrizes()); setDrawStatus("active"); }
  function toggleDrawStatus(draw: Draw) {
    saveDrawMutation.mutate({ id: draw.id, title: draw.title, status: draw.status === "active" ? "inactive" : "active", prizes: readPrizes(draw.category_prizes, draw.prize_title) });
  }

  function toggleMark(number: number) {
    if (!selectedDrawId || !drawnSet.has(number) || myCurrentAwards.length > 0) return;
    setManualMarks((current) => {
      const existing = current[selectedDrawId] ?? [];
      return {
        ...current,
        [selectedDrawId]: existing.includes(number)
          ? existing.filter((item) => item !== number)
          : [...existing, number],
      };
    });
  }

  function confirmReset() {
    if (!selectedDrawId || !selectedDraw) return;
    const confirmed = window.confirm(
      `ATENÇÃO: isso apagará as cartelas e os números da rodada atual de “${selectedDraw.title}”. Os cadastros, as inscrições e o histórico de premiações serão mantidos. Deseja continuar?`,
    );
    if (confirmed) resetMutation.mutate(selectedDrawId);
  }

  return (
    <main className="bingo-shell inappi-bingo">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Bingo INAPPI início">
          <span className="brand-mark"><Dices size={25} /></span>
          <span><strong>INAPPI</strong><small>BINGO SOLIDÁRIO</small></span>
        </a>
        <div className="live-pill">
          <span className="live-dot" /> RODADA {String(selectedState?.round ?? 1).padStart(2, "0")}
          <span className="live-divider" /><Wifi size={14} /> {selectedDrawId ? (liveConnected ? "AO VIVO" : "CONECTANDO") : "AGUARDANDO"}
        </div>
      </header>

      <section className="hero inappi-hero">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={14} /> SOLIDARIEDADE • ALEGRIA • PARTICIPAÇÃO</div>
          <h1>Boa sorte no <em>Bingo INAPPI!</em></h1>
          <p>Um só cadastro para participar dos sorteios, acompanhar os números e torcer pelo seu prêmio.</p>
        </div>
        <div className="hero-stamp"><span>75</span><small>NÚMEROS<br />NA DISPUTA</small></div>
        <img className="hero-art" src={globo.url} alt="Globo profissional de bingo" fetchPriority="high" />
        <div className="hero-glow" /><div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
      </section>

      {(publicAwardsQuery.data?.length ?? 0) > 0 && (
        <section className="inappi-public-winners" aria-live="polite">
          <div className="inappi-public-winners-heading"><Trophy size={21} /><div><strong>GANHADORES DO BINGO</strong><span>Premiações confirmadas pela administração</span></div></div>
          <div className="inappi-public-winners-list">
            {publicAwardsQuery.data?.map((winner) => (
              <article key={winner.id}>
                <div><strong>{winner.participant_name}</strong><small>{winner.draw_title} • Rodada {winner.round}</small></div>
                <span>{categoryNames[asRule(winner.category)]}</span>
                <b>{winner.prize_title}</b>
              </article>
            ))}
          </div>
        </section>
      )}

      <nav className="main-tabs" aria-label="Áreas do bingo">
        <button className={page === "card" ? "main-tab active" : "main-tab"} onClick={() => setPage("card")}>
          <Ticket size={18} /> Minha cartela <span>01</span>
        </button>
        <button className={page === "draw" ? "main-tab active" : "main-tab"} onClick={() => setPage("draw")}>
          <Dices size={18} /> Painel do sorteio <span>02</span>
        </button>
      </nav>

      {page === "card" ? (
        <section className="content-grid">
          <div className="panel card-panel">
            <div className="panel-heading">
              <div><div className="eyebrow dark-eyebrow">PARTICIPANTE</div><h2>Sua cartela</h2></div>
              <span className="panel-icon"><Ticket size={19} /></span>
            </div>

            {participantDataQuery.isPending ? (
              <div className="empty-card compact-empty"><h3>Verificando seu cadastro</h3><p>Aguarde um instante.</p></div>
            ) : participantDataQuery.isError ? (
              <div className="empty-card"><h3>Não foi possível carregar seu cadastro</h3><button className="secondary-btn" onClick={() => participantDataQuery.refetch()}>Tentar novamente</button></div>
            ) : !participant ? (
              <div className="empty-card inappi-registration-card">
                <div className="empty-illustration"><Ticket size={36} /><Sparkles size={17} /></div>
                <h3>Faça seu cadastro</h3>
                <p>Preencha uma única vez para participar deste e dos próximos sorteios.</p>
                <button className="text-btn" type="button" onClick={() => setRecovering(!recovering)}>{recovering ? "Voltar ao cadastro" : "Já tenho cadastro — recuperar minha cartela ativa"}</button>
                {recovering ? <form className="inappi-register-form" onSubmit={event => { event.preventDefault(); recoveryMutation.mutate(); }}>
                  <label>CPF<input value={cpf} onChange={event => setCpf(event.target.value)} maxLength={18} required /></label>
                  <label>Autorização da administração<input value={recoveryInput} onChange={event => setRecoveryInput(event.target.value)} maxLength={32} autoComplete="off" required /></label>
                  <p>Sua cartela e seu histórico serão recuperados sem gerar outra cartela. Procure o mesário para verificar sua identidade e receber uma autorização de uso único. Por segurança, CPF sozinho não libera o cadastro.</p>
                  <button className="primary-btn full-btn" disabled={recoveryMutation.isPending}>Recuperar acesso</button>
                </form> : <form className="inappi-register-form" onSubmit={submitRegistration}>
                  <label>Nome completo
                    <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Digite seu nome completo" autoComplete="name" minLength={3} maxLength={120} required />
                  </label>
                  <label>CPF<input value={cpf} onChange={event => setCpf(event.target.value)} placeholder="000.000.000-00" inputMode="numeric" maxLength={18} required /></label>
                  <label>Endereço completo
                    <input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Rua, número, bairro, cidade e CEP" autoComplete="street-address" minLength={5} maxLength={250} required />
                  </label>
                  <label>Telefone
                    <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="(00) 00000-0000" autoComplete="tel" minLength={8} maxLength={25} required />
                  </label>

                  <fieldset className="inappi-age-declaration">
                    <legend>Declaração de idade</legend>
                    <label><input type="radio" name="age-group" value="adult" checked={ageGroup === "adult"} onChange={() => setAgeGroup("adult")} required /> Sou maior de 18 anos</label>
                    <label><input type="radio" name="age-group" value="minor" checked={ageGroup === "minor"} onChange={() => setAgeGroup("minor")} /> Sou menor de 18 anos</label>
                  </fieldset>

                  {ageGroup === "minor" && (
                    <div className="inappi-guardian-fields">
                      <strong>Autorização do responsável</strong>
                      <label>Nome completo do responsável
                        <input value={guardianName} onChange={(event) => setGuardianName(event.target.value)} autoComplete="off" minLength={3} maxLength={120} required />
                      </label>
                      <label>Telefone do responsável
                        <input type="tel" value={guardianPhone} onChange={(event) => setGuardianPhone(event.target.value)} autoComplete="off" minLength={8} maxLength={25} required />
                      </label>
                      <label className="inappi-consent">
                        <input type="checkbox" checked={guardianConsent} onChange={(event) => setGuardianConsent(event.target.checked)} required />
                        <span>O responsável autoriza a participação do menor e o uso destes dados para a organização do bingo.</span>
                      </label>
                    </div>
                  )}

                  <div className="inappi-privacy-note">
                    <ShieldCheck size={15} />
                    <span>O INAPPI usará nome, CPF, endereço e telefone para organizar sua participação, entregar prêmios e contatá-lo sobre o bingo. CPF, endereço e telefone são restritos à administração. Após uma premiação confirmada, seu nome, a categoria e o prêmio serão anunciados publicamente. Você pode solicitar correção ou eliminação dos dados à equipe do INAPPI.</span>
                  </div>
                  <label className="inappi-consent">
                    <input type="checkbox" checked={privacyConsent} onChange={(event) => setPrivacyConsent(event.target.checked)} required />
                    <span>Li o aviso de privacidade e concordo com o uso dos dados para estas finalidades.</span>
                  </label>
                  <button className="primary-btn full-btn" type="submit" disabled={registerMutation.isPending}>
                    {registerMutation.isPending ? "Salvando cadastro..." : "Salvar cadastro e continuar"} <CheckCircle2 size={17} />
                  </button>
                </form>}
              </div>
            ) : (
              <>
                <div className="player-line">
                  <div className="avatar">{participant.full_name.slice(0, 1).toUpperCase()}</div>
                  <div><strong>{participant.full_name}</strong><small>Cadastro reconhecido • {myParticipations.length} participação(ões)</small></div>
                  <button className="text-btn" onClick={() => signOutMutation.mutate()} disabled={signOutMutation.isPending}>Sair</button>
                </div>

                {activeDraws.length === 0 ? (
                  <div className="empty-card compact-empty">
                    <div className="empty-illustration"><Ticket size={32} /></div>
                    <h3>Nenhum sorteio ativo no momento</h3>
                    <p>Seu cadastro está salvo. Quando a administração ativar um sorteio, ele aparecerá aqui automaticamente.</p>
                  </div>
                ) : (
                  <>
                    <label className="inappi-draw-picker">Escolha o sorteio
                      <select value={selectedDrawId} onChange={(event) => setPreferredDrawId(event.target.value)}>
                        {activeDraws.map((draw) => <option value={draw.id} key={draw.id}>{draw.title} — {draw.prize_title}</option>)}
                      </select>
                    </label>

                    {myCurrentAwards.length > 0 ? (
                      <div className="participant-win-notice" role="status">
                        <div className="participant-win-icon"><Trophy size={34} /></div>
                        <div className="eyebrow dark-eyebrow">VOCÊ FOI CONTEMPLADO!</div>
                        <h3>Parabéns, {participant.full_name.split(" ")[0]}!</h3>
                        <p>Você ganhou:</p>
                        {myCurrentAwards.map(award => <div className="participant-win-prize" key={award.id}><strong>{categoryNames[asRule(award.category)]}</strong><span>{award.prize_title}</span></div>)}
                        <p className="participant-mesario">Procure o administrador do evento ou o mesário para confirmar seus dados e receber seu prêmio. Sua participação nesta rodada foi encerrada.</p>
                      </div>
                    ) : !activeCard ? (
                      <div className="empty-card compact-empty">
                        <div className="empty-illustration"><Ticket size={32} /></div>
                        <h3>Sua cartela está esperando</h3>
                        <p>Ao gerar a cartela, você confirma sua participação em <strong>{selectedDraw?.title}</strong>. Seu cadastro será reutilizado nos demais sorteios.</p>
                        <button className="primary-btn full-btn" onClick={() => selectedDrawId && joinMutation.mutate(selectedDrawId)} disabled={!selectedDrawId || joinMutation.isPending}>
                          {joinMutation.isPending ? "Gerando cartela..." : "Confirmar participação e gerar cartela"} <Sparkles size={17} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="bingo-board">
                          {BINGO_COLUMNS.map((column) => <div className="bingo-letter" key={column.letter}>{column.letter}</div>)}
                          {activeCard.numbers.map((number, index) => number === 0 ? (
                            <div key={index} className="bingo-cell free-cell"><span>★</span></div>
                          ) : (
                            <button
                              key={index}
                              className={(drawnSet.has(number) || markedSet.has(number)) ? "bingo-cell manual-cell marked-cell" : "bingo-cell manual-cell"}
                              disabled={!drawnSet.has(number) || myCurrentAwards.length > 0}
                              onClick={() => toggleMark(number)}
                              aria-label={`Número ${number}${drawnSet.has(number) ? " — sorteado" : ""}`}
                            >
                              {number}{(drawnSet.has(number) || markedSet.has(number)) && <span className="inappi-checkmark">✓</span>}
                            </button>
                          ))}
                        </div>
                        <div className="progress-row"><span>Números marcados</span><strong>{myMarkedCount}/25</strong></div>
                        <div className="progress-track"><span style={{ width: `${(myMarkedCount / 25) * 100}%` }} /></div>
                        {selectedDraw && (
                          <div className="inappi-round-prize">
                            <Trophy size={17} />
                            <div><b>PRÊMIOS DA RODADA</b>{categories.map(category => <div key={category}><strong>{categoryNames[category]}: {selectedPrizes[category].title}</strong><small>Até {categoryLimit(selectedPrizes, category)} ganhador(es)</small></div>)}</div>
                          </div>
                        )}
                        <p className="helper-note"><Wifi size={14} /> Os números sorteados são marcados automaticamente na sua cartela.</p>
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {notice && <p className="notice" role="status">{notice}</p>}
          </div>

          <aside className="side-column">
            <div className="panel now-panel">
              <div className="eyebrow dark-eyebrow">ÚLTIMO NÚMERO</div>
              <div className="last-ball">{lastNumber ?? "—"}</div>
              <strong>{lastNumber ? numberLabel(lastNumber) : "Aguardando sorteio"}</strong>
              <p>{selectedDraw ? selectedDraw.title : "Escolha um sorteio ativo para acompanhar os números."}</p>
            </div>
            <div className="panel history-panel">
              <div className="panel-heading compact"><h3><History size={17} /> Já saíram</h3><span>{drawnNumbers.length} de 75</span></div>
              <div className="history-balls">
                {drawnNumbers.length ? [...drawnNumbers].reverse().slice(0, 20).map((number, index) => (
                  <span className={index === 0 ? "history-ball latest" : "history-ball"} key={number}>{number}</span>
                )) : <p>Nenhum número sorteado ainda.</p>}
              </div>
            </div>
          </aside>
        </section>
      ) : adminAccessQuery.isPending ? (
        <section className="draw-layout"><div className="panel draw-main admin-access-panel"><div className="empty-card compact-empty"><h3>Verificando acesso</h3><p>Aguarde um instante.</p></div></div></section>
      ) : !isAdmin ? (
        <section className="draw-layout">
          <div className="panel draw-main admin-access-panel">
            <div className="draw-title"><div><div className="eyebrow dark-eyebrow">ACESSO RESTRITO</div><h2>Área do apresentador</h2><p>Use somente a senha do administrador para gerenciar e conduzir os sorteios.</p></div><span className="panel-icon"><LockKeyhole size={21} /></span></div>
            <form className="admin-access-form inappi-register-form" onSubmit={submitAdminPassword}>
              <div className="inappi-admin-note">Este acesso é exclusivo da administração e não solicita e-mail.</div>
              <label>Senha do administrador
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(event) => setAdminPassword(event.target.value)}
                  placeholder="Digite a senha"
                  autoComplete="current-password"
                  required
                />
              </label>
              <button className="primary-btn full-btn" type="submit" disabled={unlockAdminMutation.isPending}>
                {unlockAdminMutation.isPending ? "Verificando senha..." : "Entrar no painel"} <LockKeyhole size={17} />
              </button>
              {notice && <p className="notice" role="status">{notice}</p>}
            </form>
          </div>
        </section>
      ) : adminDataQuery.isPending ? (
        <section className="draw-layout"><div className="panel draw-main admin-access-panel"><div className="empty-card compact-empty"><h3>Carregando o painel</h3><p>Buscando os sorteios e cadastros.</p></div></div></section>
      ) : adminDataQuery.isError ? (
        <section className="draw-layout"><div className="panel draw-main admin-access-panel"><div className="empty-card compact-empty"><h3>Não foi possível carregar o painel</h3><p>Verifique sua conexão e tente novamente.</p><button className="secondary-btn" onClick={() => adminDataQuery.refetch()}>Tentar novamente</button></div></div></section>
      ) : (
        <section className="draw-layout inappi-presenter-layout">
          <div className="panel draw-main">
            <div className="draw-title"><div><div className="eyebrow dark-eyebrow">CONTROLE DO SORTEIO</div><h2>{selectedDraw?.title ?? "Nenhum sorteio cadastrado"}</h2><p>Configure o prêmio e controle o sorteio em tempo real.</p></div><div><div className="round-tag">RODADA {selectedState?.round ?? 1}</div><button className="text-btn" type="button" onClick={() => lockAdminMutation.mutate()} disabled={lockAdminMutation.isPending}>{lockAdminMutation.isPending ? "Saindo..." : "Sair do painel"}</button></div></div>
            {draws.length > 0 && (
              <label className="inappi-draw-picker">Sorteio no painel
                <select value={selectedDrawId} onChange={(event) => setPreferredDrawId(event.target.value)}>
                  {draws.map((draw) => <option value={draw.id} key={draw.id}>{draw.title} — {draw.status === "active" ? "ativo" : "inativo"}</option>)}
                </select>
              </label>
            )}
            <div className="draw-stage"><div className="stage-label">{pendingNumber !== null ? "NÚMERO SORTEADO — AGUARDANDO ENVIO" : "ÚLTIMO NÚMERO ENVIADO"}</div><div className="draw-ball" key={pendingNumber ?? lastNumber ?? "none"}>{pendingNumber ?? lastNumber ?? "?"}</div><div className="draw-code">{presenterNumber !== null ? numberLabel(presenterNumber) : "PRONTO PARA COMEÇAR"}</div></div>
            <div className="draw-actions">
              <button className="primary-btn draw-button" onClick={() => selectedDrawId && drawNumberMutation.mutate(selectedDrawId)} disabled={!selectedDraw || selectedDraw.status !== "active" || drawnNumbers.length >= 75 || pendingNumber !== null || drawNumberMutation.isPending}><Dices size={20} />{drawNumberMutation.isPending ? "Sorteando..." : "Sortear número"}</button>
              <div className="draw-publish-group">
                <button className="primary-btn draw-button" onClick={() => selectedDrawId && publishNumberMutation.mutate(selectedDrawId)} disabled={!selectedDrawId || pendingNumber === null || publishNumberMutation.isPending}><CheckCircle2 size={18} />{publishNumberMutation.isPending ? "Enviando..." : "Enviar número"}</button>
                {presenterNumber !== null && <div className="presenter-call-card" aria-live="polite"><div>FRASE PARA CANTAR</div><p>{bingoCall(presenterNumber)}</p><small>{numberLabel(presenterNumber)}</small></div>}
                
                
              </div>
              <button className="secondary-btn" onClick={() => selectedDrawId && undoMutation.mutate(selectedDrawId)} disabled={!selectedDrawId || (pendingNumber === null && !drawnNumbers.length) || undoMutation.isPending}><RefreshCw size={17} /> Desfazer</button>
            </div>
            <div className="draw-stats"><div><strong>{drawnNumbers.length}</strong><span>SORTEADOS</span></div><div><strong>{75 - drawnNumbers.length}</strong><span>RESTANTES</span></div><div><strong>{drawCards.length}</strong><span>CARTELAS</span></div></div>
            {categories.map(category => {
              const recorded = currentAwards.filter(award => award.category === category);
              const possible = drawCards.filter(card => hasWon(card.numbers, category, drawnNumbers));
              return <div className="inappi-winners-list" key={category}>
                <div className="prize-progress-heading"><Trophy size={16} />{categoryNames[category]} — {selectedPrizes[category].title}</div>
                <p>{recorded.length}/{categoryLimit(selectedPrizes, category)} premiações confirmadas</p>
                {possible.length ? possible.map(card => <div key={card.id}><Crown size={15} />{card.name}<button className="secondary-btn" disabled={awardMutation.isPending || !canConfirmAward(awards, selectedDrawId, selectedState?.round ?? 1, category, card.id, categoryLimit(selectedPrizes, category), drawnNumbers)} onClick={() => awardMutation.mutate({ cardId: card.id, category })}>{recorded.some(award => award.card_id === card.id) ? "Premiação registrada" : `Confirmar ${categoryNames[category]}`}</button></div>) : <p>Nenhuma cartela completou esta categoria ainda.</p>}
              </div>;
            })}
            <button className="secondary-btn" disabled={clearWinnersMutation.isPending} onClick={() => {
              if (window.confirm("Limpar somente a lista pública de ganhadores? O histórico e o bloqueio dos contemplados serão preservados.")) clearWinnersMutation.mutate();
            }}>{clearWinnersMutation.isPending ? "Limpando lista..." : "Limpar lista de ganhadores"}</button>
            <div className="inappi-winners-list"><div className="prize-progress-heading"><History size={16} />HISTÓRICO DE PREMIAÇÕES</div>{awards.filter(award => award.draw_id === selectedDrawId).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).map(award => <p key={award.id}>{award.participant_name} — {categoryNames[asRule(award.category)]} — {award.prize_title} • Rodada {award.round} • {new Date(award.created_at).toLocaleString("pt-BR")}</p>)}{!awards.some(award => award.draw_id === selectedDrawId) && <p>Nenhuma premiação registrada.</p>}</div>
            {notice && <p className="notice" role="status">{notice}</p>}
          </div>

          <aside className="panel called-panel">
            <div className="panel-heading compact"><h3><ClipboardList size={18} /> Histórico do sorteio</h3><span>{drawnNumbers.length}/75</span></div>
            <div className="called-grid">{drawnNumbers.length ? [...drawnNumbers].reverse().map((number, index) => <div className={index === 0 ? "called-number newest" : "called-number"} key={number}><small>{BINGO_COLUMNS[Math.floor((number - 1) / 15)]?.letter}</small>{number}</div>) : <div className="called-empty"><Dices size={30} /><p>Os números sorteados vão aparecer aqui.</p></div>}</div>

            <form className="inappi-room-form" onSubmit={submitDraw}>
              <div className="inappi-room-heading"><Settings2 size={17} /><b>{editingDrawId ? "EDITAR SORTEIO" : "CRIAR NOVO SORTEIO"}</b></div>
              <label>Nome do sorteio<input value={roomTitle} onChange={(event) => setRoomTitle(event.target.value)} placeholder="Ex.: Bingo de Natal" minLength={2} maxLength={120} required /></label>
              <label>Situação<select value={drawStatus} onChange={(event) => setDrawStatus(event.target.value === "active" ? "active" : "inactive")}><option value="active">Ativo — recebe participantes</option><option value="inactive">Inativo — não recebe participantes</option></select></label>
              {categories.map(category => <fieldset key={category} className="inappi-category-fields"><legend>{categoryNames[category]}</legend>
                <label>Prêmio — {categoryNames[category]}<input value={prizes[category].title} onChange={event => setPrizes(current => ({ ...current, [category]: { ...current[category], title: event.target.value } }))} minLength={2} maxLength={160} required /></label>
                <label><input type="checkbox" checked={prizes[category].multiple} onChange={event => setPrizes(current => ({ ...current, [category]: { ...current[category], multiple: event.target.checked, limit: event.target.checked ? Math.max(2, current[category].limit) : 1 } }))} />Vários ganhadores — {categoryNames[category]}</label>
                {prizes[category].multiple && <label>Limite — {categoryNames[category]}<input type="number" min="1" max="100" value={prizes[category].limit} onChange={event => setPrizes(current => ({ ...current, [category]: { ...current[category], limit: Number(event.target.value) } }))} required /></label>}
              </fieldset>)}
              <button className="primary-btn full-btn" type="submit" disabled={saveDrawMutation.isPending}>{editingDrawId ? <Pencil size={17} /> : <Plus size={17} />}{saveDrawMutation.isPending ? "Salvando..." : editingDrawId ? "Salvar alterações" : "Criar sorteio"}</button>
              {editingDrawId && <button className="secondary-btn full-btn" type="button" onClick={startNewDraw}>Cancelar edição e criar novo</button>}
            </form>

            <div className="inappi-draw-admin-list">
              <div className="inappi-room-heading"><Dices size={16} /><b>SORTEIOS CADASTRADOS</b><span>{draws.length}</span></div>
              {draws.length ? draws.map((draw) => (
                <article key={draw.id}>
                  <div><strong>{draw.title}</strong><small>{draw.prize_title}</small><em>{draw.status === "active" ? "Ativo" : "Inativo"}</em></div>
                  <div className="inappi-draw-admin-actions"><button type="button" onClick={() => setPreferredDrawId(draw.id)}>Painel</button><button type="button" onClick={() => editDraw(draw)}>Editar</button><button type="button" onClick={() => toggleDrawStatus(draw)} disabled={saveDrawMutation.isPending}>{draw.status === "active" ? "Desativar" : "Ativar"}</button></div>
                </article>
              )) : <p>Nenhum sorteio cadastrado ainda.</p>}
            </div>

            <button className="inappi-reset-all" onClick={confirmReset} disabled={!selectedDrawId || resetMutation.isPending}><RefreshCw size={16} /> {resetMutation.isPending ? "Zerando rodada..." : "Apagar as cartelas e zerar esta rodada"}</button>

            <div className="inappi-admin-participants">
              <div className="inappi-room-heading"><Users size={16} /><b>CADASTROS DE PARTICIPANTES</b><span>{participants.length}</span></div>
              {adminAccessCode && <div className="inappi-privacy-note"><div><strong>Autorização de uso único</strong><p>Entregue somente ao participante cuja identidade você verificou.</p><code data-testid="admin-access-code">{adminAccessCode}</code><button className="text-btn" onClick={() => setAdminAccessCode("")}>Ocultar autorização</button></div></div>}
              <label>Pesquisar cadastros<input value={participantSearch} onChange={event => { setParticipantSearch(event.target.value); setParticipantPage(0); }} placeholder="Nome, telefone ou CPF completo" maxLength={120} /></label>
              {participants.length ? participants.map((person) => <article key={person.id}><strong>{person.full_name}</strong><small>CPF: {"cpf" in person ? String(person.cpf) : "Protegido"}</small><small>Telefone: {person.phone}</small><small>{person.address}</small><em>{person.is_minor ? "Menor de idade • autorização do responsável registrada" : "Cadastro com consentimento registrado"}</em>{accessParticipantId === person.id ? <div className="inappi-access-release-form"><label>Confirme o CPF do participante<input type="text" inputMode="numeric" autoComplete="off" maxLength={14} placeholder="000.000.000-00" value={accessCpf} onChange={event => setAccessCpf(event.target.value)} /></label><div className="inappi-draw-admin-actions"><button type="button" disabled={authorizeMutation.isPending || accessCpf.replace(/\D/g, "").length !== 11} onClick={() => { if (window.confirm("Você conferiu a identidade e o CPF com o participante?")) authorizeMutation.mutate({ participantId: person.id, cpf: accessCpf }); }}>{authorizeMutation.isPending ? "Liberando..." : "Confirmar e liberar acesso"}</button><button type="button" onClick={() => { setAccessParticipantId(""); setAccessCpf(""); }}>Cancelar</button></div></div> : <button type="button" className="secondary-btn" disabled={authorizeMutation.isPending} onClick={() => { setAdminAccessCode(""); setAccessParticipantId(person.id); setAccessCpf(""); }}>Liberar acesso verificado</button>}<button type="button" className="secondary-btn" disabled={deleteParticipantMutation.isPending} onClick={() => {
                if (window.confirm(`Excluir o cadastro de ${person.full_name}, suas credenciais, inscrições e cartelas? O histórico de premiações será preservado. Esta ação não pode ser desfeita.`)) deleteParticipantMutation.mutate(person.id);
              }}>Excluir cadastro</button></article>) : <p>Nenhum cadastro realizado ainda.</p>}
              <div className="inappi-draw-admin-actions"><button disabled={participantPage === 0} onClick={() => setParticipantPage(current => current - 1)}>Cadastros anteriores</button><span>Página {participantPage + 1} • {adminDataQuery.data?.participantCount ?? 0} cadastros</span><button disabled={(participantPage + 1) * 25 >= (adminDataQuery.data?.participantCount ?? 0)} onClick={() => setParticipantPage(current => current + 1)}>Próximos cadastros</button></div>
            </div>
            <div className="inappi-admin-summary"><div><Users size={15} /><span>{participants.length} cadastros</span></div><div><Ticket size={15} /><span>{drawCards.length} cartelas neste sorteio</span></div><div><ShieldCheck size={15} /><span>Acesso protegido por senha</span></div></div>
          </aside>
        </section>
      )}

      <section className="bottom-strip"><div><Users size={17} /><span><strong>{drawCards.length} cartelas</strong><small>{selectedDraw ? `em ${selectedDraw.title}` : "nos sorteios INAPPI"}</small></span></div><div><Sparkles size={17} /><span><strong>Boa sorte!</strong><small>Uma iniciativa INAPPI</small></span></div><div className="footer-mark"><Crown size={17} /> INSTITUTO INAPPI</div></section>

      {viewingAdminData && pendingAwardCandidates.length > 0 && dismissedPossible !== possibleKey && (
        <div className="victory-overlay" role="dialog" aria-modal="true" aria-label="Possíveis ganhadores">
          <div className="victory-card"><div className="victory-trophy"><Trophy size={42} /></div><h2>Temos possíveis ganhadores!</h2>
            <div className="inappi-modal-prizes">{pendingAwardCandidates.map(({ card, category }) => <p key={`${card.id}:${category}`}><strong>{card.name}</strong><br />{categoryNames[category]} — {selectedPrizes[category].title}</p>)}</div>
            <p>Confira as cartelas e confirme a premiação na lista do painel.</p>
            <button autoFocus className="primary-btn" onClick={() => setDismissedPossible(possibleKey)}>Continuar bingo <Sparkles size={17} /></button>
          </div>
        </div>
      )}
      {page === "card" && participant && myCurrentAwards.length > 0 && dismissedAward !== myAwardKey && (
        <div className="victory-overlay" role="dialog" aria-modal="true" aria-label="Prêmio conquistado">
          <div className="victory-card"><div className="victory-trophy"><Trophy size={42} /></div><h2>Parabéns, {participant.full_name.split(" ")[0]}!</h2>
            {myCurrentAwards.map(award => <p className="victory-congrats" key={award.id}>{categoryNames[asRule(award.category)]} — <strong>{award.prize_title}</strong></p>)}
            <p>Procure o administrador ou mesário para receber sua premiação. Sua participação nesta rodada foi encerrada.</p>
            <button autoFocus className="primary-btn" onClick={() => setDismissedAward(myAwardKey)}>Entendi <CheckCircle2 size={17} /></button>
          </div>
        </div>
      )}
      <footer>BINGO INAPPI <span>•</span> SOLIDARIEDADE QUE TRANSFORMA</footer>
    </main>
  );
}
