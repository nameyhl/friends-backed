/**
 * 圈子角色判定工具
 *
 * 裁决（R13）：圈主唯一权威源是 circle.creator，user_circle.role 只承载
 * admin/member；迁移期回填的 owner 仅用于展示，不可作为判权依据。
 */

/**
 * 是否具备圈内管理权限（圈主或管理员）
 * @param {string} role 中间件/服务解析出的角色 owner|admin|member
 */
export function isCircleAdmin(role) {
  return role === "owner" || role === "admin";
}

export default isCircleAdmin;
