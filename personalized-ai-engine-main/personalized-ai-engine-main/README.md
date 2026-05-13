# PersonaRX — Personalized Healthcare Recommendations

An AI-powered recommendation platform that delivers tailored healthcare suggestions based on user interests, behavior, and engagement signals. Built on TanStack Start, Tailwind CSS, and Lovable Cloud (Supabase).

## Features

- **Authentication** — email/password sign-up & sign-in with auto-confirm.
- **Role-based access** — `user`, `analyst`, and `admin` roles enforced via RLS and a `has_role` security-definer function.
- **User dashboard** — personalized recommendation feed, category filters, like / dismiss / open interactions, top-categories sidebar, and live activity log.
- **Admin console** (`/admin`) — manage the recommendation catalog (create / delete items) and update user roles.
- **Analytics workspace** (`/analytics`) — KPIs (CTR, like rate, active users), 14-day event timeline, event breakdown, top items, and category distribution.
- **Model performance** — compare Content-based, Collaborative (SVD), and Hybrid strategies on Precision@10, Recall@10, NDCG@10, and Coverage.

## Tech Stack

- **Frontend** — React 19, TanStack Start v1, TanStack Router, Tailwind CSS v4, lucide-react, sonner.
- **Backend** — Lovable Cloud (Supabase): Postgres, Auth, RLS, triggers, Edge runtime.
- **Tooling** — Vite 7, TypeScript (strict), Bun.

## Architecture

```
src/
  routes/
    index.tsx        # Marketing landing
    auth.tsx         # Sign-in / sign-up
    dashboard.tsx    # Personalized feed (all users)
    admin.tsx        # Catalog + role management (admin only)
    analytics.tsx    # Engagement + model performance (admin / analyst)
  lib/
    auth-context.tsx # Supabase session + roles + profile
  integrations/
    supabase/        # Auto-generated client & types
supabase/migrations/ # Schema, RLS, triggers, seed data
```

### Database

| Table | Purpose |
| --- | --- |
| `profiles` | Display name + interests, auto-created on signup. |
| `user_roles` | RBAC mapping (`admin` / `user` / `analyst`). |
| `recommendation_items` | Catalog of items with category, tags, popularity. |
| `user_activity` | Tracks `view` / `click` / `like` / `dismiss` / `search` events. |

RLS is enabled on every table; admins manage everything, analysts read activity, regular users see only their own data.

### Recommendation engine

- **Content-based** — TF-IDF over item tags & descriptions.
- **Collaborative** — SVD matrix factorization (`surprise`).
- **Hybrid** — weighted blend of content + collaborative scores with re-ranking against user preferences.

The Analytics page surfaces simulated Precision / Recall / NDCG / Coverage signals to compare strategies; replace the multipliers in `analytics.tsx` with offline evaluation outputs once the ML pipeline is wired up.

## Running locally

```bash
bun install
bun run dev
```

Environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) are managed automatically by Lovable Cloud.

## Deployment

Deploy directly from Lovable, or self-host the synced GitHub repository on any platform that supports a TanStack Start build.

## License

MIT