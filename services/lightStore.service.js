import LightStoreDao from "../dao/ligntStore.dao.js";
import UserRatingStoreDao from "../dao/userRatingStore.dao.js";
import { v4 as uuidv4 } from "uuid";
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
    this.userRatingStoreDao = new UserRatingStoreDao();
  }

  // 新增点亮商铺
  async createStore(lightStore) {
    try {
      let storeInfo = {
        id: new Date().getTime(),
        name: lightStore.name,
        location: lightStore.location,
        opentime: lightStore.opentime,
        rating: lightStore.rating,
        address: lightStore.address,
        photos: lightStore.photos,
        tags: lightStore.tags,
        comment: lightStore.comment,
        creatorId: lightStore.creatorId,
        circleMapId: lightStore.circleMapId
      };
      let userList = [];
      let partnerList = lightStore.partner.split(",");

      partnerList.map(item => {
        let obj = {
          id: uuidv4(),
          userId: item,
          storeId: storeInfo.id
        };
        if (item == lightStore.creatorId) {
          obj.rating = lightStore.recommendIndex;
        }
        userList.push(obj);
      });

      await this.lightStoreDao.createTransaction(async connection => {
        // 新增店铺
        await this.lightStoreDao.createStore(storeInfo, connection);
        // 新增用户对店铺的评分
        for (let item of userList) {
          await this.userRatingStoreDao.createRating(item, connection);
        }
      });

      // return await this.lightStoreDao.createStore(lightStore);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  // 获取通过circleMapId获取点亮商铺
  async getLightStoreByCircleMapId(data) {
    try {
      return await this.lightStoreDao.getLightStoreByCircleMapId(data);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  async getRecommendIndex(storeId) {
    try {
      return await this.userRatingStoreDao.getRecommendIndex(storeId);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  async updateRating(data) {
    try {
      await this.userRatingStoreDao.updateRating(data);
      // 获取最新的store信息
      let storeInfo = await this.lightStoreDao.getLightStoreById(data.storeId);
      return storeInfo;
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
}
export default LightStoreService;
