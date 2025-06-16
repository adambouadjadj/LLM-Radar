-- Table runs
CREATE TABLE IF NOT EXISTS public.runs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id uuid REFERENCES public.projects(id),
  prompt_id uuid REFERENCES public.prompts(id),
  model text NOT NULL,
  prompt text NOT NULL,
  response_raw text NOT NULL,
  is_visible boolean NOT NULL,
  citation_position text,
  score float NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);
