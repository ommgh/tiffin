/** Light is the default. A saved choice from the theme switch wins; nothing else does. */
export const THEME_KEY = "tiffin-theme";

/** Runs before first paint so a saved dark choice never flashes light. */
export const themeScript = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
