/**
 * 点位可见范围 SQL 条件（F8/D8-1）
 * circle = 圈子全员；self = 仅创建者；custom = 创建者 + circle_map_visibility 授权成员
 * @param {string} alias circle_map 表别名
 * @param {string} userId 当前用户ID
 * @returns {{sql: string, params: Array<string>}} SQL 片段与参数
 */
export function buildPointVisibilityClause(alias, userId) {
  const table = alias || "circle_map";
  const sql = `(COALESCE(${table}.visibility, 'circle') = 'circle'
    OR (COALESCE(${table}.visibility, 'circle') = 'self' AND ${table}.creator = ?)
    OR (COALESCE(${table}.visibility, 'circle') = 'custom' AND (${table}.creator = ? OR EXISTS (
      SELECT 1 FROM circle_map_visibility v
      WHERE v.circleMapId = ${table}.id AND v.userId = ? AND v.isDelete = 0
    ))))`;
  return { sql, params: [userId || "", userId || "", userId || ""] };
}

export default buildPointVisibilityClause;
