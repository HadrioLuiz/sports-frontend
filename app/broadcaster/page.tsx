
"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  LiveKitRoom,
  useTracks,
  useChat,
  useConnectionState,
  VideoTrack,
} from "@livekit/components-react";
import { ConnectionState, Track } from "livekit-client";
import { getToken, apiFetch } from "@/lib/api";
import { useLiveState } from "@/hooks/useLiveState";
import { SPORT_DISPLAY, formatTimer } from "@/lib/sportDisplay";
import LiveOverlay from "@/components/LiveOverlay";
import "@livekit/components-styles";

interface TokenResponse {
  token: string;
  url: string;
  room_slug: string;
}

export default function BroadcasterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
          <p className="text-zinc-500 text-sm">Carregando...</p>
        </div>
      }
    >
      <BroadcasterPageContent />
    </Suspense>
  );
}

function BroadcasterPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const roomId = searchParams.get("room_id");

  const [tokenData, setTokenData] = useState<TokenResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const jwt = getToken();

    if (!jwt) {
      router.push("/login");
      return;
    }

    if (!roomId) {
      queueMicrotask(() => setError("room_id não informado na URL"));
      return;
    }

    fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/token/broadcaster?room_id=${roomId}`,
      {
        headers: {
          Authorization: `Bearer ${jwt}`,
        },
      },
    )
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.detail || "Falha ao buscar token");
        }

        return res.json();
      })
      .then((data: TokenResponse) => {
        queueMicrotask(() => setTokenData(data));
      })
      .catch((err) => {
        console.error("Erro ao obter token:", err);

        queueMicrotask(() => {
          setError(
            err.message ||
              "Não foi possível conectar ao servidor de sinalização.",
          );
        });
      });
  }, [roomId, router]);

  if (error) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <p className="text-red-400 text-sm">{error}</p>
      </div>
    );
  }

  if (!tokenData) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <p className="text-zinc-500 text-sm">Conectando...</p>
      </div>
    );
  }

  return (
    <LiveKitRoom
      token={tokenData.token}
      serverUrl={tokenData.url}
      connect={true}
      video={false}
      audio={false}
      data-lk-theme="default"
      style={{ height: "100vh" }}
    >
      <BroadcasterView
        roomSlug={tokenData.room_slug}
        roomId={Number(roomId)}
      />
    </LiveKitRoom>
  );
}

function BroadcasterView({
  roomSlug,
  roomId,
}: {
  roomSlug: string;
  roomId: number;
}) {
  const router = useRouter();
  const connectionState = useConnectionState();
  const isConnected = connectionState === ConnectionState.Connected;

  const [showAllCameras, setShowAllCameras] = useState(true);

  // Câmera preparada para entrar no ar.
  // A seleção não altera o Program.
  const [previewIdentity, setPreviewIdentity] = useState<string | null>(null);

  const [inputMessage, setInputMessage] = useState("");
  const [closing, setClosing] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [generatingInvite, setGeneratingInvite] = useState(false);

  const cameraTracks = useTracks([Track.Source.Camera]);
  const { chatMessages, send: sendChatMessage } = useChat();

  const {
    liveState,
    loading: liveLoading,
    timerSeconds,
    applyAndBroadcast,
  } = useLiveState(roomSlug);

  const sportDisplay = liveState
    ? SPORT_DISPLAY[liveState.sports_profile]
    : null;

  /*
   * Valores atuais vindos do liveState.
   */
  const teamAName = liveState?.team_a_name ?? "";
  const teamBName = liveState?.team_b_name ?? "";
  const timerMode = liveState?.timer_mode ?? "up";
  const timerDuration = liveState?.timer_duration_seconds ?? 600;

  /*
   * Estados locais usados somente durante a edição.
   */
  const [editTeamAName, setEditTeamAName] = useState("");
  const [editTeamBName, setEditTeamBName] = useState("");

  const [editTimerMode, setEditTimerMode] = useState<"up" | "down">("up");
  const [editTimerDuration, setEditTimerDuration] = useState(600);

  const [editingNames, setEditingNames] = useState(false);
  const [editingTimer, setEditingTimer] = useState(false);

  /*
   * PROGRAM:
   * Câmera atualmente transmitida para os espectadores.
   */
  const selectedIdentity = liveState?.active_camera_identity ?? null;

  const selectedTrack = cameraTracks.find(
    (t) => t.participant.identity === selectedIdentity,
  );

  /*
   * PREVIEW:
   * Câmera escolhida pelo operador.
   *
   * Caso nenhuma câmera tenha sido escolhida,
   * utiliza a câmera que está atualmente no Program.
   */
  const currentPreviewIdentity = previewIdentity ?? selectedIdentity;

  const previewTrack = cameraTracks.find(
    (t) => t.participant.identity === currentPreviewIdentity,
  );

  /*
   * Atualiza a câmera que será transmitida.
   * Esta função só deve ser chamada ao confirmar TAKE ou CUT.
   */
  const selectCamera = useCallback(
    async (identity: string | null) => {
      try {
        const updated = await apiFetch(`/rooms/${roomId}/live/camera`, {
          method: "POST",
          body: JSON.stringify({
            active_camera_identity: identity,
          }),
        });

        applyAndBroadcast(updated);
      } catch (err) {
        alert(
          err instanceof Error
            ? err.message
            : "Erro ao trocar câmera",
        );
      }
    },
    [roomId, applyAndBroadcast],
  );

  /*
   * TAKE:
   * Coloca a câmera do Preview no Program.
   */
  const handleTake = useCallback(async () => {
    if (!currentPreviewIdentity) return;

    if (currentPreviewIdentity === selectedIdentity) return;

    await selectCamera(currentPreviewIdentity);
  }, [currentPreviewIdentity, selectedIdentity, selectCamera]);

  /*
   * CUT:
   * Corte imediato para a câmera selecionada no Preview.
   *
   * Nesta primeira versão, TAKE e CUT possuem o mesmo
   * comportamento porque ainda não existem transições.
   */
  const handleCut = useCallback(async () => {
    if (!currentPreviewIdentity) return;

    if (currentPreviewIdentity === selectedIdentity) return;

    await selectCamera(currentPreviewIdentity);
  }, [currentPreviewIdentity, selectedIdentity, selectCamera]);

  const sendMessageHandler = () => {
    if (inputMessage.trim()) {
      sendChatMessage(inputMessage.trim());
      setInputMessage("");
    }
  };

  async function handleGenerateInvite() {
    setInviteError(null);
    setGeneratingInvite(true);

    try {
      const invite = await apiFetch(`/rooms/${roomId}/invite`, {
        method: "POST",
      });

      setInviteLink(
        `${window.location.origin}/camera?invite_token=${invite.token}`,
      );
    } catch (err) {
      setInviteError(
        err instanceof Error
          ? err.message
          : "Erro ao gerar convite",
      );
    } finally {
      setGeneratingInvite(false);
    }
  }

  async function handleCloseRoom() {
    const confirmed = window.confirm(
      "Tem certeza que deseja encerrar a transmissão? Todos os participantes serão desconectados.",
    );

    if (!confirmed) return;

    setClosing(true);

    try {
      await apiFetch(`/rooms/${roomId}/close`, {
        method: "POST",
      });

      router.push("/dashboard");
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao encerrar transmissão",
      );

      setClosing(false);
    }
  }

  async function handleToggleLive() {
    if (!liveState) return;

    try {
      const endpoint = liveState.is_live ? "stop" : "start";

      const updated = await apiFetch(`/rooms/${roomId}/live/${endpoint}`, {
        method: "POST",
      });

      applyAndBroadcast(updated);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao atualizar transmissão",
      );
    }
  }

  async function adjustScore(team: "a" | "b", delta: number) {
    if (!liveState) return;

    const field = team === "a" ? "team_a_score" : "team_b_score";

    const current =
      team === "a"
        ? liveState.team_a_score
        : liveState.team_b_score;

    try {
      const updated = await apiFetch(`/rooms/${roomId}/score`, {
        method: "PATCH",
        body: JSON.stringify({
          [field]: current + delta,
        }),
      });

      applyAndBroadcast(updated);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao atualizar placar",
      );
    }
  }

  async function adjustPeriodScore(team: "a" | "b", delta: number) {
    if (!liveState) return;

    const field =
      team === "a"
        ? "team_a_period_score"
        : "team_b_period_score";

    const current =
      team === "a"
        ? liveState.team_a_period_score
        : liveState.team_b_period_score;

    try {
      const updated = await apiFetch(`/rooms/${roomId}/score`, {
        method: "PATCH",
        body: JSON.stringify({
          [field]: current + delta,
        }),
      });

      applyAndBroadcast(updated);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao atualizar placar do set",
      );
    }
  }

  /*
   * Edição dos nomes dos times.
   */
  function startEditingNames() {
    if (editingNames) return;

    setEditTeamAName(teamAName);
    setEditTeamBName(teamBName);
    setEditingNames(true);
  }

  async function handleSaveNames() {
    if (!liveState) return;

    try {
      const updated = await apiFetch(`/rooms/${roomId}/score`, {
        method: "PATCH",
        body: JSON.stringify({
          team_a_name: editTeamAName,
          team_b_name: editTeamBName,
        }),
      });

      applyAndBroadcast(updated);
      setEditingNames(false);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao atualizar nomes",
      );
    }
  }

  async function handleAdvancePeriod() {
    if (!liveState || !sportDisplay) return;

    const confirmed = window.confirm(
      `Avançar para o próximo ${sportDisplay.periodLabel.toLowerCase()}?`,
    );

    if (!confirmed) return;

    try {
      const updated = await apiFetch(`/rooms/${roomId}/advance-period`, {
        method: "POST",
      });

      applyAndBroadcast(updated);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao avançar período",
      );
    }
  }

  async function handleTimerStart() {
    try {
      const updated = await apiFetch(`/rooms/${roomId}/timer/start`, {
        method: "POST",
      });

      applyAndBroadcast(updated);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao iniciar cronômetro",
      );
    }
  }

  async function handleTimerPause() {
    try {
      const updated = await apiFetch(`/rooms/${roomId}/timer/pause`, {
        method: "POST",
      });

      applyAndBroadcast(updated);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao pausar cronômetro",
      );
    }
  }

  async function handleTimerReset() {
    const confirmed = window.confirm("Zerar o cronômetro?");

    if (!confirmed) return;

    try {
      const updated = await apiFetch(`/rooms/${roomId}/timer/reset`, {
        method: "POST",
      });

      applyAndBroadcast(updated);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao zerar cronômetro",
      );
    }
  }

  function startEditingTimer() {
    if (editingTimer) return;

    setEditTimerMode(timerMode);
    setEditTimerDuration(timerDuration);
    setEditingTimer(true);
  }

  async function handleSaveTimerConfig() {
    try {
      const updated = await apiFetch(`/rooms/${roomId}/timer/config`, {
        method: "PATCH",
        body: JSON.stringify({
          timer_mode: editTimerMode,
          timer_duration_seconds:
            editTimerMode === "down"
              ? editTimerDuration
              : null,
        }),
      });

      applyAndBroadcast(updated);
      setEditingTimer(false);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Erro ao configurar cronômetro",
      );
    }
  }

  return (
    <div className="min-h-screen bg-black text-white p-6">
      {/* CABEÇALHO */}
      <header className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">🎬 SportsCast</h1>
          <p className="text-sm text-zinc-400">
            Master Control / Broadcaster
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`w-3 h-3 rounded-full ${
              isConnected ? "bg-green-500" : "bg-red-500"
            }`}
          />

          <span className="text-sm">
            {isConnected ? "Conectado" : "Desconectado"}
          </span>

          <button
            onClick={handleCloseRoom}
            disabled={closing}
            className="bg-red-600 hover:bg-red-700 disabled:bg-zinc-700 px-4 py-2 rounded-lg text-sm font-semibold"
          >
            {closing ? "Encerrando..." : "Encerrar transmissão"}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ÁREA PRINCIPAL */}
        <div className="lg:col-span-2 space-y-4">

          {/* PREVIEW E PROGRAM */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">

            {/* MONITOR PREVIEW */}
            <div className="bg-zinc-900 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between p-3 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-yellow-400" />
                  <h3 className="font-bold text-sm">PREVIEW</h3>
                </div>

                <span className="text-xs text-yellow-400 font-bold">
                  PRÓXIMA CÂMERA
                </span>
              </div>

              <div className="aspect-video relative bg-black">
                {previewTrack ? (
                  <>
                    <VideoTrack
                      trackRef={previewTrack}
                      className="w-full h-full object-cover"
                    />

                    <div className="absolute bottom-2 left-2 bg-black/70 rounded px-2 py-1 text-xs">
                      {previewTrack.participant.name ||
                        previewTrack.participant.identity}
                    </div>

                    <div className="absolute top-2 left-2 bg-yellow-500 text-black px-2 py-1 rounded text-xs font-bold">
                      PREVIEW
                    </div>
                  </>
                ) : (
                  <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
                    <div className="text-center">
                      <p className="text-3xl mb-2">📺</p>
                      <p>Nenhuma câmera disponível</p>
                      <p className="text-xs mt-1">
                        Selecione uma câmera no Multiview
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3">
                <button
                  onClick={handleTake}
                  disabled={
                    !previewTrack ||
                    currentPreviewIdentity === selectedIdentity
                  }
                  className="w-full bg-green-600 hover:bg-green-700 disabled:bg-zinc-700 disabled:text-zinc-500 py-3 rounded-lg font-bold text-sm transition-colors"
                >
                  ▶ TAKE — COLOCAR NO AR
                </button>
              </div>
            </div>

            {/* MONITOR PROGRAM */}
            <div className="bg-zinc-900 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between p-3 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <h3 className="font-bold text-sm">PROGRAM</h3>
                </div>

                <span className="text-xs text-red-400 font-bold">
                  AO VIVO
                </span>
              </div>

              <div className="aspect-video relative bg-black">
                {selectedTrack ? (
                  <>
                    <VideoTrack
                      trackRef={selectedTrack}
                      className="w-full h-full object-cover"
                    />

                    {liveState && (
                      <LiveOverlay
                        liveState={liveState}
                        timerSeconds={timerSeconds}
                      />
                    )}

                    <div className="absolute bottom-2 left-2 bg-black/70 rounded px-2 py-1 text-xs">
                      {selectedTrack.participant.name ||
                        selectedTrack.participant.identity}
                    </div>

                    <div className="absolute top-2 left-2 bg-red-600 px-2 py-1 rounded text-xs font-bold">
                      ON AIR
                    </div>
                  </>
                ) : (
                  <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
                    <div className="text-center">
                      <p className="text-3xl mb-2">📡</p>
                      <p>Aguardando câmera no ar...</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3">
                <button
                  onClick={handleCut}
                  disabled={
                    !previewTrack ||
                    currentPreviewIdentity === selectedIdentity
                  }
                  className="w-full bg-red-600 hover:bg-red-700 disabled:bg-zinc-700 disabled:text-zinc-500 py-3 rounded-lg font-bold text-sm transition-colors"
                >
                  CUT — CORTE IMEDIATO
                </button>
              </div>
            </div>
          </div>

          {/* MULTIVIEW */}
          <div className="bg-zinc-900 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold">
                  🎥 MULTIVIEW — CÂMERAS
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Selecione uma câmera para preparar no Preview.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">
                  {cameraTracks.length} câmeras ativas
                </span>

                <button
                  onClick={() => setShowAllCameras(!showAllCameras)}
                  className="text-xs bg-zinc-800 hover:bg-zinc-700 px-2 py-1 rounded"
                >
                  {showAllCameras ? "Ocultar" : "Mostrar todas"}
                </button>
              </div>
            </div>

            {showAllCameras && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {cameraTracks.length === 0 ? (
                  <div className="col-span-full text-center text-zinc-500 text-sm py-4">
                    Nenhuma câmera conectada ainda
                  </div>
                ) : (
                  cameraTracks.map((track) => {
                    const identity = track.participant.identity;
                    const isProgram = selectedIdentity === identity;
                    const isPreview = currentPreviewIdentity === identity;

                    return (
                      <button
                        type="button"
                        key={identity}
                        onClick={() => setPreviewIdentity(identity)}
                        className={`relative text-left rounded-lg overflow-hidden transition-all ${
                          isPreview
                            ? "ring-2 ring-yellow-400 ring-offset-2 ring-offset-black"
                            : "hover:ring-1 hover:ring-zinc-500"
                        }`}
                      >
                        <VideoTrack
                          trackRef={track}
                          className="w-full aspect-video object-cover"
                        />

                        <div className="absolute bottom-0 left-0 right-0 bg-linear-to-t from-black/90 to-transparent p-2">
                          <p className="text-xs font-medium truncate">
                            {track.participant.name ||
                              track.participant.identity}
                          </p>
                        </div>

                        {isProgram && (
                          <div className="absolute top-2 left-2 bg-red-600 px-2 py-1 rounded text-[10px] font-bold">
                            PROGRAM
                          </div>
                        )}

                        {isPreview && (
                          <div className="absolute top-2 right-2 bg-yellow-500 text-black px-2 py-1 rounded text-[10px] font-bold">
                            PREVIEW
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* PAINEL LATERAL */}
        <div className="space-y-4">

          {/* PLACAR E CRONÔMETRO */}
          <div className="bg-zinc-900 rounded-xl p-4">
            <h2 className="text-lg font-bold mb-3">
              🏆 Placar e Cronômetro
            </h2>

            {liveLoading || !liveState || !sportDisplay ? (
              <p className="text-xs text-zinc-500">
                Carregando controles...
              </p>
            ) : (
              <div className="space-y-4">

                {/* STATUS DA TRANSMISSÃO */}
                <button
                  onClick={handleToggleLive}
                  className={`w-full py-2 rounded-lg text-sm font-semibold ${
                    liveState.is_live
                      ? "bg-yellow-600 hover:bg-yellow-700"
                      : "bg-green-600 hover:bg-green-700"
                  }`}
                >
                  {liveState.is_live
                    ? "⏸ Pausar transmissão"
                    : "▶ Iniciar transmissão"}
                </button>

                {/* NOMES DOS TIMES */}
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      value={editingNames ? editTeamAName : teamAName}
                      onFocus={startEditingNames}
                      onChange={(e) => {
                        if (!editingNames) {
                          startEditingNames();
                        }

                        setEditTeamAName(e.target.value);
                      }}
                      className="flex-1 min-w-0 bg-zinc-800 rounded px-2 py-1 text-sm"
                      placeholder="Nome Time A"
                    />

                    <input
                      value={editingNames ? editTeamBName : teamBName}
                      onFocus={startEditingNames}
                      onChange={(e) => {
                        if (!editingNames) {
                          startEditingNames();
                        }

                        setEditTeamBName(e.target.value);
                      }}
                      className="flex-1 min-w-0 bg-zinc-800 rounded px-2 py-1 text-sm"
                      placeholder="Nome Time B"
                    />
                  </div>

                  <button
                    onClick={() => {
                      if (!editingNames) {
                        startEditingNames();
                        return;
                      }

                      handleSaveNames();
                    }}
                    className="w-full bg-zinc-700 hover:bg-zinc-600 py-1 rounded text-xs"
                  >
                    {editingNames ? "Salvar nomes" : "Editar nomes"}
                  </button>
                </div>

                {/* PLACAR */}
                {sportDisplay.showScore && (
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => adjustScore("a", -1)}
                        className="bg-zinc-800 hover:bg-zinc-700 w-7 h-7 rounded"
                      >
                        -
                      </button>

                      <span className="font-bold w-6 text-center">
                        {liveState.team_a_score}
                      </span>

                      <button
                        onClick={() => adjustScore("a", 1)}
                        className="bg-zinc-800 hover:bg-zinc-700 w-7 h-7 rounded"
                      >
                        +
                      </button>
                    </div>

                    <span className="text-zinc-500">x</span>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => adjustScore("b", -1)}
                        className="bg-zinc-800 hover:bg-zinc-700 w-7 h-7 rounded"
                      >
                        -
                      </button>

                      <span className="font-bold w-6 text-center">
                        {liveState.team_b_score}
                      </span>

                      <button
                        onClick={() => adjustScore("b", 1)}
                        className="bg-zinc-800 hover:bg-zinc-700 w-7 h-7 rounded"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}

                {/* PONTUAÇÃO DO SET - VÔLEI */}
                {liveState.sports_profile === "volleyball" && (
                  <div>
                    <p className="text-xs text-zinc-500 mb-1">
                      Pontos do set atual
                    </p>

                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => adjustPeriodScore("a", -1)}
                          className="bg-zinc-800 hover:bg-zinc-700 w-7 h-7 rounded"
                        >
                          -
                        </button>

                        <span className="font-bold w-6 text-center">
                          {liveState.team_a_period_score}
                        </span>

                        <button
                          onClick={() => adjustPeriodScore("a", 1)}
                          className="bg-zinc-800 hover:bg-zinc-700 w-7 h-7 rounded"
                        >
                          +
                        </button>
                      </div>

                      <span className="text-zinc-500">x</span>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => adjustPeriodScore("b", -1)}
                          className="bg-zinc-800 hover:bg-zinc-700 w-7 h-7 rounded"
                        >
                          -
                        </button>

                        <span className="font-bold w-6 text-center">
                          {liveState.team_b_period_score}
                        </span>

                        <button
                          onClick={() => adjustPeriodScore("b", 1)}
                          className="bg-zinc-800 hover:bg-zinc-700 w-7 h-7 rounded"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* AVANÇAR PERÍODO */}
                <button
                  onClick={handleAdvancePeriod}
                  className="w-full bg-purple-600 hover:bg-purple-700 py-2 rounded-lg text-sm font-semibold"
                >
                  {sportDisplay.periodLabel} {liveState.current_period} →
                  Avançar
                </button>

                {/* CRONÔMETRO */}
                {sportDisplay.timerEnabled && (
                  <div className="border-t border-zinc-800 pt-3 space-y-2">
                    <p className="text-center font-mono text-xl">
                      {formatTimer(timerSeconds)}
                    </p>

                    <div className="flex gap-2">
                      {!liveState.timer_running ? (
                        <button
                          onClick={handleTimerStart}
                          className="flex-1 bg-green-600 hover:bg-green-700 py-1 rounded text-xs"
                        >
                          Iniciar
                        </button>
                      ) : (
                        <button
                          onClick={handleTimerPause}
                          className="flex-1 bg-yellow-600 hover:bg-yellow-700 py-1 rounded text-xs"
                        >
                          Pausar
                        </button>
                      )}

                      <button
                        onClick={handleTimerReset}
                        className="flex-1 bg-zinc-700 hover:bg-zinc-600 py-1 rounded text-xs"
                      >
                        Zerar
                      </button>
                    </div>

                    {/* CONFIGURAÇÃO DO CRONÔMETRO */}
                    {!liveState.timer_running && (
                      <div className="flex items-center gap-2 text-xs">
                        <select
                          value={editingTimer ? editTimerMode : timerMode}
                          onFocus={startEditingTimer}
                          onChange={(e) => {
                            if (!editingTimer) {
                              startEditingTimer();
                            }

                            setEditTimerMode(
                              e.target.value as "up" | "down",
                            );
                          }}
                          className="bg-zinc-800 rounded px-2 py-1"
                        >
                          <option value="up">Progressivo</option>
                          <option value="down">Regressivo</option>
                        </select>

                        {(editingTimer ? editTimerMode : timerMode) ===
                          "down" && (
                          <input
                            type="number"
                            min="1"
                            value={
                              editingTimer
                                ? editTimerDuration
                                : timerDuration
                            }
                            onFocus={startEditingTimer}
                            onChange={(e) => {
                              if (!editingTimer) {
                                startEditingTimer();
                              }

                              setEditTimerDuration(
                                Number(e.target.value),
                              );
                            }}
                            className="bg-zinc-800 rounded px-2 py-1 w-20"
                            placeholder="segundos"
                          />
                        )}

                        <button
                          onClick={() => {
                            if (!editingTimer) {
                              startEditingTimer();
                              return;
                            }

                            handleSaveTimerConfig();
                          }}
                          className="bg-zinc-700 hover:bg-zinc-600 px-2 py-1 rounded"
                        >
                          {editingTimer ? "Salvar" : "Editar"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CONVITE DE CÂMERA */}
          <div className="bg-zinc-900 rounded-xl p-4">
            <h2 className="text-lg font-bold mb-3">
              🔗 Convite de Câmera
            </h2>

            <button
              onClick={handleGenerateInvite}
              disabled={generatingInvite}
              className="w-full bg-neutral-700 hover:bg-neutral-600 disabled:opacity-50 py-2 rounded-lg text-sm font-semibold"
            >
              {generatingInvite
                ? "Gerando..."
                : "Gerar link de convite"}
            </button>

            {inviteError && (
              <p className="text-xs text-red-400 mt-2">
                {inviteError}
              </p>
            )}

            {inviteLink && (
              <div className="mt-3 rounded-lg bg-zinc-800 p-3">
                <p className="break-all text-xs text-zinc-300">
                  {inviteLink}
                </p>

                <button
                  onClick={() => {
                    navigator.clipboard.writeText(inviteLink);
                  }}
                  className="mt-2 text-xs text-blue-400 hover:text-blue-300"
                >
                  Copiar link
                </button>
              </div>
            )}
          </div>

          {/* LISTA DE CÂMERAS */}
          <div className="bg-zinc-900 rounded-xl p-4">
            <h2 className="text-lg font-bold mb-3">
              🎥 Câmeras
            </h2>

            <div className="space-y-1 max-h-40 overflow-y-auto">
              {cameraTracks.length === 0 ? (
                <div className="text-zinc-500 text-center text-sm py-2">
                  Nenhuma câmera
                </div>
              ) : (
                cameraTracks.map((track) => {
                  const identity = track.participant.identity;
                  const isProgram = selectedIdentity === identity;
                  const isPreview = currentPreviewIdentity === identity;

                  return (
                    <button
                      type="button"
                      key={identity}
                      onClick={() => setPreviewIdentity(identity)}
                      className={`w-full flex items-center justify-between p-2 rounded text-left transition-all ${
                        isPreview
                          ? "bg-yellow-950/50 ring-1 ring-yellow-500"
                          : "hover:bg-zinc-800"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 shrink-0 rounded-full bg-green-500" />

                        <span className="text-xs truncate">
                          {track.participant.name ||
                            track.participant.identity}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {isProgram && (
                          <span className="text-[9px] bg-red-600 px-1.5 py-1 rounded font-bold">
                            PGM
                          </span>
                        )}

                        {isPreview && (
                          <span className="text-[9px] bg-yellow-500 text-black px-1.5 py-1 rounded font-bold">
                            PVW
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* CHAT */}
          <div className="bg-zinc-900 rounded-xl p-4">
            <h2 className="text-lg font-bold mb-3">
              💬 Chat
            </h2>

            <div className="h-64 overflow-y-auto space-y-2 mb-3 text-sm">
              {chatMessages.length === 0 ? (
                <div className="text-zinc-500 text-center py-4">
                  Nenhuma mensagem
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="border-b border-zinc-800 pb-1"
                  >
                    <span className="font-semibold text-blue-400">
                      {msg.from?.name ?? "Desconhecido"}:
                    </span>

                    <span className="ml-2 text-zinc-300">
                      {msg.message}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" && sendMessageHandler()
                }
                placeholder="Digite uma mensagem..."
                className="flex-1 min-w-0 bg-zinc-800 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-blue-500"
                disabled={!isConnected}
              />

              <button
                onClick={sendMessageHandler}
                disabled={!isConnected || !inputMessage.trim()}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 px-4 py-2 rounded-lg text-sm font-semibold"
              >
                Enviar
              </button>
            </div>
          </div>

          {/* INFORMAÇÕES */}
          <div className="bg-zinc-900 rounded-xl p-4 text-xs text-zinc-400">
            <p>
              Sala:{" "}
              <span className="text-white font-mono">
                {roomSlug}
              </span>
            </p>

            <p>
              Status:{" "}
              <span
                className={
                  isConnected
                    ? "text-green-400"
                    : "text-red-400"
                }
              >
                {isConnected ? "Online" : "Offline"}
              </span>
            </p>

            <p>
              Câmeras:{" "}
              <span className="text-white">
                {cameraTracks.length} ativas
              </span>
            </p>

            <p>
              Preview:{" "}
              <span className="text-yellow-400">
                {previewTrack
                  ? previewTrack.participant.name ||
                    previewTrack.participant.identity
                  : "Nenhuma"}
              </span>
            </p>

            <p>
              Program:{" "}
              <span className="text-red-400">
                {selectedTrack
                  ? selectedTrack.participant.name ||
                    selectedTrack.participant.identity
                  : "Nenhuma"}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}