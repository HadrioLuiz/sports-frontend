"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getToken, getUser } from "@/lib/api";

type Room = {
  id: number;
  slug: string;
  status: string;
};

export default function DashboardPage() {
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [slug, setSlug] = useState("");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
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
        body: JSON.stringify({ slug }),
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
      setInviteLink(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao encerrar transmissão");
    }
  }

  async function handleGenerateInvite() {
    if (!room) return;
    try {
      const invite = await apiFetch(`/rooms/${room.id}/invite`, { method: "POST" });
      setInviteLink(`${window.location.origin}/camera?invite_token=${invite.token}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar convite");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <p className="text-sm text-zinc-500">Carregando...</p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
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
          <button type="submit" className="w-full rounded bg-blue-600 py-2 text-white">
            Criar
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-black text-white">
      <h1 className="text-xl font-semibold">Sala: {room.slug}</h1>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button
        onClick={() => router.push(`/broadcaster?room_id=${room.id}`)}
        className="rounded bg-green-600 px-4 py-2"
      >
        Ir para transmissão
      </button>
      <button onClick={handleGenerateInvite} className="rounded bg-neutral-700 px-4 py-2">
        Gerar link de convite para câmera
      </button>
      {inviteLink && (
        <p className="max-w-md break-all rounded bg-neutral-900 p-3 text-sm text-neutral-300">
          {inviteLink}
        </p>
      )}
      <button
        onClick={handleCloseRoom}
        className="rounded bg-red-600 px-4 py-2 hover:bg-red-700"
      >
        Encerrar transmissão
      </button>
    </div>
  );
}