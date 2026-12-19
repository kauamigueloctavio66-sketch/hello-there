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
  Mail,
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
  drawAdminNumber,
  getAdminAccess,
  getAdminData,
  lockAdmin,
  resetAdminDraw,
  saveAdminDraw,
  undoAdminNumber,
  unlockAdmin,
} from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { BINGO_COLUMNS, hasWon, numberLabel, ruleLabel, type WinningRule } from "@/lib/bingo";

type Participant = Tables<"inappi_participants">;
type Draw = Tables<"inappi_draws">;
type Card = Tables<"cards">;
type GameState = Tables<"game_state">;
type Participation = Tables<"inappi_participations">;
type AgeGroup = "adult" | "minor" | "";

type RegistrationInput = {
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
  prizeTitle: string;
  rule: WinningRule;
  status: "active" | "inactive";
  multipleWinners: boolean;
  winnerLimit: number;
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
  const [email, setEmail] = useState("");
  const [emailSentTo, setEmailSentTo] = useState("");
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
  const [prizeTitle, setPrizeTitle] = useState("");
  const [rule, setRule] = useState<WinningRule>("horizontal");
  const [drawStatus, setDrawStatus] = useState<"active" | "inactive">("active");
  const [multipleWinners, setMultipleWinners] = useState(false);
  const [winnerLimit, setWinnerLimit] = useState("1");
  const [manualMarks, setManualMarks] = useState<Record<string, number[]>>({});
  const [celebration, setCelebration] = useState<string[]>([]);
  const [claimedWinnerIds, setClaimedWinnerIds] = useState<string[]>([]);
  const [liveConnected, setLiveConnected] = useState(false);

  const authQuery = useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      return data.user;
    },
    staleTime: Infinity,
  });
  const user = authQuery.data ?? null;

  const fetchAdminAccess = useServerFn(getAdminAccess);
  const fetchAdminData = useServerFn(getAdminData);
  const unlockAdminAccess = useServerFn(unlockAdmin);
  const lockAdminAccess = useServerFn(lockAdmin);
  const saveDraw = useServerFn(saveAdminDraw);
  const drawNumber = useServerFn(drawAdminNumber);
  const undoNumber = useServerFn(undoAdminNumber);
  const resetDraw = useServerFn(resetAdminDraw);

  const adminAccessQuery = useQuery({
    queryKey: ["inappi-admin-access"],
    queryFn: () => fetchAdminAccess(),
    staleTime: 30000,
  });
  const isAdmin = adminAccessQuery.data?.unlocked === true;

  const adminDataQuery = useQuery({
    queryKey: ["inappi-admin-data"],
    enabled: isAdmin,
    queryFn: () => fetchAdminData(),
  });

  const participantsQuery = useQuery({
    queryKey: ["inappi-participants", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("inappi_participants").select("*").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const participant = participantsQuery.data?.find((person) => person.auth_user_id === user?.id) ?? null;

  const drawsQuery = useQuery({
    queryKey: ["inappi-draws", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("inappi_draws").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const cardsQuery = useQuery({
    queryKey: ["inappi-cards", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("cards").select("*").order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const participationsQuery = useQuery({
    queryKey: ["inappi-participations", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("inappi_participations").select("*").order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const viewingAdminData = page === "draw" && isAdmin;
  const participants = useMemo(
    () => viewingAdminData ? (adminDataQuery.data?.participants ?? []) : (participant ? [participant] : []),
    [adminDataQuery.data, participant, viewingAdminData],
  );
  const draws = useMemo(
    () => viewingAdminData ? (adminDataQuery.data?.draws ?? []) : (drawsQuery.data ?? []),
    [adminDataQuery.data, drawsQuery.data, viewingAdminData],
  );
  const cards = useMemo(
    () => viewingAdminData ? (adminDataQuery.data?.cards ?? []) : (cardsQuery.data ?? []),
    [adminDataQuery.data, cardsQuery.data, viewingAdminData],
  );
  const participations = useMemo(
    () => viewingAdminData ? (adminDataQuery.data?.participations ?? []) : (participationsQuery.data ?? []),
    [adminDataQuery.data, participationsQuery.data, viewingAdminData],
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
  const drawCards = useMemo(() => cards.filter((card) => card.draw_id === selectedDrawId), [cards, selectedDrawId]);
  const myCards = useMemo(
    () => cards.filter((card) => card.participant_id === participant?.id),
    [cards, participant?.id],
  );
  const activeCard = myCards.find((card) => card.draw_id === selectedDrawId) ?? null;
  const markedNumbers = selectedDrawId ? (manualMarks[selectedDrawId] ?? []) : [];
  const markedSet = useMemo(() => new Set(markedNumbers), [markedNumbers]);
  const myMarkedCount = activeCard
    ? activeCard.numbers.filter((number) => number === 0 || markedSet.has(number)).length
    : 0;
  const winners = selectedDraw
    ? drawCards.filter((card) => hasWon(card.numbers, asRule(selectedDraw.winning_rule), drawnNumbers))
    : [];
  const myParticipations = participant
    ? participations.filter((item) => item.participant_id === participant.id)
    : [];

  useEffect(() => {
    if (!user && !isAdmin) return;
    const channel = supabase
      .channel(`inappi-draw-list-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "inappi_draws" }, () => {
        queryClient.invalidateQueries({ queryKey: ["inappi-draws"] });
        queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "inappi_draws" }, () => {
        queryClient.invalidateQueries({ queryKey: ["inappi-draws"] });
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
        queryClient.invalidateQueries({ queryKey: ["inappi-cards"] });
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

  const emailMutation = useMutation({
    mutationFn: async (targetEmail: string) => {
      const { error } = await supabase.auth.signInWithOtp({
        email: targetEmail,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
    },
    onSuccess: (_, targetEmail) => {
      setEmailSentTo(targetEmail);
      setNotice("");
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const registerMutation = useMutation({
    mutationFn: async (input: RegistrationInput) => {
      const { data, error } = await supabase.rpc("inappi_register_participant", {
        p_full_name: input.fullName,
        p_address: input.address,
        p_phone: input.phone,
        p_is_minor: input.isMinor,
        p_guardian_name: input.guardianName,
        p_guardian_phone: input.guardianPhone,
        p_privacy_consent: input.privacyConsent,
        p_guardian_consent: input.guardianConsent,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inappi-participants"] });
      setNotice("Cadastro concluído. Agora escolha um sorteio ativo e gere sua cartela.");
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const joinMutation = useMutation({
    mutationFn: async (drawId: string) => {
      const { data, error } = await supabase.rpc("inappi_join_draw", { p_draw_id: drawId });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inappi-cards"] });
      queryClient.invalidateQueries({ queryKey: ["inappi-participations"] });
      setNotice("Participação confirmada e cartela gerada. Boa sorte!");
    },
    onError: (error) => setNotice(errorMessage(error)),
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
      if (selectedDraw) {
        const nextNumbers = [...drawnNumbers, number];
        const newWinners = drawCards.filter(
          (card) =>
            hasWon(card.numbers, asRule(selectedDraw.winning_rule), nextNumbers) && !claimedWinnerIds.includes(card.id),
        );
        const slots = selectedDraw.allow_multiple_winners ? selectedDraw.winner_limit : 1;
        const accepted = newWinners.slice(0, slots);
        if (accepted.length) {
          setClaimedWinnerIds((current) => [...current, ...accepted.map((card) => card.id)]);
          setCelebration(
            accepted.map(
              (card) => participants.find((person) => person.id === card.participant_id)?.full_name ?? "Participante",
            ),
          );
        }
      }
      queryClient.invalidateQueries({ queryKey: ["inappi-game-states"] });
      setNotice(`Número ${numberLabel(number)} sorteado!`);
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
      queryClient.invalidateQueries({ queryKey: ["inappi-cards"] });
      queryClient.invalidateQueries({ queryKey: ["inappi-admin-data"] });
      setManualMarks((current) => ({ ...current, [drawId]: [] }));
      setClaimedWinnerIds([]);
      setCelebration([]);
      setNotice("Rodada zerada. Os cadastros e as inscrições foram preservados; as cartelas podem ser geradas novamente.");
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const signOutMutation = useMutation({
    mutationFn: async () => {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await navigate({ to: "/", replace: true });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  function submitAdminPassword(event: FormEvent) {
    event.preventDefault();
    if (!adminPassword) return;
    setNotice("");
    unlockAdminMutation.mutate(adminPassword);
  }

  function submitEmail(event: FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    emailMutation.mutate(email.trim());
  }

  function submitRegistration(event: FormEvent) {
    event.preventDefault();
    if (!ageGroup) {
      setNotice("Informe se você é maior ou menor de 18 anos.");
      return;
    }
    registerMutation.mutate({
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
    const limit = multipleWinners ? Math.max(2, Math.min(100, Number(winnerLimit) || 2)) : 1;
    saveDrawMutation.mutate({
      ...(editingDrawId ? { id: editingDrawId } : {}),
      title: roomTitle,
      prizeTitle,
      rule,
      status: drawStatus,
      multipleWinners,
      winnerLimit: limit,
    });
  }

  function editDraw(draw: Draw) {
    setEditingDrawId(draw.id);
    setRoomTitle(draw.title);
    setPrizeTitle(draw.prize_title);
    setRule(asRule(draw.winning_rule));
    setDrawStatus(draw.status === "active" ? "active" : "inactive");
    setMultipleWinners(draw.allow_multiple_winners);
    setWinnerLimit(String(draw.winner_limit));
    setPreferredDrawId(draw.id);
  }

  function startNewDraw() {
    setEditingDrawId(null);
    setRoomTitle("Bingo Solidário INAPPI");
    setPrizeTitle("");
    setRule("horizontal");
    setDrawStatus("active");
    setMultipleWinners(false);
    setWinnerLimit("1");
  }

  function toggleDrawStatus(draw: Draw) {
    saveDrawMutation.mutate({
      id: draw.id,
      title: draw.title,
      prizeTitle: draw.prize_title,
      rule: asRule(draw.winning_rule),
      status: draw.status === "active" ? "inactive" : "active",
      multipleWinners: draw.allow_multiple_winners,
      winnerLimit: draw.winner_limit,
    });
  }

  function toggleMark(number: number) {
    if (!selectedDrawId || !drawnSet.has(number)) return;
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
      `ATENÇÃO: isso apagará as cartelas e os números da rodada atual de “${selectedDraw.title}”. Os cadastros e as inscrições serão mantidos. Deseja continuar?`,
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

            {authQuery.isPending ? (
              <div className="empty-card compact-empty"><h3>Verificando seu acesso</h3><p>Aguarde um instante.</p></div>
            ) : !user ? (
              <div className="empty-card">
                <div className="empty-illustration"><Mail size={34} /><Sparkles size={17} /></div>
                <h3>Entre com seu e-mail</h3>
                <p>Enviaremos um link seguro. Depois do primeiro cadastro, sua conta reconhecerá você nos próximos acessos.</p>
                {emailSentTo ? (
                  <div className="inappi-admin-note">
                    Enviamos um link para <strong>{emailSentTo}</strong>. Abra o e-mail e clique no link para continuar.
                  </div>
                ) : (
                  <form className="inappi-register-form" onSubmit={submitEmail}>
                    <label>E-mail
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="seuemail@exemplo.com"
                        autoComplete="email"
                        required
                      />
                    </label>
                    <button className="primary-btn full-btn" type="submit" disabled={emailMutation.isPending}>
                      {emailMutation.isPending ? "Enviando link..." : "Receber link de acesso"} <Mail size={17} />
                    </button>
                  </form>
                )}
              </div>
            ) : participantsQuery.isPending ? (
              <div className="empty-card compact-empty"><h3>Localizando seu cadastro</h3><p>Aguarde um instante.</p></div>
            ) : !participant ? (
              <div className="empty-card inappi-registration-card">
                <div className="empty-illustration"><Ticket size={36} /><Sparkles size={17} /></div>
                <h3>Faça seu cadastro</h3>
                <p>Preencha uma única vez para participar deste e dos próximos sorteios.</p>
                <form className="inappi-register-form" onSubmit={submitRegistration}>
                  <label>Nome completo
                    <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Digite seu nome completo" autoComplete="name" minLength={3} maxLength={120} required />
                  </label>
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
                    <span>O INAPPI usará nome, endereço e telefone para organizar sua participação, entregar prêmios e contatá-lo sobre o bingo. O acesso é restrito à administração. Você pode solicitar correção ou eliminação dos dados à equipe do INAPPI.</span>
                  </div>
                  <label className="inappi-consent">
                    <input type="checkbox" checked={privacyConsent} onChange={(event) => setPrivacyConsent(event.target.checked)} required />
                    <span>Li o aviso de privacidade e concordo com o uso dos dados para estas finalidades.</span>
                  </label>
                  <button className="primary-btn full-btn" type="submit" disabled={registerMutation.isPending}>
                    {registerMutation.isPending ? "Salvando cadastro..." : "Salvar cadastro e continuar"} <CheckCircle2 size={17} />
                  </button>
                </form>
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

                    {!activeCard ? (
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
                              className={markedSet.has(number) ? "bingo-cell manual-cell marked-cell" : "bingo-cell manual-cell"}
                              disabled={!drawnSet.has(number)}
                              onClick={() => toggleMark(number)}
                              aria-label={`${markedSet.has(number) ? "Desmarcar" : "Marcar"} número ${number}`}
                            >
                              {number}{markedSet.has(number) && <span className="inappi-checkmark">✓</span>}
                            </button>
                          ))}
                        </div>
                        <div className="progress-row"><span>Números marcados</span><strong>{myMarkedCount}/25</strong></div>
                        <div className="progress-track"><span style={{ width: `${(myMarkedCount / 25) * 100}%` }} /></div>
                        {selectedDraw && (
                          <div className="inappi-round-prize">
                            <Trophy size={17} />
                            <div><b>PRÊMIO DO SORTEIO</b><strong>{selectedDraw.prize_title}</strong><small>{ruleLabel(asRule(selectedDraw.winning_rule))}{selectedDraw.allow_multiple_winners ? ` • até ${selectedDraw.winner_limit} ganhadores` : " • 1 ganhador"}</small></div>
                          </div>
                        )}
                        <p className="helper-note"><Wifi size={14} /> Os números sorteados são liberados para marcação na sua cartela.</p>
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
            <div className="draw-stage"><div className="stage-label">NÚMERO SORTEADO</div><div className="draw-ball" key={lastNumber ?? "none"}>{lastNumber ?? "?"}</div><div className="draw-code">{lastNumber ? numberLabel(lastNumber) : "PRONTO PARA COMEÇAR"}</div></div>
            <div className="draw-actions">
              <button className="primary-btn draw-button" onClick={() => selectedDrawId && drawNumberMutation.mutate(selectedDrawId)} disabled={!selectedDraw || selectedDraw.status !== "active" || drawnNumbers.length >= 75 || drawNumberMutation.isPending}><Dices size={20} />{drawNumberMutation.isPending ? "Sorteando..." : drawnNumbers.length ? "Sortear próximo número" : "Iniciar sorteio"}</button>
              <button className="secondary-btn" onClick={() => selectedDrawId && undoMutation.mutate(selectedDrawId)} disabled={!selectedDrawId || !drawnNumbers.length || undoMutation.isPending}><RefreshCw size={17} /> Desfazer</button>
            </div>
            <div className="draw-stats"><div><strong>{drawnNumbers.length}</strong><span>SORTEADOS</span></div><div><strong>{75 - drawnNumbers.length}</strong><span>RESTANTES</span></div><div><strong>{drawCards.length}</strong><span>CARTELAS</span></div></div>
            <div className="inappi-winners-list"><div className="prize-progress-heading"><Trophy size={16} /> POSSÍVEIS GANHADORES</div>{winners.length ? winners.map((card) => <div key={card.id}><Crown size={15} />{participants.find((person) => person.id === card.participant_id)?.full_name ?? "Participante"}</div>) : <p>Nenhuma cartela completou a regra ainda.</p>}</div>
            {notice && <p className="notice" role="status">{notice}</p>}
          </div>

          <aside className="panel called-panel">
            <div className="panel-heading compact"><h3><ClipboardList size={18} /> Histórico do sorteio</h3><span>{drawnNumbers.length}/75</span></div>
            <div className="called-grid">{drawnNumbers.length ? [...drawnNumbers].reverse().map((number, index) => <div className={index === 0 ? "called-number newest" : "called-number"} key={number}><small>{BINGO_COLUMNS[Math.floor((number - 1) / 15)]?.letter}</small>{number}</div>) : <div className="called-empty"><Dices size={30} /><p>Os números sorteados vão aparecer aqui.</p></div>}</div>

            <form className="inappi-room-form" onSubmit={submitDraw}>
              <div className="inappi-room-heading"><Settings2 size={17} /><b>{editingDrawId ? "EDITAR SORTEIO" : "CRIAR NOVO SORTEIO"}</b></div>
              <label>Nome do sorteio<input value={roomTitle} onChange={(event) => setRoomTitle(event.target.value)} placeholder="Ex.: Bingo de Natal" minLength={2} maxLength={120} required /></label>
              <label>Prêmio<input value={prizeTitle} onChange={(event) => setPrizeTitle(event.target.value)} placeholder="Ex.: Chapinha" minLength={2} maxLength={160} required /></label>
              <label>Regra para ganhar<select value={rule} onChange={(event) => setRule(asRule(event.target.value))}><option value="horizontal">Completar uma linha horizontal</option><option value="vertical">Completar uma coluna vertical</option><option value="full">Completar a cartela inteira</option></select></label>
              <label>Situação<select value={drawStatus} onChange={(event) => setDrawStatus(event.target.value === "active" ? "active" : "inactive")}><option value="active">Ativo — recebe participantes</option><option value="inactive">Inativo — não recebe participantes</option></select></label>
              <label className="inappi-multi-toggle"><input type="checkbox" checked={multipleWinners} onChange={(event) => { setMultipleWinners(event.target.checked); if (event.target.checked) setWinnerLimit("2"); }} /> Permitir mais de um ganhador para este prêmio</label>
              {multipleWinners && <label>Quantidade de prêmios/ganhadores<input type="number" min="2" max="100" value={winnerLimit} onChange={(event) => setWinnerLimit(event.target.value)} /></label>}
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
              {participants.length ? participants.map((person) => <article key={person.id}><strong>{person.full_name}</strong><small>Telefone: {person.phone}</small><small>{person.address}</small><em>{person.is_minor ? "Menor de idade • autorização do responsável registrada" : "Cadastro com consentimento registrado"}</em></article>) : <p>Nenhum cadastro realizado ainda.</p>}
            </div>
            <div className="inappi-admin-summary"><div><Users size={15} /><span>{participants.length} cadastros</span></div><div><Ticket size={15} /><span>{drawCards.length} cartelas neste sorteio</span></div><div><ShieldCheck size={15} /><span>Acesso protegido por senha</span></div></div>
          </aside>
        </section>
      )}

      <section className="bottom-strip"><div><Users size={17} /><span><strong>{drawCards.length} cartelas</strong><small>{selectedDraw ? `em ${selectedDraw.title}` : "nos sorteios INAPPI"}</small></span></div><div><Sparkles size={17} /><span><strong>Boa sorte!</strong><small>Uma iniciativa INAPPI</small></span></div><div className="footer-mark"><Crown size={17} /> INSTITUTO INAPPI</div></section>

      {celebration.length > 0 && selectedDraw && (
        <div className="victory-overlay" role="dialog" aria-modal="true" aria-label="Prêmio conquistado">
          <div className="victory-card"><div className="victory-trophy"><Trophy size={42} /></div><div className="victory-kicker">TEMOS {celebration.length > 1 ? "GANHADORES" : "UM GANHADOR"}!</div><h2>{selectedDraw.prize_title}</h2><p className="victory-prize">Regra: {ruleLabel(asRule(selectedDraw.winning_rule)).toLowerCase()}</p><div className="victory-winner">{celebration.join(" • ")}</div><p className="victory-congrats">Parabéns! O INAPPI agradece sua participação.</p><button className="primary-btn" onClick={() => setCelebration([])}>Continuar bingo <Sparkles size={17} /></button></div>
        </div>
      )}
      <footer>BINGO INAPPI <span>•</span> SOLIDARIEDADE QUE TRANSFORMA</footer>
    </main>
  );
}
