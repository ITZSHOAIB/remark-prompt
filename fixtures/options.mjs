// Exercise a configured default different from the package defaults.
export const promptOptions = {
  services: ["cursor"],
  customServices: {
    "fixture-custom": {
      label: "Fixture assistant",
      url: "https://assistant.example/ask?source=docs&q={prompt}",
    },
    "fixture-link": {
      label: "Fixture link",
      url: "https://assistant.example/#prompt={prompt}",
    },
  },
};
