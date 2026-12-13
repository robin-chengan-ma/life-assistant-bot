"""Mobile App 待辦事項 CRUD 服務。

2026-11（功能大幅精簡）：待辦事項是純粹的「一次性日期＋文字提醒」，不含完成/取消/逾期狀態。
新增/編輯/刪除全部在 Mobile App 做，Telegram 端只負責推播（見 `src/bot/todo.py`）。欄位假設
見 migration 0102。

2026-11-26（待辦改日期區間＋行事曆，見 migration 0106、docs/ADR/discuss/robinson.md）：
`remind_at`（單一時間點，固定 09:00）改成 `remind_start_date`／`remind_end_date` 兩個日期
（單日待辦 = 兩者相同），推播固定改成第一天早上 08:30（見 `src/bot/todo.py`）。

2026-11-26（待辦提前提醒，見 migration 0109）：新增 `remind_offsets`（可複選「14／7／3／當天」
天前推播，只允許 `{0,3,7,14}` 的非空子集合），邏輯跟生日設定的 `remind_offsets` 完全一樣，但
待辦不需要推播對象選擇，一律只推給建立者本人，所以不會有 `audience_mode`/`audience_user_ids`
這類欄位。

2026-11-28（待辦支援「常態性（每月固定一天）」，見 migration 0110、docs/ADR/discuss/robinson.md）：
Robin 反饋信用卡／車貸這類每月固定某一天要繳費的待辦，不想每次都手動新增一筆；新增
`recurrence_type`（`once`／`monthly`）與 `recurrence_day`（1~31，只有 `monthly` 有意義）。
`monthly` 類型沒有「一次性」的日期區間概念，`remind_start_date`／`remind_end_date` 改存 `None`；
`remind_offsets` 的複選邏輯跟一次性待辦完全共用。`monthly` 待辦永遠不會「過期」（每個月都重複），
Mobile 列表頁的「已過期／進行中」頁籤只套用在 `once` 類型（見 `mobile/app/todo.tsx`）。

2026-12-13（再新增「每年固定一天」／「每月固定第N個星期幾」，見 migration 0111、
docs/ADR/discuss/robinson.md）：Robin 要求除了「每月固定一天」之外，再支援每年固定某個月/日
（例如年繳費用）跟每月固定第幾個星期幾（例如每月第一個星期六，比照母親節「每年5月第二個星期日」
的概念，但 Robin 確認不需要「每年固定第N個星期幾」這種複合類型）。
`recurrence_type` 擴充為 `once`／`monthly`／`yearly`／`monthly_weekday`：
- `yearly`：沿用 `recurrence_day`（日）＋新增 `recurrence_month`（月），驗證邏輯比照生日設定
  （月 1~12、日 1~31 各自獨立檢查，不做跨欄位的月份天數交叉驗證），超出當月實際天數時的退回
  規則（比照生日 2/29）留給推播當下計算，不在新增/編輯階段擋下來。
- `monthly_weekday`：新增 `recurrence_weekday`（0~6，0=星期日）＋`recurrence_week_ordinal`
  （1~4，代表當月第幾個該星期幾）；Robin 明確表示不需要「最後一個」選項——每個月至少有 28 天，
  任何星期幾在 1~4 範圍內一定存在第N個，不會有缺漏需要退回的情況。
`yearly`／`monthly_weekday` 都跟 `monthly` 一樣沒有日期區間概念（`remind_start_date`／
`remind_end_date` 存 `None`）、永遠不會過期、`remind_offsets` 複選邏輯完全共用、推播去重都沿用
`important_notifications_log`（`year` 借用存年份*100+月份，見 `src/bot/todo.py`）。
"""

from __future__ import annotations

from datetime import date
from typing import Any, Protocol


class TodoDatabase(Protocol):
    def select(self, table, columns=("*",), where=None, params=None, fetch_one=False): ...
    def insert(self, table, data, returning="id"): ...
    def update(self, table, data, where, params): ...
    def delete(self, table, where, params): ...


