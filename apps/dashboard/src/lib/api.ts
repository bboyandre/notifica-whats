"use client";

import { useCallback, useEffect, useState } from "react";

/** Chama a API pelo repasse `/api` e leva ao login se a sessão expirar. */
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  // Em uploads, o navegador define o Content-Type.
  const json = body !== undefined && !(body instanceof FormData);
  const response = await fetch(`/api${path}`, {
    method,
    headers: json ? { "Content-Type": "application/json" } : undefined,
    body: json ? JSON.stringify(body) : (body as FormData | undefined),
  }).catch(() => {
    throw new Error("Sem conexão com o servidor.");
  });

  if (response.status === 401) {
    // Recarga completa de propósito: descarta o estado da sessão antiga.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
    throw new Error("Sessão expirada.");
  }
  if (!response.ok) {
    const { message } = await response.json().catch(() => ({}));
    const texto = Array.isArray(message) ? message.join(" · ") : message;
    throw new Error(
      response.status < 500 && texto ? texto : "Erro no servidor.",
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export const mensagemDeErro = (error: unknown) =>
  error instanceof Error ? error.message : "Erro inesperado.";

/** Carrega um recurso e permite recarregá-lo depois de uma alteração. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ data?: T; error?: string }>({});
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    api<T>(path).then(
      (data) => current && setState({ data }),
      (error) => current && setState({ error: mensagemDeErro(error) }),
    );
    return () => {
      current = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}
