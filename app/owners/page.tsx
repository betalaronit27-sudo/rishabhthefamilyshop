"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { checkStoredAuth } from "../../src/components/SecurityProvider";

export default function OwnersRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace(checkStoredAuth() ? "/owners/workspace" : "/owners/login");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-background text-brand-primary">
      Redirecting to owner workspace...
    </div>
  );
}
