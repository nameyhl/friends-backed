import { v4 as uuidv4 } from "uuid";
import FoodVoteDao from "../dao/foodVote.dao.js";
import FoodVoteOptionDao from "../dao/foodVoteOption.dao.js";
import FoodVoteRecordDao from "../dao/foodVoteRecord.dao.js";
import FoodVoteParticipantDao from "../dao/foodVoteParticipant.dao.js";
import LightStoreDao from "../dao/ligntStore.dao.js";
import UserRatingStoreDao from "../dao/userRatingStore.dao.js";
import BindUserDao from "../dao/bindUser.dao.js";
import CircleMapDao from "../dao/circleMap.dao.js";
import { BizError } from "../configs/errors.js";
import { BIZ } from "../configs/bizCode.js";
import { formatTime } from "../utils/index.js";
import { isCircleAdmin } from "../utils/role.js";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;
const DEFAULT_DEADLINE_HOURS = 24;
const MAX_DEADLINE_HOURS = 168;
const DEFAULT_TITLE = "今天吃什么";

/**
 * 吃什么投票业务逻辑（D4-1 / D4-2）
 */
class FoodVoteService {
  constructor() {
    this.foodVoteDao = new FoodVoteDao();
    this.foodVoteOptionDao = new FoodVoteOptionDao();
    this.foodVoteRecordDao = new FoodVoteRecordDao();
    this.foodVoteParticipantDao = new FoodVoteParticipantDao();
    this.lightStoreDao = new LightStoreDao();
    this.userRatingStoreDao = new UserRatingStoreDao();
    this.bindUserDao = new BindUserDao();
    this.circleMapDao = new CircleMapDao();
  }

