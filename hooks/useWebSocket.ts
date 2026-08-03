"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { SignalingMessage, OutgoingMessage } from "@/types/signaling";

interface UseWebSocketOptions {
  roomId: string;
  name: string;
  role: "broadcaster" | "viewer" | "camera";
  onMessage?: (data: SignalingMessage) => void;
  onOpen?: () => void;
  onClose?: () => void;
}

declare global {
  interface Window {
    __ws?: WebSocket;
  }
}

export function useWebSocket({
  roomId,
  name,
  role,
  onMessage,
  onOpen,
  onClose,
}: UseWebSocketOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const maxReconnectAttempts = 5;

  const onMessageRef = useRef(onMessage);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onMessageRef.current = onMessage;
    onOpenRef.current = onOpen;
    onCloseRef.current = onClose;
  }, [onMessage, onOpen, onClose]);

  const sendMessage = useCallback((message: OutgoingMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
      return true;
    }
    console.warn("WebSocket is not connected");
    return false;
  }, []);

  const connectRef = useRef<() => void>(() => {});

  const connect = useCallback(() => {
    try {
      const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";
      const ws = new WebSocket(`${WS_URL}/ws/${roomId}`);
      wsRef.current = ws;

      if (typeof window !== "undefined") {
        window.__ws = ws;
      }

      ws.onopen = () => {
        setIsConnected(true);
        reconnectAttempts.current = 0;
        ws.send(JSON.stringify({ name, role }));
        onOpenRef.current?.();
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as SignalingMessage;

          if (data.type === "welcome") {
            setClientId(data.client_id ?? null); // 👈 antes: setClientId(data.client_id)
          }

          onMessageRef.current?.(data);
        } catch (error) {
          console.error("Erro ao processar mensagem:", error);
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        onCloseRef.current?.();

        if (reconnectAttempts.current < maxReconnectAttempts) {
          reconnectAttempts.current += 1;
          reconnectTimeoutRef.current = setTimeout(() => {
            connectRef.current();
          }, 2000);
        }
      };

      ws.onerror = (error) => {
        console.error("Erro no WebSocket:", error);
      };
    } catch (error) {
      console.error("Erro ao criar WebSocket:", error);
    }
  }, [roomId, name, role]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  const getWebSocket = useCallback(() => wsRef.current, []);

  return { isConnected, clientId, sendMessage, getWebSocket };
}
