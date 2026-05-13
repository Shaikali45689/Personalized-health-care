
-- Enum for roles
CREATE TYPE public.app_role AS ENUM ('admin', 'user', 'analyst');

-- Enum for activity event types
CREATE TYPE public.activity_event AS ENUM ('view', 'click', 'like', 'dismiss', 'search');

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  interests TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- User roles (separate table — security best practice)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check role (avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Recommendation items catalog
CREATE TABLE public.recommendation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  popularity INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.recommendation_items ENABLE ROW LEVEL SECURITY;

-- User activity events
CREATE TABLE public.user_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id UUID REFERENCES public.recommendation_items(id) ON DELETE SET NULL,
  event_type activity_event NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.user_activity ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_user_activity_user ON public.user_activity(user_id, created_at DESC);
CREATE INDEX idx_user_activity_item ON public.user_activity(item_id);

-- RLS: profiles
CREATE POLICY "View own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Admins view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- RLS: user_roles
CREATE POLICY "View own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins view all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- RLS: recommendation_items
CREATE POLICY "Authenticated view items" ON public.recommendation_items
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage items" ON public.recommendation_items
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- RLS: user_activity
CREATE POLICY "View own activity" ON public.user_activity
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Insert own activity" ON public.user_activity
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins view all activity" ON public.user_activity
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Analysts view all activity" ON public.user_activity
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'analyst'));

-- Auto-create profile + default 'user' role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Seed sample healthcare recommendations
INSERT INTO public.recommendation_items (title, category, description, tags, popularity) VALUES
  ('Daily 30-Min Walk', 'Fitness', 'A simple cardiovascular routine shown to lower blood pressure and improve mood.', ARRAY['cardio','beginner','low-impact'], 92),
  ('Mediterranean Diet Plan', 'Nutrition', 'Heart-healthy eating pattern rich in olive oil, vegetables, and lean fish.', ARRAY['diet','heart','anti-inflammatory'], 88),
  ('Mindful Breathing (5 min)', 'Mental Health', 'Box-breathing technique to reduce acute stress and anxiety.', ARRAY['stress','anxiety','meditation'], 81),
  ('Annual Lipid Panel', 'Preventive Care', 'Yearly cholesterol screening to assess cardiovascular risk.', ARRAY['screening','cardio','labs'], 76),
  ('Sleep Hygiene Checklist', 'Sleep', 'Eight bedtime habits clinically linked to better sleep quality.', ARRAY['sleep','recovery','habit'], 84),
  ('Strength Training 2x/week', 'Fitness', 'Resistance training plan to maintain bone density and metabolic health.', ARRAY['strength','bone-health'], 79),
  ('Hydration Reminder Plan', 'Nutrition', 'Schedule and target water intake based on body weight and activity.', ARRAY['hydration','daily'], 70),
  ('Telehealth Mental Check-in', 'Mental Health', 'Quarterly virtual visit with a licensed therapist or counselor.', ARRAY['therapy','virtual','mental'], 68),
  ('Vitamin D Test', 'Preventive Care', 'Lab screening recommended for adults with limited sun exposure.', ARRAY['labs','vitamin','immune'], 64),
  ('Yoga for Lower Back Pain', 'Fitness', 'Guided 20-minute sequence for chronic lumbar discomfort.', ARRAY['flexibility','pain','rehab'], 73),
  ('Smoking Cessation Program', 'Preventive Care', 'Evidence-based 8-week program combining counseling and pharmacotherapy.', ARRAY['cessation','lung','behavior'], 60),
  ('Diabetes Pre-Screening Quiz', 'Preventive Care', 'Risk assessment to determine need for an A1C blood test.', ARRAY['diabetes','screening'], 71);
