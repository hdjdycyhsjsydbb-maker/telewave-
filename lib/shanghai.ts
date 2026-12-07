/** Asia/Shanghai has no DST and is fixed at UTC+8. */

export function shanghaiParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "0")
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") }
}

export function shanghaiHour(date = new Date()) {
  return shanghaiParts(date).hour
}

/** Wall-clock time in Beijing, returned as an absolute Date. */
export function shanghaiWallTime(year: number, month: number, day: number, hour: number, minute = 0) {
  const whole = Math.floor(hour)
  const mins = minute + Math.round((hour - whole) * 60)
  return new Date(Date.UTC(year, month - 1, day, whole - 8, mins, 0, 0))
}
