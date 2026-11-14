import appReducer from './modules/app';
import authReducer from './modules/auth';

const rootReducer = {
  app: appReducer,
  auth: authReducer
}

export default rootReducer
