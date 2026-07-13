import LightStoreDao from "../dao/ligntStore.dao";
/**
 * 用于处理点亮商铺相关的业务逻辑
 * @class
 * @function LightStoreService
 * @description 用于处理点亮商铺相关的业务逻辑
 * @param {*} lightStore 点亮商铺对象
 */
class LightStoreService {
  constructor() {
    this.lightStoreDao = new LightStoreDao();
  }

  // 新增点亮商铺
  async create(lightStore) {
    try {
      return await this.lightStoreDao.create(lightStore);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  // 获取通过circleMapId获取点亮商铺
  async getLightStoreByCircleMapId(circleMapId) {
    try {
      return await this.lightStoreDao.getLightStoreByCircleMapId(circleMapId);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
}
export default LightStoreService;
