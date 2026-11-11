import { jest } from "@jest/globals";
import ActivityService from "../services/activity.service.js";
import FileService from "../services/file.service.js";
import CircleMapDao from "../dao/circleMap.dao.js";

const activityRow = {
  id: "a1",
  circleId: "c1",
  creator: "u1",
  name: "爬山",
  location: "四川省成都市武侯区桂溪街道",
  locationLngLat: "104.06,30.55",
  endTime: "2020-01-01 10:00:00",
};

function makeService() {
  const service = new ActivityService();
  service.ActivityDao.getActivityDetail = jest.fn().mockResolvedValue([activityRow]);
  service.UserActivityDao.getActivityList = jest
    .fn()
    .mockResolvedValue([{ id: "ua1" }]);
  service.UserActivityDao.listInvitees = jest.fn().mockResolvedValue([]);
  service.UserActivityDao.getOne = jest.fn().mockResolvedValue(null);
  service.UserDao.getUserById = jest.fn().mockResolvedValue({
    nickname: "阿甘",
    avatar: "a.png",
  });
  service.ActivityPhotoDao.countPhotos = jest.fn().mockResolvedValue(0);
  service.ActivityPhotoDao.getAlbumPreview = jest.fn().mockResolvedValue([]);
  service.CircleMapDao.findActivityPointId = jest.fn().mockResolvedValue("p1");
  return service;
}

describe("ActivityService.getActivityDetail（A19）", () => {
  test("活动不存在时抛 40403", async () => {
    const service = makeService();
    service.ActivityDao.getActivityDetail = jest.fn().mockResolvedValue([]);

    await expect(
      service.getActivityDetail("a1", "c1", "u1", "member")
    ).rejects.toMatchObject({ bizCode: 40403 });
  });

  test("返回 invitess、相册预览、mapPointId 与坐标", async () => {
    const service = makeService();
    service.UserActivityDao.listInvitees = jest.fn().mockResolvedValue([
      {
        userId: "u1",
        nickname: "阿甘",
        username: "agan",
        avatar: "1.png",
        isCome: 1,
        isReading: 0,
      },
    ]);
    service.ActivityPhotoDao.countPhotos = jest.fn().mockResolvedValue(1);
    service.ActivityPhotoDao.getAlbumPreview = jest.fn().mockResolvedValue([
      { id: "p1", photoId: "p1", userId: "u1", path: "/file/a.jpg" },
      { id: "p2", photoId: "p2", userId: "u2", path: "/file/b.jpg" },
    ]);

    const result = await service.getActivityDetail("a1", "c1", "u1", "member");

    expect(result.creatorName).toBe("阿甘");
    expect(result.mapPointId).toBe("p1");
    expect(result.pointId).toBe("p1");
    expect(result.lng).toBe(104.06);
    expect(result.lat).toBe(30.55);
    expect(result.isEnded).toBe(1);
    expect(result.invitees).toEqual([
      {
        userId: "u1",
        userName: "阿甘",
        avatar: "1.png",
        isCome: 1,
        isReading: 0,
      },
    ]);
    expect(result.albumPreview[0].canDelete).toBe(1);
    expect(result.albumPreview[1].canDelete).toBe(0);
  });
});

describe("ActivityService.getActivityPhotos（A20）", () => {
  test("非活动成员抛 40301", async () => {
    const service = makeService();
    service.UserActivityDao.getActivityList = jest.fn().mockResolvedValue([]);

    await expect(
      service.getActivityPhotos("a1", {
        circleId: "c1",
        userId: "u9",
        role: "member",
        query: {},
      })
    ).rejects.toMatchObject({ bizCode: 40301 });
  });

  test("非法游标抛 40004", async () => {
    const service = makeService();

    await expect(
      service.getActivityPhotos("a1", {
        circleId: "c1",
        userId: "u1",
        role: "member",
        query: { cursor: "%%%" },
      })
    ).rejects.toMatchObject({ bizCode: 40004 });
  });

  test("多取一条判断 hasMore 并输出活动来源与删除标记", async () => {
    const service = makeService();
    service.ActivityPhotoDao.listPhotos = jest.fn().mockResolvedValue([
      {
        id: "f1",
        photoId: "p1",
        userId: "u1",
        path: "/file/a.jpg",
        createdAt: new Date("2026-11-01T02:00:00Z"),
        apCreatedAt: "2026-11-01 10:00:00",
      },
      {
        id: "f2",
        photoId: "p2",
        userId: "u2",
        path: "/file/b.jpg",
        createdAt: new Date("2026-11-01T01:00:00Z"),
        apCreatedAt: "2026-11-01 09:00:00",
      },
    ]);

    const result = await service.getActivityPhotos("a1", {
      circleId: "c1",
      userId: "u1",
      role: "member",
      query: { size: 1 },
    });

    expect(result.list).toHaveLength(1);
    expect(result.hasMore).toBe(true);
    expect(result.list[0].source).toBe("activity");
    expect(result.list[0].canDelete).toBe(1);
    expect(result.list[0].apCreatedAt).toBeUndefined();
    expect(
      JSON.parse(Buffer.from(result.nextCursor, "base64url").toString("utf8"))
    ).toEqual({ createdAt: "2026-11-01 10:00:00", id: "p1" });
  });
});

