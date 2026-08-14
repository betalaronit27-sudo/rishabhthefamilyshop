interface OwnerLoginPageProps {
  searchParams?: Promise<{ error?: string }>;
}

function errorMessage(error?: string) {
  if (!error) return "";
  if (error === "password") return "Incorrect password. Please try again.";
  if (error === "rate") return "Too many attempts. Please wait and try again.";
  return "Login could not be completed. Please try again.";
}

export default async function OwnerLoginPage({ searchParams }: OwnerLoginPageProps) {
  const params = await searchParams;
  const error = errorMessage(params?.error);

  return (
    <main className="min-h-screen bg-brand-background text-brand-primary flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-[2rem] border border-gray-200 bg-white p-10 shadow-2xl">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-orbitron uppercase tracking-[0.25em] text-[#1a202c]">Owner Login</h1>
          <p className="mt-3 text-sm text-brand-secondary">Secure access to the owner dashboard.</p>
        </div>
        {error ? (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}
        <form action="/api/owners/login" method="post" className="space-y-6">
          <input type="hidden" name="role" value="owner" />
          <label className="block text-sm font-medium text-brand-secondary" htmlFor="owner-password">Password</label>
          <input
            id="owner-password"
            name="password"
            type="password"
            className="w-full rounded-3xl border border-gray-300 bg-gray-50 px-5 py-4 text-base outline-none transition focus:border-brand-accent focus:ring-2 focus:ring-brand-accent"
            placeholder="Enter owner password"
            autoFocus
            required
          />
          <button
            type="submit"
            className="w-full rounded-3xl bg-[#c53030] px-6 py-4 text-base font-semibold text-white shadow-lg shadow-red-200 transition hover:bg-red-700"
          >
            Unlock Owner Area
          </button>
        </form>
      </div>
    </main>
  );
}
