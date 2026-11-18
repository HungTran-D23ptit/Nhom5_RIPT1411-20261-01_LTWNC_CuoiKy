import {
  all, fork, takeLatest, put
} from "redux-saga/effects";
import {
  startRequestLoginSuccess,
  startRequestRegisterFail,
  startRequestRegisterSuccess
} from "./index";
import {setAuthToken} from "../../../utils/localStorage";
import {getMe} from "../../../api/auth";
import {setLocation} from "../app";
import {getNotification} from "../../../utils/helper";

function* loadRouteData () {
  //
}

function* handleActions () {
  //
}

export default function* loadAuthSaga() {
  yield all([
    fork(loadRouteData),
    fork(handleActions)
  ]);
}
