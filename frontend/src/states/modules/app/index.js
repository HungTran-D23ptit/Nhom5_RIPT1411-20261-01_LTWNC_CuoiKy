import { createSlice } from "@reduxjs/toolkit";

const appSlice = createSlice({
  name: 'app',
  initialState: {
    breadcrumb: [],
    location: {
      pathName: '',
      prevPathName: '',
      params: {},
      query: {}
    },
    title: " ",
    goToPage: {
      path: "",
      redirected: true
    },
  },
  reducers: {
    setBreadcrumb: (state, action) => ({
      ...state,
      breadcrumb: action.payload
    }),
    setLocation: (state, action) => ({
      ...state,
      location: {
        pathName: action.payload.pathName,
        prevPathName: action.payload.prevPathName || null,
        params: { ...(action.payload.params || {}) },
        query: { ...(action.payload.query || {}) }
      }
    }),
    setTitlePage: (state, action) => ({
      ...state,
      title: action.payload
    }),
    goToPage: (state, action) => ({
      ...state,
      goToPage: {
        path: action.payload.path,
        redirected: false
      }
    }),
    goToPageSuccess: (state) => ({
      ...state,
      goToPage: {
        ...state.goToPage,
        redirected: true
      }
    }),
  }
})

export const {
  goToPage, goToPageSuccess,
  setBreadcrumb, setLocation, setTitlePage,
} = appSlice.actions

export default appSlice.reducer;
