"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";

const AUTH_KEY = "ownerAuth";
const AUTH_TIME_KEY = "ownerAuthTime";
const SESSION_DURATION_MS = 30 * 60 * 1000;

const hasWindow = () => typeof window !== "undefined";

export function saveAuth() {
  if (!hasWindow()) {
    return;
  }

  localStorage.setItem(AUTH_KEY, "true");
  localStorage.setItem(AUTH_TIME_KEY, Date.now().toString());
}

export function clearAuth() {
  if (!hasWindow()) {
    return;
  }

  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(AUTH_TIME_KEY);
}

export function checkStoredAuth() {
  if (!hasWindow()) {
    return false;
  }

  const auth = localStorage.getItem(AUTH_KEY);
  const authTime = localStorage.getItem(AUTH_TIME_KEY);

  if (!auth || !authTime) {
    return false;
  }

  const authenticatedAt = Number.parseInt(authTime, 10);

  if (Number.isNaN(authenticatedAt) || Date.now() - authenticatedAt > SESSION_DURATION_MS) {
    clearAuth();
    return false;
  }

  return true;
}

export default function SecurityProvider({ children }: { children: ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    const preventContextMenu = (event: MouseEvent) => event.preventDefault();
    const openOwnerArea = async (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        event.stopPropagation();
        await fetch("/api/owners/entry", { method: "POST" });
        router.push("/owners/login");
      }
    };

    document.addEventListener("contextmenu", preventContextMenu);
    document.addEventListener("keydown", openOwnerArea, { capture: true });

    return () => {
      document.removeEventListener("contextmenu", preventContextMenu);
      document.removeEventListener("keydown", openOwnerArea, { capture: true });
    };
  }, [router]);

  return <>{children}</>;
}
