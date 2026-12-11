const splashNodes = [...document.querySelectorAll("[data-splash]")];

const startSplashRotation = async () => {
  if (splashNodes.length === 0) return;

  try {
    const response = await fetch("assets/json/splash.json");
    if (!response.ok) throw new Error(`Could not load splash messages (${response.status}).`);
    const messages = await response.json();
    if (!Array.isArray(messages) || messages.length === 0 || messages.some((message) => typeof message !== "string")) {
      throw new Error("Splash messages must be a non-empty list of text.");
    }

    let previousIndex = -1;
    const rotate = () => {
      let nextIndex = Math.floor(Math.random() * messages.length);
      if (messages.length > 1 && nextIndex === previousIndex) {
        nextIndex = (nextIndex + 1 + Math.floor(Math.random() * (messages.length - 1))) % messages.length;
      }
      previousIndex = nextIndex;

      for (const node of splashNodes) {
        node.classList.remove("visible");
        window.setTimeout(() => {
          node.textContent = messages[nextIndex];
          node.classList.add("visible");
        }, 180);
        window.setTimeout(() => node.classList.remove("visible"), 3900);
      }
    };

    rotate();
    window.setInterval(rotate, 5000);
  } catch (error) {
    for (const node of splashNodes) {
      node.textContent = "Splash messages unavailable.";
      node.classList.add("visible");
    }
    console.error(error);
  }
};

startSplashRotation();
