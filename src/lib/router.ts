"use client";

import { useEffect, useState } from "react";

export interface RouteInfo {
  path: string;
  parts: string[];
  query: URLSearchParams;
  full: string;
}

function parseHash(): RouteInfo {
  const raw = typeof window === "undefined" ? "" : window.location.hash.replace(/^#/, "");
  const clean = raw || "/";
  const [pathPart, queryPart] = clean.split("?");
  const path = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
  return {
    path,
    parts: path.split("/").filter(Boolean),
    query: new URLSearchParams(queryPart ?? ""),
    full: clean,
  };
}

/** Programmatic navigation via the hash router. */
export function navigate(hash: string, opts: { replace?: boolean } = {}) {
  const target = `#${hash.startsWith("/") ? hash : `/${hash}`}`;
  if (window.location.hash === target) return;
  if (opts.replace) {
    window.history.replaceState(null, "", target);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = target;
  }
}

export function buildPath(path: string, query?: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== "") params.set(k, v);
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Subscribes to hash changes and returns the current route. */
export function useHashRoute(): RouteInfo {
  const [route, setRoute] = useState<RouteInfo>(() => parseHash());

  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}
