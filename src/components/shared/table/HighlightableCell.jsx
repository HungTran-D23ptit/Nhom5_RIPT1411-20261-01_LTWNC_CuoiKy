import PropTypes from "prop-types";

import { ensureString } from "utils/ensureString";
import { Highlight } from "../Highlight";

export function HighlightableCell({ getValue, table }) {
  const query = ensureString(table.getState()?.globalFilter);

  return (
    <span>
      <Highlight query={query}>{getValue()}</Highlight>
    </span>
  );
}

HighlightableCell.propTypes = {
  getValue: PropTypes.func,
  table: PropTypes.object,
};
