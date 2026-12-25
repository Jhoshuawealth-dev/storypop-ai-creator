ALTER POLICY "Own projects" ON public.projects WITH CHECK (
 user_id = (select auth.uid()) AND
 (character_id IS NULL OR EXISTS (SELECT 1 FROM public.characters c WHERE c.id = projects.character_id AND c.user_id = (select auth.uid())))
);
ALTER POLICY "Own posts" ON public.posts WITH CHECK (
 user_id = (select auth.uid()) AND
 (project_id IS NULL OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = posts.project_id AND p.user_id = (select auth.uid())))
);