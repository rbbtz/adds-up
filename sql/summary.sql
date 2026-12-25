-- One row per insurer: how many report sections it posted and how many show a typical wait of zero.
-- filings holds data/filings.csv. A report section is one plan and one kind of request.
WITH waits AS (
  SELECT payer, plan, kind, denied_pct,
         mean   / CASE mean_unit   WHEN 'hours' THEN 24.0 ELSE 1 END AS mean_days,
         median / CASE median_unit WHEN 'hours' THEN 24.0 ELSE 1 END AS median_days
  FROM filings
)
SELECT payer,
       count(DISTINCT plan)                                              AS plans,
       count(*)                                                          AS sections,
       sum(median_days = 0)                                              AS zero_median,
       round(100.0 * sum(median_days = 0) / count(*))                    AS zero_share,
       sum(mean_days = 0)                                                AS zero_average,
       round(avg(CASE WHEN kind = 'standard' THEN denied_pct END), 1)    AS plain_average_denied
FROM waits
GROUP BY payer
ORDER BY sections DESC;
