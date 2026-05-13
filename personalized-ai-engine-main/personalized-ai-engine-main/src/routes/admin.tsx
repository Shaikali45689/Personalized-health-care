import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, LogOut, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — PersonaRX" },
      { name: "description", content: "Manage recommendation catalog and users." },
    ],
  }),
  component: AdminPage,
});

type Item = {
  id: string;
  title: string;
  category: string;
  description: string;
  tags: string[];
  popularity: number;
};

type RoleRow = { id: string; user_id: string; role: "admin" | "user" | "analyst" };

function AdminPage() {
  const { user, loading, roles, displayName, signOut } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Item[]>([]);
  const [roleRows, setRoleRows] = useState<RoleRow[]>([]);
  const [busy, setBusy] = useState(true);
  const [form, setForm] = useState({ title: "", category: "", description: "", tags: "", popularity: 0 });

  const isAdmin = roles.includes("admin");

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/auth", search: { mode: "signin" } });
    else if (!isAdmin) navigate({ to: "/dashboard" });
  }, [user, loading, isAdmin, navigate]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    load();
  }, [user, isAdmin]);

  async function load() {
    setBusy(true);
    const [itemsRes, rolesRes] = await Promise.all([
      supabase.from("recommendation_items").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("*").order("created_at", { ascending: false }),
    ]);
    if (itemsRes.data) setItems(itemsRes.data as Item[]);
    if (rolesRes.data) setRoleRows(rolesRes.data as RoleRow[]);
    setBusy(false);
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    const tags = form.tags.split(",").map((t) => t.trim()).filter(Boolean);
    const { error } = await supabase.from("recommendation_items").insert({
      title: form.title,
      category: form.category,
      description: form.description,
      tags,
      popularity: Number(form.popularity) || 0,
    });
    if (error) return toast.error(error.message);
    toast.success("Item added");
    setForm({ title: "", category: "", description: "", tags: "", popularity: 0 });
    load();
  }

  async function deleteItem(id: string) {
    const { error } = await supabase.from("recommendation_items").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Item removed");
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  async function changeRole(rowId: string, role: "admin" | "user" | "analyst") {
    const { error } = await supabase.from("user_roles").update({ role }).eq("id", rowId);
    if (error) return toast.error(error.message);
    toast.success("Role updated");
    setRoleRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, role } : r)));
  }

  if (loading || !user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader title="Admin" displayName={displayName ?? user.email ?? "Admin"} role="admin" onSignOut={async () => { await signOut(); navigate({ to: "/" }); }} />
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8 flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Admin Console</div>
            <h1 className="font-display text-3xl">Manage catalog & roles</h1>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2 rounded-xl border border-border bg-card p-5">
            <h2 className="font-display text-xl mb-4">Recommendation items ({items.length})</h2>
            {busy ? (
              <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-4 py-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] uppercase tracking-wider text-accent-foreground">{i.category}</span>
                        <span className="text-xs text-muted-foreground">★ {i.popularity}</span>
                      </div>
                      <div className="mt-1 font-medium">{i.title}</div>
                      <p className="text-sm text-muted-foreground">{i.description}</p>
                    </div>
                    <button onClick={() => deleteItem(i.id)} className="rounded-md border border-border p-2 text-muted-foreground hover:text-destructive" title="Delete">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-display text-xl mb-4 flex items-center gap-2"><Plus className="h-4 w-4 text-primary" /> Add item</h2>
            <form onSubmit={addItem} className="space-y-3">
              <Input label="Title" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
              <Input label="Category" value={form.category} onChange={(v) => setForm({ ...form, category: v })} required />
              <Input label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} required />
              <Input label="Tags (comma separated)" value={form.tags} onChange={(v) => setForm({ ...form, tags: v })} />
              <Input label="Popularity" type="number" value={String(form.popularity)} onChange={(v) => setForm({ ...form, popularity: Number(v) })} />
              <button type="submit" className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Create item</button>
            </form>
          </aside>
        </div>

        <section className="mt-8 rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-xl mb-4">User roles ({roleRows.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr><th className="py-2">User ID</th><th>Role</th><th></th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {roleRows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 font-mono text-xs">{r.user_id.slice(0, 8)}…</td>
                    <td><span className="rounded bg-accent px-2 py-0.5 text-[10px] uppercase text-accent-foreground">{r.role}</span></td>
                    <td className="text-right">
                      <select
                        value={r.role}
                        onChange={(e) => changeRole(r.id, e.target.value as RoleRow["role"])}
                        className="rounded border border-border bg-background px-2 py-1 text-xs"
                      >
                        <option value="user">user</option>
                        <option value="analyst">analyst</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

function Input({ label, value, onChange, type = "text", required }: { label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
      />
    </label>
  );
}

export function AppHeader({ title, displayName, role, onSignOut }: { title: string; displayName: string; role: string; onSignOut: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground font-display">P</span>
          <span className="font-display text-base">Persona<span className="text-primary">RX</span></span>
        </Link>
        <span className="hidden md:inline text-xs font-mono uppercase tracking-[0.2em] text-muted-foreground">/ {title}</span>
        <nav className="ml-6 hidden md:flex items-center gap-4 text-sm">
          <Link to="/dashboard" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>Dashboard</Link>
          {(role === "admin") && <Link to="/admin" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>Admin</Link>}
          {(role === "admin" || role === "analyst") && <Link to="/analytics" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }}>Analytics</Link>}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right md:block">
            <div className="text-sm font-medium">{displayName}</div>
            <div className="text-xs uppercase tracking-wider text-primary">{role}</div>
          </div>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-accent font-display text-sm">{displayName.charAt(0).toUpperCase()}</div>
          <button onClick={onSignOut} className="rounded-md border border-border bg-card p-2 text-muted-foreground hover:text-foreground" title="Sign out">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}