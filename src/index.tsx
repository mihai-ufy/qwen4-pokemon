import { render } from "@solidjs/web";
import App from "./App";
import { restoreTheme } from "./theme";
import "./styles.css";

// Apply the stored theme before the first render so the ThemeToggle starts on
// the saved value and there is no light flash.
restoreTheme();

const root = document.getElementById("root");
if (root) render(() => <App />, root);