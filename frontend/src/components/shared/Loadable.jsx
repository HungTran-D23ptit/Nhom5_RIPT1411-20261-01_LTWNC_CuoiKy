import { Suspense } from "react";

const Loadable = (Component, Fallback) => {
  function LoadableComponent(props) {
    return (
      <Suspense fallback={Fallback && <Fallback />}>
        <Component {...props} />
      </Suspense>
    );
  }
  return LoadableComponent;
};

export { Loadable };
