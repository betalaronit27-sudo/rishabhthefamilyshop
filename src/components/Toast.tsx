"use client";

export default function Toast({ message, isError = false }: { message: string; isError?: boolean }) {
  return (
    <div className={`toast show ${isError ? 'bg-red-600' : 'bg-brand-primary'}`}>
      <span>{message}</span>
    </div>
  );
}
