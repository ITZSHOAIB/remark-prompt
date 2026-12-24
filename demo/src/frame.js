// Shows a real docs site in a frame, with its first prompt always at the same
// height, so only the site around it seems to change.
const sites = {
  docusaurus: { name: "Docusaurus", address: "/docusaurus/" },
  starlight: { name: "Starlight", address: "/starlight/" },
  fumadocs: { name: "Fumadocs", address: "/fumadocs/" },
};
// Below the tallest of the three headers.
const height = 128;

export function docsFrame(box, calm) {
  const frames = {};
  let current;
  let layer = 1;

  const align = ({ contentWindow, contentDocument }) => {
    const block = contentDocument.querySelector(".remark-prompt");
    if (!block) return;
    contentWindow.scrollBy({
      top: block.getBoundingClientRect().top - height,
      behavior: "instant",
    });
  };
  const load = (host) => {
    frames[host] ??= new Promise((done) => {
      const frame = document.createElement("iframe");
      frame.title = `Acme Mail docs, built with ${sites[host].name}`;
      frame.src = sites[host].address;
      frame.style.visibility = "hidden";
      // The site's own scripts move things a little after it loads.
      frame.onload = () => {
        frame.onload = null;
        setTimeout(() => done(frame), 350);
      };
      box.append(frame);
    });
    return frames[host];
  };

  return async (host) => {
    current = host;
    box.dataset.loading = sites[host].name;
    const frame = await load(host);
    if (current !== host) return;
    delete box.dataset.loading;
    align(frame);
    frame.style.zIndex = String(++layer);
    frame.style.visibility = "visible";
    for (const other of box.children) other.inert = other !== frame;
    if (!calm.matches)
      frame.animate(
        [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0)" }],
        { duration: 650, easing: "cubic-bezier(.7,0,.2,1)" },
      );
  };
}
