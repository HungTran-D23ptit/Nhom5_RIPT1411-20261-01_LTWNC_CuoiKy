export const compareArrays = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b)) {
      throw new TypeError("Both arguments must be arrays.");
  }

  if (a.length !== b.length) return false;

  return a.every((element, index) => {
      const otherElement = b[index];

      if (Array.isArray(element) && Array.isArray(otherElement)) {
          return compareArrays(element, otherElement);
      }

      return element === otherElement;
  });
};