  /**
   * 发起投票
   * @param {*} params { circleId, creatorId, title, optionIds, stores, participants, deadlineHours, circleMapId }
   * stores 为高德 POI 快照（约饭投票新流程），与 optionIds 二选一；
   * participants 为参与人 userId 集合，为空时保持圈内成员均可投的旧行为。
   */
  async createVote({
    circleId,
    creatorId,
    title,
    optionIds,
    stores,
    participants,
    deadlineHours,
    circleMapId
  }) {
    const poiList = (Array.isArray(stores) ? stores : []).filter(
      item =>
        item &&
        String(item.name || "").trim() &&
        String(item.location || "").trim()
    );
    const storeIds = Array.isArray(optionIds)
      ? optionIds.map(item => String(item || "").trim()).filter(Boolean)
      : [];
    const uniqueStoreIds = [...new Set(storeIds)];
    const usePoi = poiList.length > 0;
    const optionCount = usePoi ? poiList.length : uniqueStoreIds.length;
    if (optionCount < MIN_OPTIONS || optionCount > MAX_OPTIONS) {
      throw new BizError(
        BIZ.VALIDATION,
        `请选择 ${MIN_OPTIONS}-${MAX_OPTIONS} 个店铺作为选项`
      );
    }

    const hours =
      deadlineHours === undefined ||
      deadlineHours === null ||
      deadlineHours === ""
        ? DEFAULT_DEADLINE_HOURS
        : Number(deadlineHours);
    if (
      !Number.isFinite(hours) ||
      hours < 1 ||
      hours > MAX_DEADLINE_HOURS
    ) {
      throw new BizError(
        BIZ.VALIDATION,
        `截止时间需在 1-${MAX_DEADLINE_HOURS} 小时之间`
      );
    }

    const cleanTitle =
      String(title || "").trim().slice(0, 100) || DEFAULT_TITLE;

    // 城市上下文：高德选店流程必须基于一张已点亮的城市
    const mapId = circleMapId ? String(circleMapId) : null;
    if (usePoi) {
      if (!mapId) throw new BizError(BIZ.VALIDATION, "请选择点亮的城市");
      const maps = await this.circleMapDao.findByMapIdAndCircleId(
        mapId,
        circleId
      );
      if (!maps || maps.length === 0) {
        throw new BizError(BIZ.NOT_FOUND, "城市不存在或不属于当前圈子");
      }
    }

    // 参与人：必须都是圈子成员，发起人无需重复写入
    const participantIds = (
      Array.isArray(participants)
        ? participants.map(item => String(item || "").trim()).filter(Boolean)
        : []
    ).filter(item => item !== creatorId);
    const uniqueParticipantIds = [...new Set(participantIds)];
    if (uniqueParticipantIds.length > 50) {
      throw new BizError(BIZ.VALIDATION, "参与人不能超过 50 人");
    }
    if (uniqueParticipantIds.length) {
      const members = await this.bindUserDao.getBindUserList(circleId);
      const memberSet = new Set(members.map(item => String(item.userId)));
      const invalid = uniqueParticipantIds.filter(item => !memberSet.has(item));
      if (invalid.length) {
        throw new BizError(BIZ.VALIDATION, "参与人必须是当前圈子成员");
      }
    }

    let optionStores = [];
    let resolvedMapId = mapId;
    if (!usePoi) {
      const storesInCircle = await this.foodVoteOptionDao.listStoresInCircle(
        uniqueStoreIds,
        circleId
      );
      if (storesInCircle.length !== uniqueStoreIds.length) {
        throw new BizError(BIZ.NOT_FOUND, "部分店铺不存在或不属于当前圈子");
      }
      optionStores = uniqueStoreIds.map(id =>
        storesInCircle.find(item => item.id === id)
      );
      resolvedMapId = mapId || storesInCircle[0]?.circleMapId || null;
    }

    const voteId = uuidv4();
    const now = formatTime(new Date());
    const deadline = formatTime(
      new Date(Date.now() + hours * 60 * 60 * 1000)
    );

    await this.foodVoteDao.transaction(async connection => {
      await this.foodVoteDao.createVote(
        {
          id: voteId,
          circleId,
          creatorId,
          title: cleanTitle,
          circleMapId: resolvedMapId,
          status: "open",
          deadline,
          createdAt: now,
          updatedAt: now
        },
        connection
      );

      // 高德选店：先以 pending 状态落库（同城市同坐标复用），
      // 投票结束后仅得票最高的店铺转为 collected 进入收藏列表
      if (usePoi) {
        for (const poi of poiList) {
          const location = String(poi.location).trim();
          let store = await this.lightStoreDao.findStoreByMapAndLocation(
            mapId,
            location,
            connection
          );
          if (!store) {
            store = {
              id: uuidv4(),
              name: String(poi.name).trim().slice(0, 255),
              location: location.slice(0, 255),
              opentime: poi.opentime
                ? String(poi.opentime).slice(0, 255)
                : null,
              rating:
                poi.rating === undefined || poi.rating === null
                  ? null
                  : String(poi.rating).slice(0, 255),
              address: poi.address
                ? String(poi.address).slice(0, 255)
                : null,
              photos: poi.photos ? String(poi.photos).slice(0, 10000) : "[]",
              tags: poi.tags ? String(poi.tags).slice(0, 255) : "",
              comment: "",
              creatorId,
              partner: creatorId,
              circleMapId: mapId,
              status: "pending",
              createdAt: now,
              updatedAt: now
            };
            await this.lightStoreDao.createStore(store, connection);
            await this.userRatingStoreDao.createRating(
              { id: uuidv4(), userId: creatorId, storeId: store.id },
              connection
            );
          }
          optionStores.push({
            id: store.id,
            name: store.name,
            address: store.address
          });
        }
      }

      const seenStoreIds = new Set();
      let sortNo = 0;
      for (const store of optionStores) {
        if (!store || seenStoreIds.has(store.id)) continue;
        seenStoreIds.add(store.id);
        await this.foodVoteOptionDao.createOption(
          {
            id: uuidv4(),
            voteId,
            storeId: store.id,
            storeName: store.name || "",
            storeCity: null,
            storeAddress: store.address || null,
            sortNo: sortNo++,
            createdAt: now,
            updatedAt: now
          },
          connection
        );
      }

      for (const participantId of uniqueParticipantIds) {
        await this.foodVoteParticipantDao.createParticipant(
          {
            id: uuidv4(),
            voteId,
            userId: participantId,
            createdAt: now,
            updatedAt: now
          },
          connection
        );
      }
    });

    return await this.getVoteDetail({ voteId, circleId, userId: creatorId });
  }

