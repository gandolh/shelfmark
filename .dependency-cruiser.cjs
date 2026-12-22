module.exports = {
  extends: "./vendor/house-style/.dependency-cruiser.cjs",
  options: {
    exclude: { path: "(^|/)(vendor|dist|coverage)/|\\?url$" },
  },
};
