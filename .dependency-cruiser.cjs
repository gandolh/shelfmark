module.exports = {
  extends: "./vendor/house-style/.dependency-cruiser.cjs",
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "A cycle makes load order matter and leaves no layer that can be read on its own.",
      from: { path: "^(server|shared)/" },
      to: { circular: true },
    },
    {
      name: "no-circular-web",
      severity: "warn",
      comment: "The web app's add flow, until its shared types move out.",
      from: { path: "^web/" },
      to: { circular: true },
    },
  ],
  options: {
    exclude: { path: "(^|/)(vendor|dist|coverage)/|\\?url$" },
  },
};