describe("ActivityService.addActivityPhoto（A21）", () => {
  test("未上传照片抛 40000", async () => {
    const service = makeService();

    await expect(
      service.addActivityPhoto("a1", {
        circleId: "c1",
        userId: "u1",
        files: {},
        body: {},
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("活动点位缺失抛 40903", async () => {
    const service = makeService();
    service.CircleMapDao.findActivityPointId = jest.fn().mockResolvedValue(null);

    await expect(
      service.addActivityPhoto("a1", {
        circleId: "c1",
        userId: "u1",
        files: { file: [{ originalname: "a.jpg", path: "./uploads/a.jpg" }] },
        body: {},
      })
    ).rejects.toMatchObject({ bizCode: 40903 });
  });

  test("写入文件与关联并返回 photo+photoCount", async () => {
    const service = makeService();
    const insertedFiles = [];
    service.FileDao.transaction = async callback => callback({});
    service.FileDao.createWithConn = jest.fn(async data => {
      insertedFiles.push(data);
    });
    service.ActivityPhotoDao.createWithConn = jest.fn();
    service.ActivityPhotoDao.findPhotoDetail = jest.fn().mockResolvedValue({
      id: "file-1",
      photoId: "photo-1",
      path: "/file/a.jpg",
      userId: "u1",
    });
    service.ActivityPhotoDao.countPhotos = jest.fn().mockResolvedValue(2);

    const result = await service.addActivityPhoto("a1", {
      circleId: "c1",
      userId: "u1",
      files: {
        file: [
          {
            originalname: "a.jpg",
            filename: "a.jpg",
            path: "./uploads/activity/a1/album/a.jpg",
          },
        ],
        thumb: [
          {
            originalname: "a.thumb.jpg",
            filename: "a.thumb.jpg",
            path: "./uploads/activity/a1/album/a.thumb.jpg",
          },
        ],
      },
      body: { width: "1600", height: "abc" },
    });

    expect(insertedFiles[0].circleMapId).toBe("p1");
    expect(insertedFiles[0].path).toBe("/file/activity/a1/album/a.jpg");
    expect(insertedFiles[0].thumbPath).toBe("/file/activity/a1/album/a.thumb.jpg");
    expect(insertedFiles[0].width).toBe(1600);
    expect(insertedFiles[0].height).toBeNull();
    expect(result.photo.id).toBe("photo-1");
    expect(result.photo.canDelete).toBe(1);
    expect(result.photoCount).toBe(2);
  });
});

describe("ActivityService.removeActivityPhoto（A22）", () => {
  test("照片不存在或跨圈抛 40400", async () => {
    const service = makeService();
    service.ActivityPhotoDao.findPhotoWithFile = jest
      .fn()
      .mockResolvedValue({ photoId: "p1", circleId: "c2", userId: "u1" });

    await expect(
      service.removeActivityPhoto("p1", {
        circleId: "c1",
        userId: "u1",
        role: "member",
      })
    ).rejects.toMatchObject({ bizCode: 40400 });
  });

  test("非上传者且非圈主抛 40302", async () => {
    const service = makeService();
    service.ActivityPhotoDao.findPhotoWithFile = jest.fn().mockResolvedValue({
      photoId: "p1",
      circleId: "c1",
      userId: "u2",
      fileId: "f1",
      activityId: "a1",
    });

    await expect(
      service.removeActivityPhoto("p1", {
        circleId: "c1",
        userId: "u1",
        role: "member",
      })
    ).rejects.toMatchObject({ bizCode: 40302 });
  });

  test("引用归零后逻辑删除文件并返回剩余照片数", async () => {
    const service = makeService();
    service.ActivityPhotoDao.findPhotoWithFile = jest.fn().mockResolvedValue({
      photoId: "p1",
      circleId: "c1",
      userId: "u1",
      fileId: "f1",
      activityId: "a1",
    });
    service.FileDao.transaction = async callback => callback({});
    service.ActivityPhotoDao.deleteByIdWithConn = jest.fn();
    service.ActivityPhotoDao.countByFileId = jest.fn().mockResolvedValue(0);
    service.ActivityPhotoDao.softDeleteFile = jest.fn();
    service.ActivityPhotoDao.countPhotos = jest.fn().mockResolvedValue(0);

    const result = await service.removeActivityPhoto("p1", {
      circleId: "c1",
      userId: "u1",
      role: "member",
    });

    expect(service.ActivityPhotoDao.softDeleteFile).toHaveBeenCalledWith(
      "f1",
      {}
    );
    expect(result.photoCount).toBe(0);
  });

  test("仍被引用时不删除文件", async () => {
    const service = makeService();
    service.ActivityPhotoDao.findPhotoWithFile = jest.fn().mockResolvedValue({
      photoId: "p1",
      circleId: "c1",
      userId: "u2",
      fileId: "f1",
      activityId: "a1",
    });
    service.FileDao.transaction = async callback => callback({});
    service.ActivityPhotoDao.deleteByIdWithConn = jest.fn();
    service.ActivityPhotoDao.countByFileId = jest.fn().mockResolvedValue(1);
    service.ActivityPhotoDao.softDeleteFile = jest.fn();
    service.ActivityPhotoDao.countPhotos = jest.fn().mockResolvedValue(1);

    await service.removeActivityPhoto("p1", {
      circleId: "c1",
      userId: "u1",
      role: "owner",
    });

    expect(service.ActivityPhotoDao.softDeleteFile).not.toHaveBeenCalled();
  });
});

describe("ActivityService.ensureActivityPoint（D3-3）", () => {
  test("坐标缺失时不写点", async () => {
    const service = makeService();
    service.CircleMapDao.ensureActivityPoint = jest.fn();

    const result = await service.ensureActivityPoint(
      { ...activityRow, locationLngLat: "" },
      {}
    );

    expect(result).toBeNull();
    expect(service.CircleMapDao.ensureActivityPoint).not.toHaveBeenCalled();
  });

  test("以 activity.id 作为 sourceId 幂等入图", async () => {
    const service = makeService();
    service.resolveActivityAddress = jest
      .fn()
      .mockResolvedValue({ city: "成都市", geoStatus: 1 });
    service.CircleMapDao.ensureActivityPoint = jest
      .fn()
      .mockResolvedValue({ id: "p1", reused: false });

    await service.ensureActivityPoint(activityRow, {});

    const [payload, connection] = service.CircleMapDao.ensureActivityPoint.mock.calls[0];
    expect(payload.sourceId).toBe("a1");
    expect(payload.longitude).toBe(104.06);
    expect(payload.latitude).toBe(30.55);
    expect(payload.name).toBe("爬山");
    expect(payload.city).toBe("成都市");
    expect(connection).toEqual({});
  });
});

describe("FileService 时间回忆（A23）", () => {
  test("合并活动照片并保持来源与 id 语义", async () => {
    const service = new FileService();
    service.fileDao.getMemoryRows = jest.fn().mockResolvedValue([
      {
        source: "activity",
        fileId: "f2",
        circleMapId: "p1",
        activityId: "a1",
        activityName: "爬山",
        path: "/file/2.jpg",
        uploader: "u1",
        username: "agan",
        nickname: "阿甘",
        address: "四川省成都市武侯区桂溪街道",
        createdAt: new Date("2026-11-02T10:00:00"),
        date: "2026-11-02",
      },
      {
        source: "point",
        fileId: "f1",
        circleMapId: "p1",
        activityId: null,
        activityName: null,
        path: "/file/1.jpg",
        uploader: "u1",
        username: "agan",
        nickname: "阿甘",
        address: "四川省成都市武侯区桂溪街道",
        createdAt: new Date("2026-11-01T10:00:00"),
        date: "2026-11-01",
      },
    ]);

    const tree = await service.getPictureList("c1", {
      startTime: "2026-11-01",
      endTime: "2026-11-30",
    });

    expect(tree).toHaveLength(1);
    expect(tree[0].file).toHaveLength(2);
    expect(tree[0].file[0].id).toBe("a1");
    expect(tree[0].file[0].source).toBe("activity");
    expect(tree[0].file[1].id).toBe("p1");
    expect(tree[0].file[1].source).toBe("point");
  });

  test("时间刻度直接取合并日期集合", async () => {
    const service = new FileService();
    service.fileDao.getMemoryDates = jest
      .fn()
      .mockResolvedValue(["2026-11-01", "2026-11-02"]);

    await expect(service.getPictureTime("c1")).resolves.toEqual([
      "2026-11-01",
      "2026-11-02",
    ]);
  });

  test("旧接口保留 file id 并补齐缩略图字段", async () => {
    const service = new FileService();
    jest
      .spyOn(CircleMapDao.prototype, "findById")
      .mockResolvedValue([{ id: "p1" }]);
    service.fileDao.getFile = jest.fn().mockResolvedValue([
      {
        id: "f1",
        circleMapId: "p1",
        path: "/file/1.jpg",
        thumbPath: null,
        width: null,
        height: null,
        createdAt: new Date("2026-11-01T10:00:00"),
      },
    ]);

    const result = await service.getFile("p1");

    expect(result[0].file[0].id).toBe("f1");
    expect(result[0].file[0].thumbPath).toBeNull();
    expect(result[0].file[0].date).toBe("2026-11-01");
  });
});
