import { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, type DateData } from "react-native-calendars";
import { ActivityIndicator, StyleSheet } from "react-native";

import { AppText as Text } from "@/components/AppText";
import { AppView as View } from "@/components/AppView";
import { todayIsoDate } from "@/components/DateRangeFilter";
import { useAppPreferences } from "@/context/AppPreferencesContext";
import { useAuth } from "@/context/AuthContext";
import { getBirthdays, getCalendarMonth, getTodos, type Birthday, type CalendarDay, type TodoItem } from "@/services/analyticsApi";

// 首頁行事曆（2026-11-26，取代舊的「重要通知」卡片，見 docs/ADR/discuss/robinson.md）：
// 週休二日／國定假日數字亮紅色，平日黑色；今天比照待辦事項新增頁的行事曆用圓形色塊（colors.
// primary，偏綠）框起來；支援左右翻頁看上個月/下個月（沿用 react-native-calendars 內建的月份
// 切換箭頭）。
// 2026-11-26（同日修正）：Robin 反饋數字下方的小字注記太擠看不清楚，且月份切換時會先看到
// 「黑色→等資料載入完才變紅色」的閃爍，不喜歡這種體感。改為：①數字下方完全不顯示任何小字，
// 待辦／生日／國定假日的詳細內容改到行事曆下方獨立的「未來一週注意事項」區塊列出；②切換月份
// 時先隱藏行事曆、顯示讀取中，等該月份的國定假日資料全部到齊才一次顯示，避免色彩分階段跳動。
function monthKeyOf(iso: string): string {
  return iso.slice(0, 7);
}

function daysInRange(start: string, end: string): string[] {
  const result: string[] = [];
  const cursor = new Date(`${start}T00:00:00`);
  const last = new Date(`${end}T00:00:00`);
  while (cursor <= last) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, "0");
    const day = String(cursor.getDate()).padStart(2, "0");
    result.push(`${year}-${month}-${day}`);
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}

