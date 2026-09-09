"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getToken, getUser, clearAuth } from "@/lib/api";
import { SPORTS_LIST } from "@/lib/sportDisplay";

type Room = {
  id: number;
  slug: string;
  status: string;
};

export default function DashboardPage() {
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [slug, setSlug] = useState("");
  const [sportsProfile, setSportsProfile] = useState(SPORTS_LIST[0]?.value ?? "soccer");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      router.push("/login");
      return;
    }

    apiFetch("/rooms")
      .then((rooms: (Room & { owner_id: number })[]) => {
        const user = getUser();
        const mine = rooms.find((r) => r.owner_id === user?.id && r.status === "active");
        queueMicrotask(() => {
          if (mine) setRoom(mine);
          setLoading(false);
        });
      })
      .catch((err) => {
        queueMicrotask(() => {
          setError(err instanceof Error ? err.message : "Erro ao carregar suas transmissões");
          setLoading(false);
        });
      });
  }, [router]);

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const newRoom = await apiFetch("/rooms", {
        method: "POST",
        body: JSON.stringify({ slug, sports_profile: sportsProfile }),
      });
      setRoom(newRoom);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar sala");
    }
  }

  async function handleCloseRoom() {
    if (!room) return;
    const confirmed = window.confirm(
      "Tem certeza que deseja encerrar a transmissão? Todos os participantes serão desconectados."
    );
    if (!confirmed) return;

    try {
      await apiFetch(`/rooms/${room.id}/close`, { method: "POST" });
      setRoom(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao encerrar transmissão");
    }
  }

  function handleLogout() {
    clearAuth();
    router.push("/");
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="flex items-center justify-between border-b border-zinc-800 p-4">
        <button
          onClick={() => router.push("/")}
          className="rounded bg-zinc-800 px-4 py-2 text-sm font-semibold hover:bg-zinc-700"
        >
          ← Voltar
        </button>
        <button
          onClick={handleLogout}
          className="rounded bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-700"
        >
          Sair
        </button>
      </header>

      {loading ? (
        <div className="flex min-h-[calc(100vh-73px)] items-center justify-center">
          <p className="text-sm text-zinc-500">Carregando...</p>
        </div>
      ) : !room ? (
        <div className="flex min-h-[calc(100vh-73px)] items-center justify-center">
          <form onSubmit={handleCreateRoom} className="w-full max-w-sm space-y-4 rounded-lg bg-neutral-900 p-8">
            <h1 className="text-xl font-semibold text-white">Criar transmissão</h1>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <input
              placeholder="Nome da sala (ex: final-do-campeonato)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="w-full rounded bg-neutral-800 px-3 py-2 text-white"
              required
            />
            <select
              value={sportsProfile}
              onChange={(e) => setSportsProfile(e.target.value)}
              className="w-full rounded bg-neutral-800 px-3 py-2 text-white"
            >
              {SPORTS_LIST.map((sport) => (
                <option key={sport.value} value={sport.value}>
                  {sport.label}
                </option>
              ))}
            </select>
            <button type="submit" className="w-full rounded bg-blue-600 py-2 text-white">
              Criar
            </button>
          </form>
        </div>
      ) : (
        <div className="flex min-h-[calc(100vh-73px)] flex-col items-center justify-center gap-4">
          <h1 className="text-xl font-semibold">Sala: {room.slug}</h1>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button
            onClick={() => router.push(`/broadcaster?room_id=${room.id}`)}
            className="rounded bg-green-600 px-4 py-2"
          >
            Ir para transmissão
          </button>
          <button
            onClick={handleCloseRoom}
            className="rounded bg-red-600 px-4 py-2 hover:bg-red-700"
          >
            Encerrar transmissão
          </button>
        </div>
      )}
    </div>
  );
}