class TodoError(Exception):
    """待辦事項可預期錯誤。"""


class TodoValidationError(TodoError):
    """欄位不符合規則。"""


class TodoNotFoundError(TodoError):
    """待辦事項不存在或不屬於目前使用者。"""


_ALLOWED_RECURRENCE_TYPES = {"once", "monthly", "yearly", "monthly_weekday"}


def _parse_content(value: Any) -> str:
    if not isinstance(value, str) or not value.strip():
        raise TodoValidationError("請輸入待辦內容")
    content = value.strip()
    if len(content) > 1000:
        raise TodoValidationError("待辦內容不可超過 1000 個字元")
    return content


def _parse_date(value: Any, label: str) -> date:
    if not isinstance(value, str):
        raise TodoValidationError(f"請選擇{label}")
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise TodoValidationError(f"{label}格式不正確") from exc


def _parse_remind_date_range(payload: dict[str, Any]) -> tuple[date, date]:
    start = _parse_date(payload.get("remind_start_date"), "提醒開始日期")
    end_value = payload.get("remind_end_date", payload.get("remind_start_date"))
    end = _parse_date(end_value, "提醒結束日期")
    if end < start:
        raise TodoValidationError("提醒結束日期不可早於開始日期")
    return start, end


def _parse_recurrence_type(value: Any) -> str:
    recurrence_type = value or "once"
    if recurrence_type not in _ALLOWED_RECURRENCE_TYPES:
        raise TodoValidationError("待辦類型不正確")
    return recurrence_type


