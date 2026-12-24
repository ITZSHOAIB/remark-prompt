const icon = (path) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}" stroke="#07f" stroke-width="3"/></svg>`)}`;

// Exercise a configured default different from the package defaults.
export const promptOptions = {
  buttons: ["copy", "cursor"],
  icons: {
    "fixture-custom": icon("M4 12h16M12 4v16"),
    "fixture-link": { src: icon("M4 4l16 16"), fullColor: true },
  },
  iconOnly: ["fixture-custom"],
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
