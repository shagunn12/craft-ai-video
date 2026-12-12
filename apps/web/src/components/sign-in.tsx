"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
export function SignIn() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="destination narrow">
      <h1>Sign in to your studio</h1>
      <p>Private, internally provisioned access only.</p>
      <form
        className="glass login-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const data = new FormData(e.currentTarget);
          try {
            const response = await fetch("/api/auth/sign-in/email", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email: data.get("email"),
                password: data.get("password"),
              }),
            });
            if (!response.ok) {
              setError("Unable to sign in. Check your credentials and access.");
              return;
            }
            router.replace("/");
            router.refresh();
          } catch {
            setError("Unable to reach the server. Try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          defaultValue="owner@example.com"
          required
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <button className="primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p role="alert">{error}</p>
      </form>
    </main>
  );
}
