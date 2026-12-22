DROP POLICY "Signed-in users read the queue" ON public.queue;

CREATE POLICY "Read today's queue, own tokens, staff read all" ON public.queue
  FOR SELECT TO authenticated
  USING (
    queue_date = (SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date)
    OR order_id IN (SELECT o.id FROM public.orders o WHERE o.user_id = (SELECT auth.uid()))
    OR (SELECT public.is_staff())
  );