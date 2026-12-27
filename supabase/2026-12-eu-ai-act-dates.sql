-- EU AI Act date correction, per Regulation (EU) 2026/1744 (Digital Omnibus on AI).
-- Run in the Supabase SQL editor. The live compliance guide reads these rows.
-- Nothing is deleted: existing rows are updated in place and three new rows are added.
-- Safe to re-run. If anything fails, the whole script rolls back.
BEGIN;

UPDATE policies
SET enforcement_date = 'Dec 2027 (high-risk, Annex III); Aug 2028 (Annex I)'
WHERE id = 'eu-ai-act' AND enforcement_date = 'Aug 2026 (high-risk systems)';

UPDATE compliance_deadlines SET deadline_date = 'Feb 2025'
WHERE policy_id = 'eu-ai-act' AND deadline_date = 'Aug 2025'
  AND requirement = 'Prohibitions on unacceptable-risk AI active';

UPDATE compliance_deadlines
SET deadline_date = 'Dec 2027', requirement = 'High-risk obligations apply: stand-alone systems (Annex III)', sort_order = 6
WHERE policy_id = 'eu-ai-act' AND deadline_date = 'Aug 2026'
  AND requirement = 'High-risk AI system obligations fully apply';

UPDATE compliance_deadlines
SET requirement = 'GPAI models placed on the market before Aug 2025 must comply', sort_order = 5
WHERE policy_id = 'eu-ai-act' AND deadline_date = 'Aug 2027'
  AND requirement = 'All remaining provisions';

INSERT INTO compliance_deadlines (policy_id, deadline_date, requirement, sort_order)
SELECT v.* FROM (VALUES
  ('eu-ai-act', 'Aug 2026', 'Article 50 transparency obligations apply', 3),
  ('eu-ai-act', 'Dec 2026', 'New prohibitions apply; synthetic content marking for systems already on the market', 4),
  ('eu-ai-act', 'Aug 2028', 'High-risk obligations apply: AI in regulated products (Annex I)', 7)
) AS v(policy_id, deadline_date, requirement, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM compliance_deadlines c
  WHERE c.policy_id = v.policy_id AND c.requirement = v.requirement
);

UPDATE questions
SET guidance = replace(guidance, 'prohibitions are effective from August 2025', 'prohibitions are effective from February 2025')
WHERE guidance LIKE '%prohibitions are effective from August 2025%';

COMMIT;

-- Check the result:
SELECT deadline_date, requirement FROM compliance_deadlines WHERE policy_id = 'eu-ai-act' ORDER BY sort_order;
