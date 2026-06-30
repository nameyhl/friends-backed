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
  circleId: {
    required: true,
    validate: null
  },
  latitude: {
    required: true,
    validate: null
  },
  longitude: {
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