function addDays(iso: string, amount: number): string {
  const cursor = new Date(`${iso}T00:00:00`);
  cursor.setDate(cursor.getDate() + amount);
  const year = cursor.getFullYear();
  const month = String(cursor.getMonth() + 1).padStart(2, "0");
  const day = String(cursor.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatMonthDay(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${Number(month)}/${Number(day)}`;
}

// 2026-11-28 新增：常態性（monthly）待辦每個月都重複，`remind_start_date`／`remind_end_date`
// 是 null，不能沿用 `daysInRange()` 那套算法，改成針對未來 7 天逐日比對「這天是不是該月的
// recurrence_day 那天」；該月天數不足時（例如 31 號遇到只有 30 天的月份）退回當月最後一天，
// 跟推播邏輯（`src/bot/todo.py`）一致。
// 2026-12-13 新增：yearly（每年固定月/日，比照 monthly 用「逐日比對」而非 daysInRange）、
// monthly_weekday（每月固定第N個星期幾）比照同一套邏輯計算每個未來日期是否命中，演算法與
// `src/bot/todo.py::_monthly_weekday_occurrence_date()` 一致（0=星期日～6=星期六）。
function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function monthlyWeekdayOccursOn(iso: string, recurrenceWeekday: number, recurrenceWeekOrdinal: number): boolean {
  const [year, month, day] = iso.split("-").map(Number);
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const dayOffset = (recurrenceWeekday - firstWeekday + 7) % 7;
  const targetDay = 1 + dayOffset + (recurrenceWeekOrdinal - 1) * 7;
  return targetDay === day;
}

export function HomeCalendar() {
  const { colors, theme } = useAppPreferences();
  const { authorizedRequest } = useAuth();
  const styles = createStyles(colors, theme);
  const [calendarDays, setCalendarDays] = useState<Record<string, CalendarDay>>({});
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [visibleMonth, setVisibleMonth] = useState(monthKeyOf(todayIsoDate()));
  const [loadedMonths, setLoadedMonths] = useState<Record<string, boolean>>({});

  const loadMonth = useCallback(
    (month: string) => {
      const [year, monthIndex] = month.split("-").map(Number);
      void getCalendarMonth(authorizedRequest, year, monthIndex)
        .then((result) => {
          setCalendarDays((current) => ({ ...current, ...result.days }));
          setLoadedMonths((current) => ({ ...current, [month]: true }));
        })
        .catch(() => setLoadedMonths((current) => ({ ...current, [month]: true })));
    },
    [authorizedRequest],
  );

  useEffect(() => {
    loadMonth(visibleMonth);
    void getTodos(authorizedRequest).then((result) => setTodos(result.items)).catch(() => undefined);
    void getBirthdays(authorizedRequest).then((result) => setBirthdays(result.items)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorizedRequest]);

  const todosByDate = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const item of todos) {
      if (item.recurrence_type === "monthly" || !item.remind_start_date || !item.remind_end_date) continue;
      for (const iso of daysInRange(item.remind_start_date, item.remind_end_date)) {
        (map[iso] ??= []).push(item.content);
      }
    }
    return map;
  }, [todos]);

  const monthlyTodos = useMemo(() => todos.filter((item) => item.recurrence_type === "monthly"), [todos]);
  const yearlyTodos = useMemo(() => todos.filter((item) => item.recurrence_type === "yearly"), [todos]);
  const monthlyWeekdayTodos = useMemo(() => todos.filter((item) => item.recurrence_type === "monthly_weekday"), [todos]);

  const monthlyTodosOn = useCallback(
    (iso: string): string[] => {
      const [year, month, day] = iso.split("-").map(Number);
      const dayCount = daysInMonth(year, month);
      return monthlyTodos
        .filter((item) => Math.min(item.recurrence_day ?? 1, dayCount) === day)
        .map((item) => item.content);
    },
    [monthlyTodos],
  );

  const yearlyTodosOn = useCallback(
    (iso: string): string[] => {
      const [year, month, day] = iso.split("-").map(Number);
      const dayCount = daysInMonth(year, month);
      return yearlyTodos
        .filter((item) => item.recurrence_month === month && Math.min(item.recurrence_day ?? 1, dayCount) === day)
        .map((item) => item.content);
    },
    [yearlyTodos],
  );

  const monthlyWeekdayTodosOn = useCallback(
    (iso: string): string[] => {
      return monthlyWeekdayTodos
        .filter((item) => monthlyWeekdayOccursOn(iso, item.recurrence_weekday ?? 0, item.recurrence_week_ordinal ?? 1))
        .map((item) => item.content);
    },
    [monthlyWeekdayTodos],
  );

  const birthdaysByMonthDay = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const item of birthdays) {
      const key = `${item.birth_month}-${item.birth_day}`;
      (map[key] ??= []).push(item.name);
    }
    return map;
  }, [birthdays]);

  const weeklyNotices = useMemo(() => {
    const today = todayIsoDate();
    const notices: Array<{ date: string; label: string; lines: string[] }> = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const iso = addDays(today, offset);
      const [, month, day] = iso.split("-").map(Number);
      const lines: string[] = [];
      const calendarDay = calendarDays[iso];
      if (calendarDay?.name) lines.push(`🎉 ${calendarDay.name}`);
      const birthdayNames = birthdaysByMonthDay[`${month}-${day}`] ?? [];
      if (birthdayNames.length) lines.push(`🎂 ${birthdayNames.join("、")}生日`);
      for (const content of todosByDate[iso] ?? []) lines.push(`📌 ${content}`);
      for (const content of monthlyTodosOn(iso)) lines.push(`📌 ${content}`);
      for (const content of yearlyTodosOn(iso)) lines.push(`📌 ${content}`);
      for (const content of monthlyWeekdayTodosOn(iso)) lines.push(`📌 ${content}`);
      if (!lines.length) continue;
      notices.push({ date: iso, label: offset === 0 ? `${formatMonthDay(iso)}（今天）` : formatMonthDay(iso), lines });
    }
    return notices;
  }, [calendarDays, birthdaysByMonthDay, todosByDate, monthlyTodosOn, yearlyTodosOn, monthlyWeekdayTodosOn]);

  const monthReady = Boolean(loadedMonths[visibleMonth]);

  return (
    <View style={styles.wrapper}>
      {monthReady ? (
        <Calendar
          current={`${visibleMonth}-01`}
          dayComponent={({ date, state }) => {
            if (!date) return null;
            const calendarDay = calendarDays[date.dateString];
            const isWeekendOrHoliday = Boolean(calendarDay?.is_holiday);
            const isToday = date.dateString === todayIsoDate();
            return (
              <View style={styles.day}>
                <View style={[styles.dayCircle, isToday && styles.todayCircle]}>
                  <Text
                    style={[
                      styles.dayText,
                      isWeekendOrHoliday && !isToday && styles.holidayDayText,
                      state === "disabled" && !isToday && styles.disabledDayText,
                      isToday && styles.todayDayText,
                    ]}
                  >
                    {date.day}
                  </Text>
                </View>
              </View>
            );
          }}
          onMonthChange={(month: DateData) => {
            const key = month.dateString.slice(0, 7);
            setVisibleMonth(key);
            if (!loadedMonths[key]) loadMonth(key);
          }}
          theme={{
            arrowColor: colors.primary,
            calendarBackground: colors.surface,
            dayTextColor: colors.text,
            monthTextColor: colors.text,
            textSectionTitleColor: colors.textMuted,
            textDisabledColor: theme === "dark" ? "#52645F" : "#C4CECB",
            textMonthFontWeight: "800" as const,
          }}
        />
      ) : (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}
      <View style={styles.noticeBlock}>
        <Text style={styles.noticeTitle}>未來一週注意事項</Text>
        {weeklyNotices.length ? (
          weeklyNotices.map((notice) => (
            <View key={notice.date} style={styles.noticeRow}>
              <Text style={styles.noticeDate}>{notice.label}</Text>
              <View style={styles.noticeLines}>
                {notice.lines.map((line, index) => (
                  <Text key={`${notice.date}-${index}`} style={styles.noticeLine}>{line}</Text>
                ))}
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.noticeEmpty}>未來一週目前沒有待辦、生日或國定假日</Text>
        )}
      </View>
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useAppPreferences>["colors"], theme: ReturnType<typeof useAppPreferences>["theme"]) => StyleSheet.create({
  wrapper: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 18, borderWidth: 1, overflow: "hidden", padding: 6 },
  loadingBox: { alignItems: "center", height: 320, justifyContent: "center" },
  day: { alignItems: "center", height: 40, justifyContent: "flex-start", overflow: "hidden", paddingTop: 4, width: "100%" },
  dayCircle: { alignItems: "center", borderRadius: 17, height: 34, justifyContent: "center", width: 34 },
  todayCircle: { backgroundColor: colors.primary },
  dayText: { color: colors.text, fontSize: 15, fontWeight: "700" },
  holidayDayText: { color: colors.danger, fontWeight: "900" },
  disabledDayText: { color: theme === "dark" ? "#52645F" : "#C4CECB" },
  todayDayText: { color: theme === "dark" ? colors.background : colors.white, fontWeight: "900" },
  noticeBlock: { borderColor: colors.border, borderTopWidth: 1, gap: 8, marginTop: 6, padding: 12 },
  noticeTitle: { color: colors.text, fontSize: 13, fontWeight: "900" },
  noticeRow: { flexDirection: "row", gap: 10 },
  noticeDate: { color: colors.primary, fontSize: 12, fontWeight: "800", width: 70 },
  noticeLines: { flex: 1, gap: 2 },
  noticeLine: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  noticeEmpty: { color: colors.textMuted, fontSize: 12 },
});
