interface LoginPageProps {
  searchParams?: Promise<{ error?: string }>;
}

function errorMessage(error?: string) {
  if (!error) return "";
  if (error === "password") return "Incorrect password. Please try again.";
  if (error === "rate") return "Too many attempts. Please wait and try again.";
  return "Login could not be completed. Please try again.";
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const error = errorMessage(params?.error);

  return (
    <main className="min-h-screen bg-brand-background text-brand-primary flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-[2rem] border border-gray-200 bg-white p-10 shadow-2xl">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-orbitron uppercase tracking-[0.25em] text-[#1a202c]">Secure Login</h1>
          <p className="mt-3 text-sm text-brand-secondary">Owner and admin access requires password plus security code.</p>
        </div>
        {error ? (
          <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}
        <form action="/api/owners/login" method="post" className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-brand-secondary" htmlFor="role">Access Role</label>
            <select
              id="role"
              name="role"
              defaultValue="owner"
              className="mt-2 w-full rounded-3xl border border-gray-300 bg-gray-50 px-5 py-4 text-base outline-none transition focus:border-brand-accent focus:ring-2 focus:ring-brand-accent"
            >
              <option value="owner">Owner</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-brand-secondary" htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              className="mt-2 w-full rounded-3xl border border-gray-300 bg-gray-50 px-5 py-4 text-base outline-none transition focus:border-brand-accent focus:ring-2 focus:ring-brand-accent"
              placeholder="Enter password"
              autoFocus
              required
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-3xl bg-[#c53030] px-6 py-4 text-base font-semibold text-white shadow-lg shadow-red-200 transition hover:bg-red-700"
          >
            Continue to Security Code
          </button>
        </form>
      </div>
    </main>
  );
}