  /**
   * 投票列表
   * @param {*} params { circleId, userId, status, page, size }
   */
  async listVotes({ circleId, userId, status, page, size }) {
    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(size) || 10));
    const statusFilter = ["open", "closed"].includes(status) ? status : "";

    await this.settleExpiredVotes(circleId);

    const [rows, total] = await Promise.all([
      this.foodVoteDao.listVotes({
        circleId,
        status: statusFilter,
        offset: (currentPage - 1) * pageSize,
        limit: pageSize
      }),
      this.foodVoteDao.countVotes({ circleId, status: statusFilter })
    ]);

    const voteIds = rows.map(item => item.id);
    const [totalRows, myRows, participantRows] = await Promise.all([
      this.foodVoteRecordDao.countByVoteIds(voteIds),
      this.foodVoteRecordDao.listMyRecords(voteIds, userId),
      this.foodVoteParticipantDao.listByVoteIds(voteIds)
    ]);
    const totalMap = new Map(
      totalRows.map(item => [item.voteId, Number(item.total) || 0])
    );
    const myMap = new Map(myRows.map(item => [item.voteId, item.optionId]));
    const participantMap = new Map();
    for (const row of participantRows) {
      if (!participantMap.has(row.voteId)) participantMap.set(row.voteId, []);
      participantMap.get(row.voteId).push(row);
    }

    return {
      list: rows.map(item => {
        const participantList = participantMap.get(item.id) || [];
        const isParticipant = participantList.some(
          row => String(row.userId) === String(userId)
        );
        const canVote =
          item.creatorId === userId ||
          isParticipant ||
          participantList.length === 0;
        const isVoted = myMap.has(item.id) ? 1 : 0;
        return {
          id: item.id,
          circleId: item.circleId,
          creatorId: item.creatorId,
          title: item.title,
          circleMapId: item.circleMapId,
          status: item.status,
          deadline: item.deadline,
          closedAt: item.closedAt,
          createdAt: item.createdAt,
          totalVotes: totalMap.get(item.id) || 0,
          isVoted,
          myOptionId: myMap.get(item.id) || null,
          participantCount: participantList.length,
          isParticipant,
          canVote,
          isUnvoted: canVote && !isVoted
        };
      }),
      total,
      page: currentPage,
      size: pageSize
    };
  }

  /**
   * 到期投票自动结束，并结算胜出店铺
   * @param {*} circleId 圈子id
   */
  async settleExpiredVotes(circleId) {
    const expiredVoteIds = await this.foodVoteDao.listExpiredVoteIds(circleId);
    for (const voteId of expiredVoteIds) {
      const affectedRows = await this.foodVoteDao.closeVote(voteId, circleId);
      if (affectedRows) await this.promoteWinners(voteId);
    }
  }

  /**
   * 投票结束后，仅得票最高（票数 > 0）的店铺转入收藏
   * @param {*} voteId 投票id
   */
  async promoteWinners(voteId) {
    const [countRows, options] = await Promise.all([
      this.foodVoteRecordDao.countByOption(voteId),
      this.foodVoteOptionDao.listByVoteId(voteId)
    ]);
    if (!countRows.length || !options.length) return [];

    const maxVotes = Math.max(
      ...countRows.map(item => Number(item.voteCount) || 0)
    );
    if (maxVotes <= 0) return [];

    const winnerOptionIds = new Set(
      countRows
        .filter(item => (Number(item.voteCount) || 0) === maxVotes)
        .map(item => item.optionId)
    );
    const storeIds = [
      ...new Set(
        options
          .filter(item => winnerOptionIds.has(item.id))
          .map(item => item.storeId)
          .filter(Boolean)
      )
    ];
    if (storeIds.length) await this.lightStoreDao.markCollected(storeIds);
    return storeIds;
  }

  /**
   * 投票详情（含票数、我的选择）
   * @param {*} params { voteId, circleId, userId }
   */
  async getVoteDetail({ voteId, circleId, userId }) {
    let vote = await this.foodVoteDao.findVote(voteId, circleId);
    if (!vote) throw new BizError(BIZ.NOT_FOUND, "投票不存在");

    if (vote.status === "open" && new Date(vote.deadline).getTime() < Date.now()) {
      const affectedRows = await this.foodVoteDao.closeVote(voteId, circleId);
      if (affectedRows) await this.promoteWinners(voteId);
      vote = await this.foodVoteDao.findVote(voteId, circleId);
    }

    const [options, countRows, myRecord, participantRows] = await Promise.all([
      this.foodVoteOptionDao.listByVoteId(voteId),
      this.foodVoteRecordDao.countByOption(voteId),
      this.foodVoteRecordDao.findMyRecord(voteId, userId),
      this.foodVoteParticipantDao.listByVoteId(voteId)
    ]);
    const countMap = new Map(
      countRows.map(item => [item.optionId, Number(item.voteCount) || 0])
    );
    const isCreator = vote.creatorId === userId;
    const isParticipant = participantRows.some(
      item => String(item.userId) === String(userId)
    );
    // 历史投票没有参与人行，保持圈内成员均可投
    const canVote =
      vote.status === "open" &&
      (isCreator || isParticipant || participantRows.length === 0);

    return {
      id: vote.id,
      circleId: vote.circleId,
      creatorId: vote.creatorId,
      title: vote.title,
      circleMapId: vote.circleMapId,
      status: vote.status,
      deadline: vote.deadline,
      closedAt: vote.closedAt,
      createdAt: vote.createdAt,
      isVoted: myRecord ? 1 : 0,
      myOptionId: myRecord ? myRecord.optionId : null,
      isCreator,
      isParticipant,
      canVote,
      participants: participantRows.map(item => ({
        userId: item.userId,
        nickname: item.nickname || item.username || "",
        username: item.username || ""
      })),
      totalVotes: countRows.reduce(
        (sum, item) => sum + (Number(item.voteCount) || 0),
        0
      ),
      options: options.map(item => ({
        id: item.id,
        storeId: item.storeId,
        storeName: item.storeName,
        storeCity: item.storeCity,
        storeAddress: item.storeAddress,
        location: item.storeLocation || null,
        sortNo: item.sortNo,
        voteCount: countMap.get(item.id) || 0,
        isMine: myRecord ? myRecord.optionId === item.id : false
      }))
    };
  }

  /**
   * 投票/改票
   * @param {*} params { voteId, circleId, userId, optionId }
   */
  async chooseOption({ voteId, circleId, userId, optionId }) {
    const vote = await this.foodVoteDao.findVote(voteId, circleId);
    if (!vote) throw new BizError(BIZ.NOT_FOUND, "投票不存在");

    if (vote.status !== "open") throw new BizError(BIZ.VOTE_CLOSED);
    if (new Date(vote.deadline).getTime() < Date.now()) {
      const affectedRows = await this.foodVoteDao.closeVote(voteId, circleId);
      if (affectedRows) await this.promoteWinners(voteId);
      throw new BizError(BIZ.VOTE_CLOSED);
    }

    const option = await this.foodVoteOptionDao.findOption(optionId, voteId);
    if (!option) throw new BizError(BIZ.NOT_FOUND, "选项不存在");

    // 指定了参与人时，仅参与人 + 发起人可投票
    const participantRows = await this.foodVoteParticipantDao.listByVoteId(
      voteId
    );
    if (participantRows.length) {
      const isParticipant = participantRows.some(
        item => String(item.userId) === String(userId)
      );
      if (vote.creatorId !== userId && !isParticipant) {
        throw new BizError(BIZ.ROLE_NOT_ENOUGH, "只有参与人和发起人可以投票");
      }
    }

    const now = formatTime(new Date());
    await this.foodVoteRecordDao.upsertRecord({
      id: uuidv4(),
      voteId,
      optionId,
      userId,
      createdAt: now,
      updatedAt: now
    });

    return await this.getVoteDetail({ voteId, circleId, userId });
  }

  /**
   * 结束投票（发起人或圈内管理员）
   * @param {*} params { voteId, circleId, userId, role }
   */
  async closeVote({ voteId, circleId, userId, role }) {
    const vote = await this.foodVoteDao.findVote(voteId, circleId);
    if (!vote) throw new BizError(BIZ.NOT_FOUND, "投票不存在");

    if (vote.creatorId !== userId && !isCircleAdmin(role)) {
      throw new BizError(BIZ.ROLE_NOT_ENOUGH, "只有发起人或圈内管理员可以结束投票");
    }

    const affectedRows = await this.foodVoteDao.closeVote(voteId, circleId);
    if (!affectedRows) throw new BizError(BIZ.VOTE_CLOSED);

    await this.promoteWinners(voteId);

    return await this.getVoteDetail({ voteId, circleId, userId });
  }
}

export default FoodVoteService;
