-- Migration: Création de la table de journalisation des analyses LLM
-- Date: 2024-06-09
-- Auteur: Cascade AI

-- Création de la table si elle n'existe pas déjà
CREATE TABLE IF NOT EXISTS public.llm_analysis_logs (
    id BIGSERIAL PRIMARY KEY,
    model TEXT NOT NULL,
    prompt TEXT NOT NULL,
    response TEXT,
    processing_time_ms INTEGER,
    options JSONB DEFAULT '{}'::jsonb,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index pour les recherches par modèle
CREATE INDEX IF NOT EXISTS idx_llm_analysis_logs_model ON public.llm_analysis_logs (model);

-- Index pour les recherches par date
CREATE INDEX IF NOT EXISTS idx_llm_analysis_logs_created_at ON public.llm_analysis_logs (created_at);

-- Fonction pour mettre à jour automatiquement updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Déclencheur pour mettre à jour automatiquement updated_at
DROP TRIGGER IF EXISTS update_llm_analysis_logs_updated_at ON public.llm_analysis_logs;
CREATE TRIGGER update_llm_analysis_logs_updated_at
BEFORE UPDATE ON public.llm_analysis_logs
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Commentaires
COMMENT ON TABLE public.llm_analysis_logs IS 'Journal des analyses effectuées par les modèles LLM';
COMMENT ON COLUMN public.llm_analysis_logs.model IS 'Modèle LLM utilisé pour l''analyse';
COMMENT ON COLUMN public.llm_analysis_logs.prompt IS 'Prompt soumis au modèle';
COMMENT ON COLUMN public.llm_analysis_logs.response IS 'Réponse brute du modèle';
COMMENT ON COLUMN public.llm_analysis_logs.processing_time_ms IS 'Temps de traitement en millisecondes';
COMMENT ON COLUMN public.llm_analysis_logs.options IS 'Options supplémentaires de l''analyse';
COMMENT ON COLUMN public.llm_analysis_logs.metadata IS 'Métadonnées supplémentaires';

-- Droits d'accès
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.llm_analysis_logs TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.llm_analysis_logs_id_seq TO authenticated;
