export function formatDate(date = "") {
  return new Date(date).toLocaleString().replaceAll("/", "-");
}
export function formatTime(time = "") {
  let date;

  if (time instanceof Date) {
    date = time;
  } else if (typeof time === "string" && time !== "") {
    date = new Date(time);
  } else {
    date = new Date();
  }

  if (isNaN(date.getTime())) {
    date = new Date();
  }

  // 转换为东八区（UTC+8）
  const offset = 8; // 东八区偏移量
  const localTime = new Date(date.getTime() + offset * 60 * 60 * 1000);

  return localTime.toISOString().slice(0, 19).replace("T", " ");
}

/**
 * 校验 YYYY-MM-DD HH:mm:ss 格式的时间字符串
 * @param {*} value 待校验的值
 * @returns {string} 合法时原样返回，非法返回空串
 */
export function normalizeDateTime(value = "") {
  if (typeof value !== "string") return "";
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? value : "";
}
