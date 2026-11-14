import { all, fork, takeLatest } from "redux-saga/effects";
import {initialSaga} from "./index";
import {ROUTE_SAGAS} from "../../../app/router/rootSaga.js";

export function* watchRouteSagas() {
  let routeSagas = ROUTE_SAGAS;
  yield takeLatest(initialSaga, function* (action) {
    yield fork(routeSagas[action.payload])
  });
}

export default function* routes() {
  yield all([
    fork(watchRouteSagas),
  ]);
}
