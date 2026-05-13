import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { Heart, Activity, Sparkles, Shield } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PersonaRX — Personalized Healthcare Recommendations" },
      { name: "description", content: "An AI-powered recommendation system tailored to your health, behavior, and preferences." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard" });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground font-display text-lg">P</span>
          <span className="font-display text-lg">Persona<span className="text-primary">RX</span></span>
        </Link>
        <Link to="/auth" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
          Sign in
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            AI-powered recommendations
          </div>
          <h1 className="mt-6 font-display text-5xl leading-[1.05] text-foreground sm:text-6xl">
            Healthcare recommendations<br />
            <span className="text-primary italic">tailored to you.</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground">
            PersonaRX learns from your preferences and behavior to surface the right care, content,
            and habits — built on hybrid filtering and deep learning.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link to="/auth" className="rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90">
              Create free account
            </Link>
            <Link to="/auth" search={{ mode: "signin" }} className="rounded-md border border-border bg-card px-5 py-2.5 text-sm font-medium hover:bg-surface">
              Sign in
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-20 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Heart, title: "Personalized", desc: "Hybrid content + collaborative filtering" },
            { icon: Activity, title: "Behavioral", desc: "Learns from every click and interaction" },
            { icon: Sparkles, title: "Context-aware", desc: "Adapts to time, trends, and sentiment" },
            { icon: Shield, title: "Role-based", desc: "Admin, User, and Analyst access tiers" },
          ].map((f) => (
            <div key={f.title} className="rounded-xl border border-border bg-card p-5">
              <f.icon className="h-5 w-5 text-primary" />
              <div className="mt-3 font-display text-lg">{f.title}</div>
              <div className="mt-1 text-sm text-muted-foreground">{f.desc}</div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
