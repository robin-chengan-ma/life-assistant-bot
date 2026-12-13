-- 2026-12-13（待辦事項再新增兩種常態性類型，見 docs/ADR/discuss/robinson.md）：Robin 要求除了既有
-- 的「每月固定一天」之外，再新增「每年固定一天」（例如每年固定繳某筆年費的月/日）與「每月固定第N個
-- 星期幾」（例如每月第一個星期六），用法比照母親節「每年5月第二個星期日」的概念，但 Robin 確認只
-- 需要「每月固定第N個星期幾」，不需要「每年固定第N個星期幾」這種複合類型。

BEGIN;

ALTER TABLE todos DROP CONSTRAINT IF EXISTS todos_recurrence_type_check;
ALTER TABLE todos
ADD CONSTRAINT todos_recurrence_type_check
CHECK (recurrence_type IN ('once', 'monthly', 'yearly', 'monthly_weekday'));

ALTER TABLE todos
ADD COLUMN IF NOT EXISTS recurrence_month INTEGER;

ALTER TABLE todos
ADD CONSTRAINT todos_recurrence_month_check
CHECK (recurrence_month IS NULL OR (recurrence_month BETWEEN 1 AND 12));

ALTER TABLE todos
ADD COLUMN IF NOT EXISTS recurrence_weekday INTEGER;

ALTER TABLE todos
ADD CONSTRAINT todos_recurrence_weekday_check
CHECK (recurrence_weekday IS NULL OR (recurrence_weekday BETWEEN 0 AND 6));

ALTER TABLE todos
ADD COLUMN IF NOT EXISTS recurrence_week_ordinal INTEGER;

ALTER TABLE todos
ADD CONSTRAINT todos_recurrence_week_ordinal_check
CHECK (recurrence_week_ordinal IS NULL OR (recurrence_week_ordinal BETWEEN 1 AND 4));

COMMENT ON COLUMN todos.recurrence_month IS
'recurrence_type=yearly 時才有意義，1~12 月份，跟既有 recurrence_day（1~31）組合成「每年固定月/日」；
天數超出該月實際天數時（比照生日 2/29）退回當月最後一天';

COMMENT ON COLUMN todos.recurrence_weekday IS
'recurrence_type=monthly_weekday 時才有意義，0=星期日～6=星期六';

COMMENT ON COLUMN todos.recurrence_week_ordinal IS
'recurrence_type=monthly_weekday 時才有意義，1~4，表示當月第幾個 recurrence_weekday；
不支援「最後一個」，Robin 確認沒有必要（每個月至少有 28 天，任何星期幾在 1~4 範圍內一定存在第N個，
不會有缺漏的情況，跟生日 2/29 需要退回處理的狀況不同）';

COMMIT;
