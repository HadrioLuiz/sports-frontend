"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, getToken } from "@/lib/api";

type Room = {
  id: number;
  slug: string;
  status: string;
  created_at: string;
};

export default function HomePage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setIsLoggedIn(!!getToken()));

    apiFetch("/rooms")
      .then((data: Room[]) => {
        queueMicrotask(() => {
          setRooms(data);
          setLoading(false);
        });
      })
      .catch((err) => {
        queueMicrotask(() => {
          setError(
            err instanceof Error
              ? err.message
              : "Erro ao carregar transmissões",
          );
          setLoading(false);
        });
      });
  }, []);

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="flex items-center justify-between border-b border-zinc-800 p-6">
        <div>
          <h1 className="text-2xl font-bold">🎬 SportsCast</h1>
          <p className="text-sm text-zinc-400">
            Transmissões esportivas ao vivo
          </p>
        </div>
        <div className="flex gap-3">
          {isLoggedIn ? (
            <Link
              href="/dashboard"
              className="rounded bg-green-600 px-4 py-2 text-sm font-semibold hover:bg-green-700"
            >
              Meu painel
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded bg-zinc-800 px-4 py-2 text-sm font-semibold hover:bg-zinc-700"
              >
                Entrar
              </Link>
              <Link
                href="/register"
                className="rounded bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-700"
              >
                Criar conta
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="p-6">
        <h2 className="mb-4 text-lg font-semibold text-zinc-300">
          Transmissões ao vivo
        </h2>

        {loading && <p className="text-sm text-zinc-500">Carregando...</p>}
        {error && <p className="text-sm text-red-400">{error}</p>}

        {!loading && !error && rooms.length === 0 && (
          <p className="text-sm text-zinc-500">
            Nenhuma transmissão ativa no momento.
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <Link
              key={room.id}
              href={`/viewer?room=${encodeURIComponent(room.slug)}`}
              className="rounded-xl bg-zinc-900 p-5 transition-colors hover:bg-zinc-800"
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                <span className="text-xs font-bold text-red-400">AO VIVO</span>
              </div>
              <p className="font-semibold">{room.slug}</p>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}