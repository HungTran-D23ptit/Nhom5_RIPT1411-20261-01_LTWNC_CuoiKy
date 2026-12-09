import appReducer from './modules/app';
import authReducer from './modules/auth';
import kanbanReducer from './modules/kanban';

const rootReducer = {
  app: appReducer,
  auth: authReducer,
  kanban: kanbanReducer,
}

export default rootReducer
