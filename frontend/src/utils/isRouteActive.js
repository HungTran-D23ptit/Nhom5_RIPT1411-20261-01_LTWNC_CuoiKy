import { matchPath } from "react-router";

export function isRouteActive(path, pathname) {
    return path ? !!matchPath({ path, end: false }, pathname) : false;
}
