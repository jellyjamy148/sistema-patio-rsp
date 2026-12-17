CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.clients TO authenticated;
GRANT ALL ON public.clients TO service_role;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
CREATE POLICY clients_select ON public.clients FOR SELECT TO authenticated
  USING ((SELECT public.is_staff((SELECT auth.uid()))));

INSERT INTO public.clients (name, sort) VALUES ('RAC', 1), ('Zarp', 2), ('GF', 3);

ALTER TABLE public.stays ADD COLUMN client_id uuid REFERENCES public.clients(id);
CREATE INDEX stays_client_exit_idx ON public.stays (client_id, exit_at);