import { useEffect, useRef, useCallback } from 'react';
import type { WsMessage, WsMessageType } from '../types';

type MessageHandler<T = unknown> = (payload: T) => void;

interface UseWebSocketOptions {
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (error: Event) => void;
  reconnectDelayMs?: number;
  maxReconnectAttempts?: number;
}

/**
 * Connects to the InstruWatch WebSocket server and returns a
 * subscribe function to listen for specific message types.
 *
 * Usage:
 *   const { subscribe, isConnected } = useWebSocket();
 *   useEffect(() => subscribe('tag:update', (payload) => { ... }), []);
 */
export function useWebSocket(options: UseWebSocketOptions = {}) {
  const {
    reconnectDelayMs = 3000,
    maxReconnectAttempts = 10,
  } = options;

  const ws = useRef<WebSocket | null>(null);
  const handlers = useRef<Map<WsMessageType, Set<MessageHandler>>>(new Map());
  const reconnectAttempts = useRef(0);
  const isConnected = useRef(false);
  const pingInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const connect = useCallback(() => {
    const url = import.meta.env.VITE_WS_URL || 'ws://localhost:4000';
    const token = localStorage.getItem('accessToken');
    ws.current = new WebSocket(`${url}/ws?token=${token}`);

    ws.current.onopen = () => {
      isConnected.current = true;
      reconnectAttempts.current = 0;
      options.onOpen?.();

      // Keepalive ping every 30s
      pingInterval.current = setInterval(() => {
        ws.current?.send(JSON.stringify({ type: 'ping' }));
      }, 30_000);
    };

    ws.current.onmessage = (event) => {
      try {
        const msg: WsMessage = JSON.parse(event.data);
        if (msg.type === 'pong') return;
        const typeHandlers = handlers.current.get(msg.type);
        typeHandlers?.forEach((handler) => handler(msg.payload));
      } catch {
        console.warn('[WS] Failed to parse message', event.data);
      }
    };

    ws.current.onclose = () => {
      isConnected.current = false;
      if (pingInterval.current) clearInterval(pingInterval.current);
      options.onClose?.();

      // Exponential backoff reconnect
      if (reconnectAttempts.current < maxReconnectAttempts) {
        const delay = reconnectDelayMs * Math.pow(1.5, reconnectAttempts.current);
        reconnectAttempts.current++;
        setTimeout(connect, delay);
      }
    };

    ws.current.onerror = (error) => {
      options.onError?.(error);
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      ws.current?.close();
      if (pingInterval.current) clearInterval(pingInterval.current);
    };
  }, [connect]);

  /**
   * Subscribe to a specific WebSocket message type.
   * Returns an unsubscribe function — call it in useEffect cleanup.
   */
  const subscribe = useCallback(<T>(type: WsMessageType, handler: MessageHandler<T>) => {
    if (!handlers.current.has(type)) {
      handlers.current.set(type, new Set());
    }
    handlers.current.get(type)!.add(handler as MessageHandler);

    return () => {
      handlers.current.get(type)?.delete(handler as MessageHandler);
    };
  }, []);

  return { subscribe, isConnected: isConnected.current };
}
