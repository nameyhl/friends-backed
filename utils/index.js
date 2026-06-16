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