def _parse_recurrence_day(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not (1 <= value <= 31):
        raise TodoValidationError("請輸入 1～31 之間的每月固定日期")
    return value


def _parse_recurrence_month(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not (1 <= value <= 12):
        raise TodoValidationError("請選擇正確的月份")
    return value


def _parse_recurrence_weekday(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not (0 <= value <= 6):
        raise TodoValidationError("請選擇正確的星期幾")
    return value


def _parse_recurrence_week_ordinal(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not (1 <= value <= 4):
        raise TodoValidationError("請選擇第一～第四個星期幾")
    return value


_ALLOWED_REMIND_OFFSETS = {0, 3, 7, 14}


def _parse_remind_offsets(value: Any) -> list[int]:
    if value is None:
        return [0]
    if not isinstance(value, list) or not value:
        raise TodoValidationError("請至少選擇一個提前提醒天數")
    offsets = set()
    for item in value:
        if isinstance(item, bool) or not isinstance(item, int) or item not in _ALLOWED_REMIND_OFFSETS:
            raise TodoValidationError("提前提醒天數只能是 0、3、7 或 14 天")
        offsets.add(item)
    return sorted(offsets, reverse=True)


_RECURRING_DEFAULTS: dict[str, Any] = {
    "remind_start_date": None,
    "remind_end_date": None,
    "recurrence_day": None,
    "recurrence_month": None,
    "recurrence_weekday": None,
    "recurrence_week_ordinal": None,
    # 常態性待辦不使用這個欄位去重（改用 important_notifications_log 以月份去重，
    # 見 src/bot/todo.py），固定存空陣列即可。
    "reminded_offsets_sent": [],
}


class AppTodoService:
    def __init__(self, db: TodoDatabase):
        self._db = db

    def list_for_user(self, user_id: int) -> list[dict[str, Any]]:
        rows = self._db.select("todos", where="user_id = %s", params=(user_id,))
        items = [self._serialize(row, user_id) for row in rows]
        return sorted(items, key=self._sort_key)

    @staticmethod
    def _sort_key(item: dict[str, Any]) -> tuple:
        recurrence_type = item["recurrence_type"]
        if recurrence_type == "monthly":
            return (1, item["recurrence_day"], item["content"])
        if recurrence_type == "yearly":
            return (2, item["recurrence_month"], item["recurrence_day"], item["content"])
        if recurrence_type == "monthly_weekday":
            return (3, item["recurrence_week_ordinal"], item["recurrence_weekday"], item["content"])
        return (0, item["remind_start_date"], item["content"])

    def create(self, owner_user_id: int, payload: dict[str, Any]) -> dict[str, Any]:
        data = self._validate(payload)
        todo_id = self._db.insert("todos", {"user_id": owner_user_id, **data})
        return {"id": todo_id, "message": "待辦事項已新增"}

    def update(self, todo_id: int, owner_user_id: int, payload: dict[str, Any]) -> dict[str, Any]:
        self._owned(todo_id, owner_user_id)
        data = self._validate(payload)
        self._db.update(
            "todos",
            data,
            where="id = %s AND user_id = %s",
            params=(todo_id, owner_user_id),
        )
        return {"id": todo_id, "message": "待辦事項已更新"}

    def delete(self, todo_id: int, owner_user_id: int) -> dict[str, str]:
        self._owned(todo_id, owner_user_id)
        self._db.delete("todos", where="id = %s AND user_id = %s", params=(todo_id, owner_user_id))
        return {"message": "待辦事項已刪除"}

    def _owned(self, todo_id: int, owner_user_id: int) -> dict[str, Any]:
        row = self._db.select(
            "todos",
            where="id = %s AND user_id = %s",
            params=(todo_id, owner_user_id),
            fetch_one=True,
        )
        if row is None:
            raise TodoNotFoundError("找不到指定的待辦事項")
        return row

    def _validate(self, payload: dict[str, Any]) -> dict[str, Any]:
        recurrence_type = _parse_recurrence_type(payload.get("recurrence_type"))
        remind_offsets = _parse_remind_offsets(payload.get("remind_offsets"))
        content = _parse_content(payload.get("content"))

        if recurrence_type == "monthly":
            return {
                "content": content,
                "recurrence_type": "monthly",
                "remind_offsets": remind_offsets,
                **_RECURRING_DEFAULTS,
                "recurrence_day": _parse_recurrence_day(payload.get("recurrence_day")),
            }

        if recurrence_type == "yearly":
            return {
                "content": content,
                "recurrence_type": "yearly",
                "remind_offsets": remind_offsets,
                **_RECURRING_DEFAULTS,
                "recurrence_month": _parse_recurrence_month(payload.get("recurrence_month")),
                "recurrence_day": _parse_recurrence_day(payload.get("recurrence_day")),
            }

        if recurrence_type == "monthly_weekday":
            return {
                "content": content,
                "recurrence_type": "monthly_weekday",
                "remind_offsets": remind_offsets,
                **_RECURRING_DEFAULTS,
                "recurrence_weekday": _parse_recurrence_weekday(payload.get("recurrence_weekday")),
                "recurrence_week_ordinal": _parse_recurrence_week_ordinal(payload.get("recurrence_week_ordinal")),
            }

        start, end = _parse_remind_date_range(payload)
        return {
            "content": content,
            "remind_start_date": start,
            "remind_end_date": end,
            "recurrence_type": "once",
            "recurrence_day": None,
            "recurrence_month": None,
            "recurrence_weekday": None,
            "recurrence_week_ordinal": None,
            "remind_offsets": remind_offsets,
            # 日期異動後，舊的「哪些 offset 已經推播過」紀錄就不再適用，新增／編輯都重置，
            # 讓新的日期重新走一輪完整的提前提醒。
            "reminded_offsets_sent": [],
        }

    @staticmethod
    def _serialize(row: dict[str, Any], user_id: int) -> dict[str, Any]:
        result = dict(row)
        result["owner_user_id"] = row["user_id"]
        result["can_edit"] = row["user_id"] == user_id
        result.setdefault("recurrence_type", "once")
        for field in ("remind_start_date", "remind_end_date"):
            value = result.get(field)
            result[field] = value.isoformat() if isinstance(value, date) else value
        return result
