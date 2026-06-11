const validateConfig = {
  loginValidate: {
    username: {
      required: true,
      validate: null
    },
    password: {
      required: true,
      validate: null
    }
  },
  registerValidate: {
    username: {
      required: true,
      validate: null
    },
    password: {
      required: true,
      validate: null
    }
  },
  createCircleValidate: {
    name: {
      required: true,
      validate: null
    },
    creator: {
      required: true,
      validate: null
    }
  },
  createCircleMapValidate: {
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
  }
};

export default validateConfig;
