import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Heart, Eye, X, LogOut, TrendingUp, Activity, Sparkles, Loader2 } from "lucide-react";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — PersonaRX" },
      { name: "description", content: "Your personalized recommendations and activity insights." },
    ],
  }),
  component: Dashboard,
});

type Item = {
  id: string;
  title: string;
  category: string;
  description: string;
  tags: string[];
  popularity: number;
};

type Activity = {
  id: string;
  event_type: string;
  item_id: string | null;
  created_at: string;
  metadata: Record<string, unknown>;
};

function Dashboard() {
  const { user, loading, signOut, displayName, roles } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Item[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", search: { mode: "signin" } });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    loadData();
  }, [user]);

  async function loadData() {
    setDataLoading(true);
    const [itemsRes, actRes] = await Promise.all([
      supabase.from("recommendation_items").select("*").order("popularity", { ascending: false }),
      supabase.from("user_activity").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    if (itemsRes.data) setItems(itemsRes.data as Item[]);
    if (actRes.data) setActivity(actRes.data as Activity[]);
    setDataLoading(false);
  }

  async function track(itemId: string, event_type: "view" | "click" | "like" | "dismiss") {
    if (!user) return;
    const { error } = await supabase.from("user_activity").insert({
      user_id: user.id,
      item_id: itemId,
      event_type,
    });
    if (error) toast.error(error.message);
    else {
      // refresh activity locally
      setActivity((prev) => [
        { id: crypto.randomUUID(), event_type, item_id: itemId, created_at: new Date().toISOString(), metadata: {} },
        ...prev,
      ]);
      if (event_type === "like") toast.success("Saved to your interests");
      if (event_type === "dismiss") setDismissed((s) => new Set(s).add(itemId));
    }
  }

  const categories = useMemo(() => ["all", ...Array.from(new Set(items.map((i) => i.category)))], [items]);

  const visibleItems = useMemo(() => {
    return items.filter((i) => !dismissed.has(i.id) && (filter === "all" || i.category === filter));
  }, [items, filter, dismissed]);

  const stats = useMemo(() => {
    const counts: Record<string, number> = { view: 0, click: 0, like: 0, dismiss: 0 };
    activity.forEach((a) => { counts[a.event_type] = (counts[a.event_type] ?? 0) + 1; });
    return counts;
  }, [activity]);

  const topCategories = useMemo(() => {
    const map = new Map<string, number>();
    activity.forEach((a) => {
      const item = items.find((i) => i.id === a.item_id);
      if (item) map.set(item.category, (map.get(item.category) ?? 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [activity, items]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const role = roles[0] ?? "user";

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground font-display">P</span>
            <span className="font-display text-base">Persona<span className="text-primary">RX</span></span>
          </Link>
          <nav className="ml-6 hidden md:flex items-center gap-4 text-sm">
            <Link to="/dashboard" className="text-foreground font-medium">Dashboard</Link>
            {roles.includes("admin") && <Link to="/admin" className="text-muted-foreground hover:text-foreground">Admin</Link>}
            {(roles.includes("admin") || roles.includes("analyst")) && <Link to="/analytics" className="text-muted-foreground hover:text-foreground">Analytics</Link>}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right md:block">
              <div className="text-sm font-medium">{displayName ?? user.email}</div>
              <div className="text-xs uppercase tracking-wider text-primary">{role}</div>
            </div>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-accent font-display text-sm">
              {(displayName ?? user.email ?? "U").charAt(0).toUpperCase()}
            </div>
            <button
              onClick={async () => { await signOut(); navigate({ to: "/" }); }}
              className="rounded-md border border-border bg-card p-2 text-muted-foreground hover:text-foreground"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Welcome back</div>
          <h1 className="mt-2 font-display text-4xl">Hi, {displayName ?? "there"}.</h1>
          <p className="mt-1 text-muted-foreground">Here are today's personalized recommendations for you.</p>
        </div>

        {/* Stats */}
        <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard icon={Eye} label="Views" value={stats.view ?? 0} />
          <StatCard icon={Sparkles} label="Clicks" value={stats.click ?? 0} accent />
          <StatCard icon={Heart} label="Liked" value={stats.like ?? 0} />
          <StatCard icon={Activity} label="Total events" value={activity.length} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Recommendations */}
          <section className="lg:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl">Recommended for you</h2>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setFilter(c)}
                    className={
                      "rounded-full px-3 py-1 text-xs font-medium transition " +
                      (filter === c ? "bg-primary text-primary-foreground" : "bg-surface text-muted-foreground hover:text-foreground")
                    }
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {dataLoading ? (
              <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : visibleItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                Nothing here. Try another category.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleItems.map((item) => (
                  <ItemCard key={item.id} item={item} onAction={track} />
                ))}
              </div>
            )}
          </section>

          {/* Sidebar — activity & insights */}
          <aside className="space-y-6">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <h3 className="font-display text-lg">Top categories</h3>
              </div>
              {topCategories.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Interact with recommendations to see your interests appear here.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {topCategories.map(([cat, count]) => {
                    const max = topCategories[0][1];
                    return (
                      <li key={cat}>
                        <div className="flex justify-between text-sm">
                          <span>{cat}</span>
                          <span className="text-muted-foreground">{count}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(count / max) * 100}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-display text-lg">Recent activity</h3>
              {activity.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No activity yet.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm">
                  {activity.slice(0, 8).map((a) => {
                    const item = items.find((i) => i.id === a.item_id);
                    return (
                      <li key={a.id} className="flex items-start gap-2 border-b border-border/40 pb-2 last:border-0">
                        <span className="mt-0.5 rounded bg-accent px-1.5 py-0.5 font-mono text-[10px] uppercase text-accent-foreground">
                          {a.event_type}
                        </span>
                        <span className="flex-1 text-muted-foreground">{item?.title ?? "—"}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }: { icon: typeof Eye; label: string; value: number; accent?: boolean }) {
  return (
    <div className={"rounded-xl border p-4 " + (accent ? "border-primary/40 bg-primary/5" : "border-border bg-card")}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
        <Icon className={"h-4 w-4 " + (accent ? "text-primary" : "text-muted-foreground")} />
      </div>
      <div className="mt-2 font-display text-3xl">{value}</div>
    </div>
  );
}

function ItemCard({ item, onAction }: { item: Item; onAction: (id: string, e: "view" | "click" | "like" | "dismiss") => void }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="group rounded-xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-soft">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-foreground">{item.category}</span>
            <span className="text-xs text-muted-foreground">★ {item.popularity}</span>
          </div>
          <h3 className="mt-2 font-display text-xl text-foreground">{item.title}</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">{item.description}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.tags.map((t) => (
              <span key={t} className="rounded bg-surface px-2 py-0.5 text-[11px] text-muted-foreground">#{t}</span>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <button
            onClick={() => { setExpanded((v) => !v); onAction(item.id, "click"); }}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            Open
          </button>
          <button
            onClick={() => onAction(item.id, "like")}
            className="rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:text-coral"
            title="Like"
          >
            <Heart className="h-4 w-4" />
          </button>
          <button
            onClick={() => onAction(item.id, "dismiss")}
            className="rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
            title="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-4 rounded-lg bg-surface p-4 text-sm text-muted-foreground">
          This recommendation was generated based on hybrid filtering of your interests and similar users' choices in {item.category}.
          Engagement helps refine future suggestions.
        </div>
      )}
    </div>
  );
}
