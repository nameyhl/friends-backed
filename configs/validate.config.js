export const loginValidate = {
  username: {
    required: true,
    validate: null
  },
  password: {
    required: true,
    validate: null
  }
};
export const registerValidate = {
  username: {
    required: true,
    validate: null
  },
  password: {
    required: true,
    validate: null
  }
};
export const createCircleValidate = {
  name: {
    required: true,
    validate: null
  },
  creator: {
    required: true,
    validate: null
  }
};
export const createCircleMapValidate = {
  latitude: {
    required: true,
    validate: (value) => {
      const latitude = Number(value);
      return !Number.isNaN(latitude) && latitude >= -90 && latitude <= 90;
    }
  },
  longitude: {
    required: true,
    validate: (value) => {
      const longitude = Number(value);
      return !Number.isNaN(longitude) && longitude >= -180 && longitude <= 180;
    }
  },
  address: {
    required: true,
    validate: null
  }
};

export const getCircleValidate = {
  page: {
    required: true,
    validate: null
  },
  size: {
    required: true,
    validate: null
  }
};
export const uploadValidate = {
  circleMapId: {
    required: true,
    validate: null
  }
};
