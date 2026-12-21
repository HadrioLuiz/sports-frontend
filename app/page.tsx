"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { apiFetch, getToken } from "@/lib/api";

type Room = {
  id: number;
  slug: string;
  status: string;
  created_at: string;
};

function formatRoomTitle(slug: string) {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatCreatedTime(isoDate: string) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "--:--";

  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatChannelNumber(id: number) {
  return `CH ${String(id).padStart(2, "0")}`;
}

function subscribeAuth(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getAuthSnapshot() {
  return Boolean(getToken());
}

function getServerAuthSnapshot() {
  return false;
}

export default function HomePage() {
  const isLoggedIn = useSyncExternalStore(
    subscribeAuth,
    getAuthSnapshot,
    getServerAuthSnapshot,
  );

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    apiFetch("/rooms")
      .then((data: Room[]) => {
        if (!active) return;
        setRooms(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Falha ao sincronizar sinais",
        );
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const [featuredRoom, ...otherRooms] = rooms;

  return (
    <div className="min-h-screen bg-[#0c0d0f] text-[#f2f3f5] antialiased selection:bg-[#e11d48] selection:text-white">
      {/* Barra superior estilo mesa de controle */}
      <header className="border-b border-zinc-800/90 bg-[#0c0d0f]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-sm font-black uppercase tracking-[0.14em] text-white"
            >
              <span className="inline-block h-2.5 w-2.5 bg-[#e11d48]" />
              SPORTSCAST
            </Link>

            <span className="hidden h-4 w-px bg-zinc-800 sm:inline-block" />

            <div className="hidden items-center gap-2 font-mono text-xs text-zinc-400 tabular-nums sm:flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  error
                    ? "bg-amber-500"
                    : loading
                      ? "bg-zinc-500"
                      : "bg-emerald-500"
                }`}
              />
              <span>
                {error
                  ? "FEED OFFLINE"
                  : loading
                    ? "SINCRONIZANDO"
                    : `${rooms.length} ${rooms.length === 1 ? "CANAL ATIVO" : "CANAIS ATIVOS"}`}
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="border border-zinc-700 bg-zinc-900 px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
              >
                Painel
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-300 transition hover:text-white"
                >
                  Entrar
                </Link>
                <Link
                  href="/register"
                  className="bg-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-950 transition hover:bg-zinc-200"
                >
                  Criar conta
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Cabeçalho editorial direto */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2 border-b border-zinc-800 pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              Grade de Transmissão
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Sinais ao vivo
            </h1>
          </div>

          {!loading && !error && (
            <p className="font-mono text-xs text-zinc-400 tabular-nums">
              {rooms.length === 0
                ? "00 TRANSMISSÕES"
                : `${String(rooms.length).padStart(2, "0")} ${
                    rooms.length === 1 ? "TRANSMISSÃO" : "TRANSMISSÕES"
                  }`}
            </p>
          )}
        </div>

        {/* Estado de carregamento */}
        {loading && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 border border-zinc-800 bg-[#121417] lg:grid-cols-12">
              <div className="aspect-video animate-pulse bg-zinc-900 lg:col-span-7" />
              <div className="flex flex-col justify-between p-5 lg:col-span-5">
                <div className="space-y-3">
                  <div className="h-3 w-24 animate-pulse bg-zinc-800" />
                  <div className="h-6 w-3/4 animate-pulse bg-zinc-800" />
                  <div className="h-3 w-1/2 animate-pulse bg-zinc-800/70" />
                </div>
                <div className="mt-8 h-9 w-36 animate-pulse bg-zinc-800" />
              </div>
            </div>
          </div>
        )}

        {/* Estado de erro */}
        {!loading && error && (
          <div className="border border-amber-500/30 bg-amber-950/20 p-5">
            <p className="font-mono text-xs uppercase tracking-wider text-amber-400">
              Erro de conexão com o servidor de salas
            </p>
            <p className="mt-1.5 text-sm text-zinc-300">{error}</p>
          </div>
        )}

        {/* Estado vazio */}
        {!loading && !error && rooms.length === 0 && (
          <div className="border border-zinc-800 bg-[#121417] px-6 py-12">
            <p className="font-mono text-xs uppercase tracking-widest text-zinc-500">
              STANDBY
            </p>
            <p className="mt-2 text-base font-semibold text-zinc-200">
              Nenhuma transmissão no ar agora.
            </p>
            <p className="mt-1 max-w-md text-sm text-zinc-400">
              Quando uma sala iniciar transmissão, o sinal aparecerá nesta grade.
            </p>
          </div>
        )}

        {/* Conteúdo ativo: canal principal + demais canais */}
        {!loading && !error && featuredRoom && (
          <div className="space-y-8">
            {/* Canal principal em destaque (layout assimétrico 7/5) */}
            <Link
              href={`/viewer?room=${encodeURIComponent(featuredRoom.slug)}`}
              className="group grid grid-cols-1 border border-zinc-800 bg-[#121417] transition-colors hover:border-zinc-600 lg:grid-cols-12"
            >
              {/* Monitor 16:9 */}
              <div className="relative flex aspect-video items-center justify-center border-b border-zinc-800 bg-[#08090a] lg:col-span-7 lg:border-b-0 lg:border-r">
                {/* Cantos de enquadramento de câmera */}
                <span className="pointer-events-none absolute left-3 top-3 h-3 w-3 border-l border-t border-zinc-600" />
                <span className="pointer-events-none absolute right-3 top-3 h-3 w-3 border-r border-t border-zinc-600" />
                <span className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 border-b border-l border-zinc-600" />
                <span className="pointer-events-none absolute bottom-3 right-3 h-3 w-3 border-b border-r border-zinc-600" />

                <div className="absolute left-4 top-4 flex items-center gap-2 bg-black/80 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#f43f5e]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#e11d48]" />
                  AO VIVO
                </div>

                <div className="text-center">
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-500">
                    {formatChannelNumber(featuredRoom.id)}
                  </p>
                  <p className="mt-1 font-mono text-sm text-zinc-300">
                    SINAL PRINCIPAL
                  </p>
                </div>
              </div>

              {/* Ficha técnica da transmissão */}
              <div className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between font-mono text-xs text-zinc-400 tabular-nums">
                    <span>{formatChannelNumber(featuredRoom.id)}</span>
                    <span>INÍCIO {formatCreatedTime(featuredRoom.created_at)}</span>
                  </div>

                  <h2 className="mt-3 text-xl font-bold tracking-tight text-white group-hover:text-zinc-200 sm:text-2xl">
                    {formatRoomTitle(featuredRoom.slug)}
                  </h2>

                  <p className="mt-1 font-mono text-xs text-zinc-500">
                    /{featuredRoom.slug}
                  </p>

                  <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-zinc-800/90 pt-4 font-mono text-xs">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Status
                      </dt>
                      <dd className="mt-0.5 uppercase text-emerald-400">
                        {featuredRoom.status || "LIVE"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Sala
                      </dt>
                      <dd className="mt-0.5 text-zinc-200 tabular-nums">
                        #{featuredRoom.id}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-zinc-800/90 pt-4">
                  <span className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                    Abrir player
                  </span>
                  <span className="bg-[#e11d48] px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition group-hover:bg-[#be123c]">
                    Assistir →
                  </span>
                </div>
              </div>
            </Link>

            {/* Demais canais em grade técnica */}
            {otherRooms.length > 0 && (
              <div>
                <h2 className="mb-3 font-mono text-xs uppercase tracking-[0.15em] text-zinc-400">
                  Outros canais ({otherRooms.length})
                </h2>

                <div className="grid grid-cols-1 gap-px border border-zinc-800 bg-zinc-800 sm:grid-cols-2 lg:grid-cols-3">
                  {otherRooms.map((room) => (
                    <Link
                      key={room.id}
                      href={`/viewer?room=${encodeURIComponent(room.slug)}`}
                      className="group flex flex-col justify-between bg-[#121417] p-4 transition-colors hover:bg-[#171a1f]"
                    >
                      <div>
                        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                          <span className="text-zinc-400">
                            {formatChannelNumber(room.id)}
                          </span>
                          <span className="flex items-center gap-1.5 font-bold text-[#f43f5e]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#e11d48]" />
                            LIVE
                          </span>
                        </div>

                        <h3 className="mt-3 truncate text-base font-bold text-white">
                          {formatRoomTitle(room.slug)}
                        </h3>

                        <p className="mt-0.5 truncate font-mono text-xs text-zinc-500">
                          /{room.slug}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-zinc-800/80 pt-3 font-mono text-[11px] text-zinc-400 tabular-nums">
                        <span>{formatCreatedTime(room.created_at)}</span>
                        <span className="font-semibold uppercase text-zinc-200 group-hover:text-white">
                          Entrar →
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}